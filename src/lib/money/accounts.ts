// Your bank accounts and money moved between them. Pure logic, unit tested.
import { normalizeMerchant, type Tx } from './money.ts';

export interface Account {
  key: string; // "HDFC|1234"
  bank: string;
  digits: string | null;
  isCard: boolean;
  /** Latest balance from the SMS, and when. */
  balance: number | null;
  balanceAt: number | null;
  count: number;
  lastUsed: number;
}

export function accountKey(t: Pick<Tx, 'bank' | 'account'>): string | null {
  if (!t.bank && !t.account) return null;
  return `${t.bank ?? 'Bank'}|${t.account ?? '?'}`;
}

/** Every account and card seen in your bank SMS, most used first. */
export function deriveAccounts(txs: Tx[]): Account[] {
  const map = new Map<string, Account>();
  for (const t of txs) {
    const key = accountKey(t);
    if (!key || t.source !== 'sms') continue;
    let a = map.get(key);
    if (!a) {
      a = { key, bank: t.bank ?? 'Bank', digits: t.account ?? null, isCard: !!t.isCard, balance: null, balanceAt: null, count: 0, lastUsed: 0 };
      map.set(key, a);
    }
    a.count++;
    a.lastUsed = Math.max(a.lastUsed, t.date);
    if (t.balance != null && (a.balanceAt == null || t.date > a.balanceAt)) {
      a.balance = t.balance;
      a.balanceAt = t.date;
    }
  }
  return [...map.values()].sort((x, y) => y.count - x.count);
}

export function totalBalance(accounts: Account[], hidden: string[] = []): number | null {
  const withBal = accounts.filter((a) => !a.isCard && a.balance != null && !hidden.includes(a.key));
  if (!withBal.length) return null;
  return Math.round(withBal.reduce((n, a) => n + (a.balance ?? 0), 0) * 100) / 100;
}

/** True when a payee name is clearly you: first and last word of your name both appear. */
export function isMyName(merchant: string | null | undefined, myName: string): boolean {
  const me = normalizeMerchant(myName).split(' ').filter((w) => w.length > 1);
  const them = normalizeMerchant(merchant).split(' ');
  if (!me.length || !them.length) return false;
  if (me.length === 1) return them.length <= 2 && them.includes(me[0]);
  return them.includes(me[0]) && them.includes(me[me.length - 1]);
}

export interface TransferRules {
  myName: string;
  myVpas: string[];
  /** Payee (normalized) → true: always own transfer; false: never. */
  memory: Record<string, boolean>;
}

const PAIR_WINDOW = 30 * 60_000;

/**
 * Decides which payments are money moved between your own accounts:
 * 1. Money out of one of your accounts and the same amount into another of yours within 30 minutes.
 * 2. Paid to / received from your own name or your own UPI ID.
 * 3. A payee you marked as "own transfer" before.
 * Returns id → transfer for every SMS payment you have not set yourself.
 */
export function detectTransfers(txs: Tx[], rules: TransferRules): Map<string, boolean> {
  const out = new Map<string, boolean>();
  const vpas = rules.myVpas.map((v) => v.trim().toLowerCase()).filter(Boolean);
  const auto = txs.filter((t) => !t.transferByUser);
  for (const t of auto) {
    const key = normalizeMerchant(t.merchant);
    let own = false;
    if (key && key in rules.memory) own = rules.memory[key];
    else own = (!!t.vpa && vpas.includes(t.vpa)) || (!!rules.myName.trim() && isMyName(t.merchant, rules.myName));
    out.set(t.id, own);
  }
  // Pairs: out of one account, into a different one of yours, same amount, close in time.
  const sms = txs.filter((t) => t.source === 'sms').sort((a, b) => a.date - b.date);
  const used = new Set<string>();
  for (const d of sms) {
    if (d.type !== 'debit' || used.has(d.id)) continue;
    const dKey = accountKey(d);
    const c = sms.find(
      (x) =>
        x.type === 'credit' &&
        !used.has(x.id) &&
        Math.abs(x.amount - d.amount) < 0.01 &&
        Math.abs(x.date - d.date) <= PAIR_WINDOW &&
        accountKey(x) !== dKey &&
        !(x.transferByUser && !x.transfer) &&
        !(d.transferByUser && !d.transfer),
    );
    if (!c) continue;
    used.add(d.id);
    used.add(c.id);
    if (!d.transferByUser) out.set(d.id, true);
    if (!c.transferByUser) out.set(c.id, true);
  }
  return out;
}

/** "Salary" if you named it, else "SBI ••1234". */
export function accountLabel(a: Pick<Account, 'key' | 'bank' | 'digits' | 'isCard'>, names: Record<string, string>): string {
  return names[a.key] ?? `${a.bank}${a.isCard ? ' card' : ''}${a.digits ? ` ••${a.digits}` : ''}`;
}

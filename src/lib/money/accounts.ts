// Your bank accounts and money moved between them. Pure logic, unit tested.
import { normalizeMerchant, txKind, type Tx } from './money.ts';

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

/**
 * Which account each payment belongs to. A debit card payment goes to the bank account of the
 * same bank when you have only one account there (the card number is not the account number).
 */
export function accountKeys(txs: Tx[]): Map<string, string> {
  const bankAccounts = new Map<string, Set<string>>();
  for (const t of txs) {
    if (t.source !== 'sms' || t.isCard || t.debitCard || !t.bank || !t.account) continue;
    if (!bankAccounts.has(t.bank)) bankAccounts.set(t.bank, new Set());
    bankAccounts.get(t.bank)!.add(t.account);
  }
  const out = new Map<string, string>();
  for (const t of txs) {
    let key = accountKey(t);
    if (t.debitCard && t.bank) {
      const accs = bankAccounts.get(t.bank);
      if (accs?.size === 1) key = `${t.bank}|${[...accs][0]}`;
    }
    if (key) out.set(t.id, key);
  }
  return out;
}

/** Every account and card seen in your bank SMS, most used first. */
export function deriveAccounts(txs: Tx[]): Account[] {
  const map = new Map<string, Account>();
  const keys = accountKeys(txs);
  for (const t of txs) {
    const key = keys.get(t.id);
    if (!key || t.source !== 'sms') continue;
    let a = map.get(key);
    if (!a) {
      const [, digits] = key.split('|');
      a = { key, bank: t.bank ?? 'Bank', digits: digits === '?' ? null : digits, isCard: !!t.isCard, balance: null, balanceAt: null, count: 0, lastUsed: 0 };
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
  const keys = accountKeys(txs);
  const used = new Set<string>();
  for (const d of sms) {
    if (d.type !== 'debit' || used.has(d.id)) continue;
    const dKey = keys.get(d.id) ?? null;
    const c = sms.find(
      (x) =>
        x.type === 'credit' &&
        !used.has(x.id) &&
        Math.abs(x.amount - d.amount) < 0.01 &&
        Math.abs(x.date - d.date) <= PAIR_WINDOW &&
        (keys.get(x.id) ?? null) !== dKey &&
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

/** Spending in a period per account (expenses minus refunds). */
export function spentByAccount(txs: Tx[], from: number, to: number): Map<string, number> {
  const keys = accountKeys(txs);
  const out = new Map<string, number>();
  for (const t of txs) {
    if (t.date < from || t.date >= to) continue;
    const k = txKind(t);
    if (k !== 'expense' && k !== 'refund') continue;
    const key = keys.get(t.id) ?? 'cash';
    out.set(key, (out.get(key) ?? 0) + (k === 'refund' ? -t.amount : t.amount));
  }
  return out;
}

/** "Salary" if you named it, else "SBI ••1234". */
export function accountLabel(a: Pick<Account, 'key' | 'bank' | 'digits' | 'isCard'>, names: Record<string, string>): string {
  return names[a.key] ?? `${a.bank}${a.isCard ? ' card' : ''}${a.digits ? ` ••${a.digits}` : ''}`;
}

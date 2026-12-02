// Pure money logic: categories, duplicate detection, summaries, budget alerts, CSV. Unit tested.
import type { PayMethod, TxType } from './parseSms.ts';

export type { PayMethod, TxType };

export interface Tx {
  id: string;
  amount: number; // rupees, always positive
  type: TxType;
  category: string;
  method: PayMethod;
  merchant: string | null;
  note: string;
  date: number; // ms
  source: 'sms' | 'manual';
  /** SMS entries wait here until the user confirms the category. */
  reviewed: boolean;
  ref?: string | null;
  account?: string | null;
  smsId?: string;
  /** Bank name from the SMS sender, e.g. "HDFC". */
  bank?: string | null;
  /** The digits are a card, not a bank account. */
  isCard?: boolean;
  /** Balance after this payment, from the SMS. */
  balance?: number | null;
  /** UPI ID of the other side, from the SMS. */
  vpa?: string | null;
  /** Money moved between your own accounts: not spending, not income. */
  transfer?: boolean;
  /** You set `transfer` yourself, so Aysa will not change it. */
  transferByUser?: boolean;
}

export const EXPENSE_CATEGORIES = [
  'Food',
  'Groceries',
  'Travel',
  'Bills',
  'Shopping',
  'Health',
  'Rent',
  'Fuel',
  'Entertainment',
  'Education',
  'Family',
  'Other',
] as const;

export const INCOME_CATEGORIES = ['Salary', 'Business', 'Refund', 'Gift', 'Other income'] as const;

const KEYWORDS: [RegExp, string][] = [
  [/swiggy|zomato|domino|pizza|kfc|mcdonald|burger|cafe|restaurant|starbucks|chai|bakery|eatsure|haldiram/i, 'Food'],
  [/bigbasket|blinkit|zepto|instamart|dmart|grofers|jiomart|more retail|reliance fresh|kirana|grocery|milk|dairy/i, 'Groceries'],
  [/uber|ola|rapido|irctc|redbus|metro|makemytrip|goibibo|indigo|air india|vistara|fastag|toll|yatra/i, 'Travel'],
  [/airtel|jio|vodafone|\bvi\b|bses|tata power|electricity|bescom|msedcl|water bill|gas|broadband|recharge|dth|bill ?desk|lic\b|insurance/i, 'Bills'],
  [/amazon|flipkart|myntra|ajio|meesho|nykaa|croma|reliance digital|decathlon|ikea|tata cliq/i, 'Shopping'],
  [/apollo|medplus|pharm|1mg|netmeds|pharmeasy|hospital|clinic|diagnostic|lab|doctor|practo/i, 'Health'],
  [/\brent\b|nobroker|housing|landlord|society|maintenance/i, 'Rent'],
  [/petrol|diesel|fuel|indian oil|iocl|hpcl|bharat petroleum|bpcl|shell/i, 'Fuel'],
  [/netflix|spotify|hotstar|prime video|youtube|sonyliv|zee5|bookmyshow|pvr|inox|gaming|steam/i, 'Entertainment'],
  [/school|college|university|udemy|coursera|byju|unacademy|fees|tuition|books/i, 'Education'],
];

export function normalizeMerchant(m: string | null | undefined): string {
  return (m ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Category for a merchant: what the user chose last time, else a keyword guess. */
export function guessCategory(merchant: string | null, type: TxType, memory: Record<string, string>): string {
  const key = normalizeMerchant(merchant);
  if (key && memory[key]) return memory[key];
  if (type === 'credit') return /refund|reversal|cashback/i.test(merchant ?? '') ? 'Refund' : 'Other income';
  for (const [re, cat] of KEYWORDS) if (re.test(merchant ?? '')) return cat;
  return 'Other';
}

const TEN_MIN = 10 * 60_000;
const THIRTY_MIN = 30 * 60_000;

/**
 * Finds an existing transaction that is the same payment:
 * - same bank reference number, or
 * - same amount and direction within 10 minutes (bank SMS + UPI app SMS), or
 * - a manual entry of the same amount within 30 minutes (you typed it, then the SMS came).
 */
export function findDuplicate(existing: Tx[], t: Pick<Tx, 'amount' | 'type' | 'date' | 'ref' | 'smsId'>): Tx | undefined {
  return existing.find((e) => {
    if (t.smsId && e.smsId === t.smsId) return true;
    if (t.ref && e.ref && t.ref === e.ref) return true;
    if (e.type !== t.type || Math.abs(e.amount - t.amount) > 0.009) return false;
    const gap = Math.abs(e.date - t.date);
    if (e.source === 'manual') return gap <= THIRTY_MIN;
    if (t.ref && e.ref) return false; // different refs: two real payments
    return gap <= TEN_MIN;
  });
}

export function monthKey(d: Date | number): string {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
}

export function monthBounds(key: string) {
  const [y, m] = key.split('-').map(Number);
  return { from: new Date(y, m - 1, 1).getTime(), to: new Date(y, m, 1).getTime(), days: new Date(y, m, 0).getDate() };
}

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + by, 1));
}

export interface MonthSummary {
  spent: number;
  income: number;
  /** Moved between your own accounts (left out of spent and income). */
  moved: number;
  byCategory: { category: string; amount: number }[];
  count: number;
}

export function summarize(txs: Tx[], key: string): MonthSummary {
  const { from, to } = monthBounds(key);
  const inMonth = txs.filter((t) => t.date >= from && t.date < to);
  const cats = new Map<string, number>();
  let spent = 0;
  let income = 0;
  let moved = 0;
  for (const t of inMonth) {
    if (t.transfer) {
      if (t.type === 'debit') moved += t.amount;
    } else if (t.type === 'debit') {
      spent += t.amount;
      cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
    } else income += t.amount;
  }
  return {
    spent: round2(spent),
    income: round2(income),
    moved: round2(moved),
    byCategory: [...cats.entries()].map(([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
    count: inMonth.length,
  };
}

export function spentOn(txs: Tx[], dayStart: number, dayEnd: number): number {
  return round2(txs.filter((t) => t.type === 'debit' && !t.transfer && t.date >= dayStart && t.date < dayEnd).reduce((n, t) => n + t.amount, 0));
}

export interface Budgets {
  monthly: number; // 0 = no overall budget
  categories: Record<string, number>;
}

export interface BudgetAlert {
  key: string; // "2026-12|Food|80"
  title: string;
  body: string;
}

/**
 * Alerts for budgets that just crossed 80% or 100% this month.
 * `sent` holds keys already notified, so each alert fires once.
 */
export function budgetAlerts(txs: Tx[], budgets: Budgets, now: Date, sent: string[]): BudgetAlert[] {
  const key = monthKey(now);
  const s = summarize(txs, key);
  const { days } = monthBounds(key);
  const left = days - now.getDate();
  const out: BudgetAlert[] = [];
  const check = (name: string, used: number, limit: number) => {
    if (limit <= 0) return;
    for (const pct of [100, 80]) {
      const k = `${key}|${name}|${pct}`;
      if (used >= (limit * pct) / 100) {
        if (!sent.includes(k)) {
          const label = name === '*' ? 'monthly budget' : `${name} budget`;
          out.push({
            key: k,
            title: pct === 100 ? `${cap(label)} used up` : `${Math.round((used / limit) * 100)}% of ${label} used`,
            body:
              pct === 100
                ? `You've spent ${formatINR(used)} of ${formatINR(limit)}, with ${left} days left this month.`
                : `${formatINR(limit - used)} left for ${left} days. Go easy for a while.`,
          });
        }
        break; // only the highest threshold reached
      }
    }
  };
  check('*', s.spent, budgets.monthly);
  for (const [cat, limit] of Object.entries(budgets.categories)) {
    check(cat, s.byCategory.find((c) => c.category === cat)?.amount ?? 0, limit);
  }
  return out;
}

export function formatINR(n: number, decimals = false): string {
  const fixed = decimals ? Math.abs(n).toFixed(2) : Math.round(Math.abs(n)).toString();
  const [int, dec] = fixed.split('.');
  // Indian grouping: 12,34,567
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${n < 0 ? '−' : ''}₹${grouped}${dec ? `.${dec}` : ''}`;
}

export function toCsv(txs: Tx[]): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = [['Date', 'Time', 'Type', 'Amount', 'Category', 'Merchant', 'Method', 'Note', 'Source']];
  for (const t of [...txs].sort((a, b) => a.date - b.date)) {
    const d = new Date(t.date);
    rows.push([
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      t.transfer ? 'Own transfer' : t.type === 'debit' ? 'Expense' : 'Income',
      t.amount.toFixed(2),
      t.category,
      t.merchant ?? '',
      t.method,
      t.note,
      t.source,
    ]);
  }
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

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
  /** The digits are a credit card, not a bank account. */
  isCard?: boolean;
  /** Paid by debit card: belongs to the bank account of the same bank. */
  debitCard?: boolean;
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
  'EMI',
  'Wallet',
  'Investment',
  'Card bill',
  'Other',
] as const;

export const INCOME_CATEGORIES = ['Salary', 'Business', 'Refund', 'Gift', 'Other income', 'Investment', 'Card bill'] as const;

/**
 * What a payment really is, for totals:
 * - expense: money spent (counts in total expenses)
 * - refund: money back (makes total expenses smaller)
 * - income: money earned or received
 * - invest: saved or invested (out) / taken back from savings (in)
 * - cardbill: paying a credit card bill (the purchases were already counted)
 * - transfer: between your own accounts
 */
export type TxKind = 'expense' | 'refund' | 'income' | 'invest' | 'cardbill' | 'transfer';

export function txKind(t: Pick<Tx, 'type' | 'category' | 'transfer'>): TxKind {
  if (t.transfer) return 'transfer';
  if (t.category === 'Card bill') return 'cardbill';
  if (t.category === 'Investment') return 'invest';
  if (t.type === 'credit') return t.category === 'Refund' ? 'refund' : 'income';
  return 'expense';
}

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
  [/\bcred\b|cred club|credit ?card|card ?bill/i, 'Card bill'],
  [/zerodha|groww|upstox|kuvera|smallcase|angel ?one|paytm money|indian clearing|iccl|mutual ?fund|\bsip\b|\bppf\b|\bnps\b/i, 'Investment'],
  [/bajaj fin|home credit|tvs credit|hdb financ|\bloan\b|\bemi\b/i, 'EMI'],
  [/wallet|upi ?lite|mobikwik|freecharge/i, 'Wallet'],
];

export function normalizeMerchant(m: string | null | undefined): string {
  return (m ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Category for a merchant: what the user chose last time, else a keyword guess. */
export function guessCategory(merchant: string | null, type: TxType, memory: Record<string, string>, hint?: string | null): string {
  const key = normalizeMerchant(merchant);
  if (key && memory[key]) return memory[key];
  if (hint) return hint;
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
  /** Total expenses: money spent minus refunds. */
  spent: number;
  income: number;
  /** Saved or invested, minus what you took back out. */
  invested: number;
  /** Credit card bills paid (purchases already counted when you bought). */
  cardBills: number;
  /** Refunds and cashback (already taken off `spent`). */
  refunds: number;
  /** Moved between your own accounts (left out of spent and income). */
  moved: number;
  /** income − spent − invested */
  leftOver: number;
  byCategory: { category: string; amount: number }[];
  count: number;
}

export function summarize(txs: Tx[], key: string): MonthSummary {
  const { from, to } = monthBounds(key);
  return summarizeRange(txs, from, to);
}

export function summarizeRange(txs: Tx[], from: number, to: number): MonthSummary {
  const inMonth = txs.filter((t) => t.date >= from && t.date < to);
  const cats = new Map<string, number>();
  let spent = 0;
  let income = 0;
  let moved = 0;
  let invested = 0;
  let cardBills = 0;
  let refunds = 0;
  for (const t of inMonth) {
    const k = txKind(t);
    if (k === 'transfer') {
      if (t.type === 'debit') moved += t.amount;
    } else if (k === 'cardbill') {
      if (t.type === 'debit') cardBills += t.amount;
    } else if (k === 'invest') {
      invested += t.type === 'debit' ? t.amount : -t.amount;
    } else if (k === 'refund') {
      refunds += t.amount;
    } else if (k === 'expense') {
      spent += t.amount;
      cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
    } else income += t.amount;
  }
  spent = Math.max(0, spent - refunds);
  return {
    spent: round2(spent),
    income: round2(income),
    invested: round2(invested),
    cardBills: round2(cardBills),
    refunds: round2(refunds),
    moved: round2(moved),
    leftOver: round2(income - spent - invested),
    byCategory: [...cats.entries()].map(([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
    count: inMonth.length,
  };
}

export function spentOn(txs: Tx[], dayStart: number, dayEnd: number): number {
  return summarizeRange(txs, dayStart, dayEnd).spent;
}

/** Total expenses for each of the last `n` months, oldest first, ending with `key`. */
export function monthlyTotals(txs: Tx[], key: string, n: number): { key: string; spent: number; income: number }[] {
  const out: { key: string; spent: number; income: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = shiftMonth(key, -i);
    const s = summarize(txs, k);
    out.push({ key: k, spent: s.spent, income: s.income });
  }
  return out;
}

export type Period = 'day' | 'week' | 'month' | 'year';

/** Start/end of the day, week (Monday–Sunday), month or year that contains `anchor`. */
export function periodBounds(period: Period, anchor: Date): { from: number; to: number } {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (period === 'day') return { from: d.getTime(), to: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() };
  if (period === 'week') {
    const back = (d.getDay() + 6) % 7;
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
    return { from: start.getTime(), to: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7).getTime() };
  }
  if (period === 'month') return { from: new Date(d.getFullYear(), d.getMonth(), 1).getTime(), to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() };
  return { from: new Date(d.getFullYear(), 0, 1).getTime(), to: new Date(d.getFullYear() + 1, 0, 1).getTime() };
}

/** The same kind of period, `by` steps earlier (−) or later (+). */
/**
 * Money spent on each day from `from` to `to` (local midnights), counted the same way as the period total
 * (transfers between your accounts and card bill payments are left out, refunds taken off).
 */
export function dailySpent(txs: Tx[], from: number, to: number): { from: number; spent: number; count: number }[] {
  const inRange = txs.filter((t) => t.date >= from && t.date < to);
  const out: { from: number; spent: number; count: number }[] = [];
  for (let d = new Date(from); d.getTime() < to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const start = d.getTime();
    const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const day = inRange.filter((t) => t.date >= start && t.date < end);
    out.push({ from: start, spent: summarizeRange(day, start, end).spent, count: day.filter((t) => txKind(t) === 'expense').length });
  }
  return out;
}

/** The next local midnight after `from` (handles 23- or 25-hour days). */
export function nextDay(from: number): number {
  const d = new Date(from);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

/** Days of the period that have started by `now`, newest first (for the Day picker). */
export function pastDays<T extends { from: number }>(days: T[], now: number): T[] {
  return days.filter((d) => d.from <= now).reverse();
}

/** "Today", "Yesterday", "Tue, 17 Nov", "1 Dec – 7 Dec", "December 2026" or "2026". */
export function periodLabel(period: Period, from: number, to: number, now = new Date()): string {
  const f = new Date(from);
  if (period === 'day') {
    if (from === periodBounds('day', now).from) return 'Today';
    if (from === shiftPeriod('day', now, -1).getTime()) return 'Yesterday';
    return f.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }
  if (period === 'week') {
    const l = new Date(to - 1);
    return `${f.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${l.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  }
  if (period === 'month') return f.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return String(f.getFullYear());
}

/** Transactions split into days (local midnight), keeping their order. */
export function groupByDay<T extends { date: number }>(txs: T[]): { from: number; txs: T[] }[] {
  const out: { from: number; txs: T[] }[] = [];
  for (const t of txs) {
    const d = new Date(t.date);
    const from = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const last = out[out.length - 1];
    if (last && last.from === from) last.txs.push(t);
    else out.push({ from, txs: [t] });
  }
  return out;
}

export function shiftPeriod(period: Period, anchor: Date, by: number): Date {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (period === 'day') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + by);
  if (period === 'week') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * by);
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth() + by, 1);
  return new Date(d.getFullYear() + by, 0, 1);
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
      KIND_LABEL[txKind(t)],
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

export const KIND_LABEL: Record<TxKind, string> = {
  expense: 'Expense',
  refund: 'Refund',
  income: 'Income',
  invest: 'Saved / invested',
  cardbill: 'Card bill paid',
  transfer: 'Own transfer',
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

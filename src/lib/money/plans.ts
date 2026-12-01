// Bills, subscriptions, savings goals and lend/borrow. Pure logic, unit tested.

export type BillKind = 'bill' | 'subscription' | 'emi' | 'rent' | 'card';
export type Cycle = 'monthly' | 'yearly' | 'weekly';

export interface Bill {
  id: string;
  name: string;
  amount: number;
  kind: BillKind;
  cycle: Cycle;
  /** monthly: day of month 1–31; yearly: day of month; weekly: 0=Sun … 6=Sat */
  dueDay: number;
  /** yearly only: 0=Jan … 11=Dec */
  dueMonth?: number;
  remindDaysBefore: number;
  /** Period keys already paid, e.g. "2026-12", "2026", "2026-W49". */
  paid: string[];
  active: boolean;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline: number | null;
  createdAt: number;
}

export interface Debt {
  id: string;
  person: string;
  amount: number;
  direction: 'lent' | 'borrowed';
  date: number;
  due: number | null;
  note: string;
  settled: boolean;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function clampDay(year: number, month: number, day: number) {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

/** ISO-like week key, good enough for "paid this week". */
function weekKey(d: Date) {
  const x = startOfDay(d);
  x.setDate(x.getDate() - x.getDay()); // Sunday
  return `${x.getFullYear()}-W${String(Math.ceil(((x.getTime() - new Date(x.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}

/** The billing period a due date belongs to. */
export function periodKey(bill: Pick<Bill, 'cycle'>, due: Date): string {
  if (bill.cycle === 'yearly') return String(due.getFullYear());
  if (bill.cycle === 'weekly') return weekKey(due);
  return `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}`;
}

/** Due date in the period that contains `day`. */
function dueInPeriodOf(bill: Bill, day: Date): Date {
  if (bill.cycle === 'weekly') {
    const x = startOfDay(day);
    x.setDate(x.getDate() - x.getDay() + bill.dueDay);
    return x;
  }
  if (bill.cycle === 'yearly') return clampDay(day.getFullYear(), bill.dueMonth ?? 0, bill.dueDay);
  return clampDay(day.getFullYear(), day.getMonth(), bill.dueDay);
}

function nextPeriod(bill: Bill, due: Date): Date {
  if (bill.cycle === 'weekly') {
    const x = new Date(due);
    x.setDate(x.getDate() + 7);
    return x;
  }
  if (bill.cycle === 'yearly') return clampDay(due.getFullYear() + 1, bill.dueMonth ?? 0, bill.dueDay);
  return clampDay(due.getFullYear(), due.getMonth() + 1, bill.dueDay);
}

/**
 * The next due date that is not paid yet. An unpaid due date in the past stays (it is overdue).
 */
export function nextDue(bill: Bill, now: Date): Date {
  const today = startOfDay(now);
  let due = dueInPeriodOf(bill, now);
  const tracked = bill.paid.length > 0;
  const lastPaid = tracked ? [...bill.paid].sort().pop()! : '';
  if (tracked) {
    const prev =
      bill.cycle === 'weekly'
        ? new Date(due.getTime() - 7 * 86400000)
        : bill.cycle === 'yearly'
          ? clampDay(due.getFullYear() - 1, bill.dueMonth ?? 0, bill.dueDay)
          : clampDay(due.getFullYear(), due.getMonth() - 1, bill.dueDay);
    const prevKey = periodKey(bill, prev);
    // Overdue from last period: unpaid, and nothing later has been paid.
    if (!bill.paid.includes(prevKey) && lastPaid < prevKey) return prev;
  } else if (due < today) {
    // A new bill whose date already passed this period starts next period.
    due = nextPeriod(bill, due);
  }
  for (let i = 0; i < 3 && bill.paid.includes(periodKey(bill, due)); i++) due = nextPeriod(bill, due);
  return due;
}

export function daysUntil(date: Date, now: Date): number {
  return Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / 86400000);
}

export function billStatus(bill: Bill, now: Date): { due: Date; days: number; label: string; urgent: boolean } {
  const due = nextDue(bill, now);
  const days = daysUntil(due, now);
  const label =
    days < 0 ? `Overdue by ${-days} ${-days === 1 ? 'day' : 'days'}` : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
  return { due, days, label, urgent: days <= Math.max(1, bill.remindDaysBefore) };
}

/** What a bill costs per month on average. */
export function monthlyCost(bill: Pick<Bill, 'amount' | 'cycle'>): number {
  if (bill.cycle === 'yearly') return bill.amount / 12;
  if (bill.cycle === 'weekly') return (bill.amount * 52) / 12;
  return bill.amount;
}

/**
 * Marks a bill paid when a payment looks like it: amount within ₹1 and
 * a word of the bill name in the merchant, within 7 days of the due date.
 */
export function matchesBill(bill: Bill, tx: { amount: number; merchant: string | null; date: number; type: string }): boolean {
  if (tx.type !== 'debit' || Math.abs(tx.amount - bill.amount) > 1) return false;
  const due = dueInPeriodOf(bill, new Date(tx.date));
  if (Math.abs(daysUntil(due, new Date(tx.date))) > 7) return false;
  const words = bill.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  const m = (tx.merchant ?? '').toLowerCase();
  return words.some((w) => m.includes(w));
}

export function goalProgress(g: Goal, now: Date) {
  const remaining = Math.max(0, g.target - g.saved);
  const pct = g.target > 0 ? Math.min(1, g.saved / g.target) : 0;
  let perMonth: number | null = null;
  let monthsLeft: number | null = null;
  if (g.deadline && remaining > 0) {
    const d = new Date(g.deadline);
    monthsLeft = Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()));
    perMonth = Math.ceil(remaining / monthsLeft);
  }
  return { remaining, pct, perMonth, monthsLeft, done: remaining <= 0 };
}

export function debtTotals(debts: Debt[]) {
  let owedToMe = 0;
  let iOwe = 0;
  for (const d of debts) {
    if (d.settled) continue;
    if (d.direction === 'lent') owedToMe += d.amount;
    else iOwe += d.amount;
  }
  return { owedToMe, iOwe };
}

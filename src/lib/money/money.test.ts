import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgetAlerts, dailySpent, groupByDay, findDuplicate, formatINR, guessCategory, summarize, toCsv, type Tx } from './money.ts';

const D = (s: string) => new Date(s).getTime();
let n = 0;
const tx = (p: Partial<Tx>): Tx => ({
  id: String(++n), amount: 100, type: 'debit', category: 'Other', method: 'upi', merchant: null, note: '',
  date: D('2026-12-01T12:00:00'), source: 'sms', reviewed: true, ...p,
});

test('category guess uses memory first, then keywords', () => {
  assert.equal(guessCategory('Swiggy', 'debit', {}), 'Food');
  assert.equal(guessCategory('Swiggy', 'debit', { swiggy: 'Family' }), 'Family');
  assert.equal(guessCategory('Bigbasket', 'debit', {}), 'Groceries');
  assert.equal(guessCategory('Unknown Shop', 'debit', {}), 'Other');
  assert.equal(guessCategory('Acme', 'credit', {}), 'Other income');
});

test('duplicate: same ref', () => {
  const a = tx({ ref: '111111', date: D('2026-12-01T10:00:00') });
  assert.equal(findDuplicate([a], { amount: 100, type: 'debit', date: D('2026-12-01T18:00:00'), ref: '111111' }), a);
});

test('duplicate: bank SMS and UPI SMS a minute apart', () => {
  const a = tx({ ref: null, date: D('2026-12-01T10:00:00') });
  assert.equal(findDuplicate([a], { amount: 100, type: 'debit', date: D('2026-12-01T10:01:00'), ref: '222222' }), a);
});

test('not duplicate: two coffees with different refs', () => {
  const a = tx({ ref: '333333', date: D('2026-12-01T10:00:00') });
  assert.equal(findDuplicate([a], { amount: 100, type: 'debit', date: D('2026-12-01T10:02:00'), ref: '444444' }), undefined);
});

test('duplicate: manual entry then SMS within 30 min', () => {
  const m = tx({ source: 'manual', date: D('2026-12-01T10:00:00') });
  assert.equal(findDuplicate([m], { amount: 100, type: 'debit', date: D('2026-12-01T10:25:00'), ref: '555555' }), m);
});

test('month summary', () => {
  const s = summarize(
    [
      tx({ amount: 250, category: 'Food' }),
      tx({ amount: 100, category: 'Food' }),
      tx({ amount: 900, category: 'Bills' }),
      tx({ amount: 50000, type: 'credit', category: 'Salary' }),
      tx({ amount: 999, category: 'Food', date: D('2026-11-30T12:00:00') }), // last month
    ],
    '2026-12',
  );
  assert.equal(s.spent, 1250);
  assert.equal(s.income, 50000);
  assert.deepEqual(s.byCategory[0], { category: 'Bills', amount: 900 });
});

test('budget alerts fire once at 80% and once at 100%', () => {
  const now = new Date('2026-12-20T12:00:00');
  const txs = [tx({ amount: 4200, category: 'Food', date: D('2026-12-10T12:00:00') })];
  const b = { monthly: 0, categories: { Food: 5000 } };
  const a1 = budgetAlerts(txs, b, now, []);
  assert.equal(a1.length, 1);
  assert.equal(a1[0].key, '2026-12|Food|80');
  assert.equal(budgetAlerts(txs, b, now, [a1[0].key]).length, 0);
  const more = [...txs, tx({ amount: 900, category: 'Food', date: D('2026-12-19T12:00:00') })];
  const a2 = budgetAlerts(more, b, now, [a1[0].key]);
  assert.equal(a2[0].key, '2026-12|Food|100');
  assert.match(a2[0].body, /11 days left/);
});

test('Indian rupee format', () => {
  assert.equal(formatINR(1234567), '₹12,34,567');
  assert.equal(formatINR(999), '₹999');
  assert.equal(formatINR(1250.5, true), '₹1,250.50');
});

test('CSV escapes commas and quotes', () => {
  const csv = toCsv([tx({ merchant: 'Shop, "Best"', note: 'a' })]);
  assert.match(csv, /"Shop, ""Best"""/);
  assert.equal(csv.split('\n').length, 2);
});

test('dailySpent: one entry per day, same rules as the total (own transfers left out)', () => {
  const days = dailySpent(
    [
      tx({ amount: 200, date: D('2026-12-01T09:00:00') }),
      tx({ amount: 50, date: D('2026-12-01T20:00:00'), category: 'Food' }),
      tx({ amount: 900, date: D('2026-12-03T10:00:00'), transfer: true }),
      tx({ amount: 300, date: D('2026-12-03T11:00:00') }),
      tx({ amount: 999, date: D('2026-12-04T11:00:00') }), // outside the range
    ],
    D('2026-12-01T00:00:00'),
    D('2026-12-04T00:00:00'),
  );
  assert.deepEqual(days.map((d) => d.spent), [250, 0, 300]);
  assert.deepEqual(days.map((d) => d.count), [2, 0, 1]);
  assert.equal(days[2].from, D('2026-12-03T00:00:00'));
});

test('groupByDay: consecutive transactions on the same day go together', () => {
  const g = groupByDay([
    { date: D('2026-12-03T20:00:00') },
    { date: D('2026-12-03T08:00:00') },
    { date: D('2026-12-01T12:00:00') },
  ]);
  assert.deepEqual(g.map((x) => [x.from, x.txs.length]), [[D('2026-12-03T00:00:00'), 2], [D('2026-12-01T00:00:00'), 1]]);
});

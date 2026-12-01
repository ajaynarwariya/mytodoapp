import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billStatus, debtTotals, goalProgress, matchesBill, monthlyCost, nextDue, periodKey, type Bill } from './plans.ts';

const bill = (p: Partial<Bill>): Bill => ({
  id: 'b', name: 'Rent', amount: 12000, kind: 'rent', cycle: 'monthly', dueDay: 5, remindDaysBefore: 2, paid: [], active: true, ...p,
});
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test('monthly bill: next due this month, then next month once paid', () => {
  const now = new Date('2026-12-01T10:00:00');
  assert.equal(ymd(nextDue(bill({}), now)), '2026-12-05');
  assert.equal(ymd(nextDue(bill({ paid: ['2026-12'] }), now)), '2027-01-05');
});

test('day 31 clamps to the last day of short months', () => {
  const now = new Date('2027-02-01T10:00:00');
  assert.equal(ymd(nextDue(bill({ dueDay: 31 }), now)), '2027-02-28');
});

test('overdue when last month is unpaid but earlier ones were paid', () => {
  const now = new Date('2026-12-01T10:00:00');
  const b = bill({ dueDay: 28, paid: ['2026-10'] });
  const s = billStatus(b, now);
  assert.equal(ymd(s.due), '2026-11-28');
  assert.match(s.label, /Overdue by 3 days/);
});

test('status labels', () => {
  const now = new Date('2026-12-04T10:00:00');
  assert.equal(billStatus(bill({}), now).label, 'Due tomorrow');
  assert.equal(billStatus(bill({}), now).urgent, true);
});

test('yearly and weekly', () => {
  const now = new Date('2026-12-01T10:00:00');
  const y = bill({ cycle: 'yearly', dueMonth: 2, dueDay: 15, amount: 1499 });
  assert.equal(ymd(nextDue(y, now)), '2027-03-15');
  assert.equal(periodKey(y, new Date('2027-03-15')), '2027');
  assert.equal(Math.round(monthlyCost(y)), 125);
  assert.equal(Math.round(monthlyCost(bill({ cycle: 'weekly', amount: 100 }))), 433);
});

test('a matching payment marks the bill', () => {
  const b = bill({ name: 'Airtel postpaid', amount: 599, dueDay: 10 });
  assert.equal(matchesBill(b, { amount: 599, merchant: 'Airtel Payments', date: new Date('2026-12-09').getTime(), type: 'debit' }), true);
  assert.equal(matchesBill(b, { amount: 599, merchant: 'Swiggy', date: new Date('2026-12-09').getTime(), type: 'debit' }), false);
  assert.equal(matchesBill(b, { amount: 799, merchant: 'Airtel', date: new Date('2026-12-09').getTime(), type: 'debit' }), false);
});

test('goal per month', () => {
  const g = { id: 'g', name: 'Phone', target: 30000, saved: 6000, deadline: new Date('2027-03-31').getTime(), createdAt: 0 };
  const p = goalProgress(g, new Date('2026-12-01'));
  assert.equal(p.monthsLeft, 3);
  assert.equal(p.perMonth, 8000);
  assert.equal(Math.round(p.pct * 100), 20);
});

test('debt totals ignore settled', () => {
  const t = debtTotals([
    { id: '1', person: 'Rahul', amount: 500, direction: 'lent', date: 0, due: null, note: '', settled: false },
    { id: '2', person: 'Amit', amount: 200, direction: 'borrowed', date: 0, due: null, note: '', settled: false },
    { id: '3', person: 'Rahul', amount: 900, direction: 'lent', date: 0, due: null, note: '', settled: true },
  ]);
  assert.deepEqual(t, { owedToMe: 500, iOwe: 200 });
});

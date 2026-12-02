import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveAccounts, detectTransfers, isMyName, totalBalance } from './accounts.ts';
import { summarize, type Tx } from './money.ts';

const D = (s: string) => new Date(s).getTime();
let n = 0;
const tx = (p: Partial<Tx>): Tx => ({
  id: `t${n++}`, amount: 100, type: 'debit', category: 'Other', method: 'upi', merchant: null, note: '',
  date: D('2026-11-10T12:00:00'), source: 'sms', reviewed: false, ...p,
});
const rules = { myName: 'Ajay Narwariya', myVpas: ['ajay@okhdfc'], memory: {} };

test('same amount out of one account and into another is an own transfer', () => {
  const out = tx({ amount: 20000, bank: 'SBI', account: '1234', merchant: 'Ajay N' });
  const into = tx({ amount: 20000, type: 'credit', bank: 'HDFC', account: '5678', date: D('2026-11-10T12:03:00') });
  const shop = tx({ amount: 20000, bank: 'SBI', account: '1234', merchant: 'Croma', date: D('2026-11-12T12:00:00') });
  const r = detectTransfers([out, into, shop], rules);
  assert.equal(r.get(out.id), true);
  assert.equal(r.get(into.id), true);
  assert.equal(r.get(shop.id), false);
});

test('a refund into the same account is not a transfer', () => {
  const out = tx({ amount: 500, bank: 'SBI', account: '1234' });
  const back = tx({ amount: 500, type: 'credit', bank: 'SBI', account: '1234', date: D('2026-11-10T12:05:00') });
  const r = detectTransfers([out, back], rules);
  assert.equal(r.get(out.id), false);
  assert.equal(r.get(back.id), false);
});

test('own name, own UPI ID and remembered payees', () => {
  assert.equal(isMyName('AJAY KUMAR NARWARIYA', 'Ajay Narwariya'), true);
  assert.equal(isMyName('Ajay Sharma', 'Ajay Narwariya'), false);
  const a = tx({ merchant: 'Ajay Narwariya' });
  const b = tx({ vpa: 'ajay@okhdfc', merchant: 'ajay' });
  const c = tx({ merchant: 'Mom' });
  const d = tx({ merchant: 'Rahul', transfer: false, transferByUser: true });
  const r = detectTransfers([a, b, c, d], { ...rules, memory: { mom: true } });
  assert.equal(r.get(a.id), true);
  assert.equal(r.get(b.id), true);
  assert.equal(r.get(c.id), true);
  assert.equal(r.has(d.id), false); // set by you: untouched
});

test('own transfers are left out of spent and income', () => {
  const s = summarize(
    [tx({ amount: 300 }), tx({ amount: 20000, transfer: true }), tx({ amount: 20000, type: 'credit', transfer: true }), tx({ amount: 1000, type: 'credit' })],
    '2026-11',
  );
  assert.equal(s.spent, 300);
  assert.equal(s.income, 1000);
  assert.equal(s.moved, 20000);
});

test('accounts and total balance from the latest SMS', () => {
  const txs = [
    tx({ bank: 'SBI', account: '1234', balance: 5000, date: D('2026-11-01T10:00:00') }),
    tx({ bank: 'SBI', account: '1234', balance: 4200, date: D('2026-11-05T10:00:00') }),
    tx({ bank: 'HDFC', account: '5678', balance: 800 }),
    tx({ bank: 'HDFC', account: '4455', isCard: true }),
  ];
  const acc = deriveAccounts(txs);
  assert.equal(acc.length, 3);
  assert.equal(acc.find((a) => a.digits === '1234')?.balance, 4200);
  assert.equal(totalBalance(acc), 5000);
  assert.equal(totalBalance(acc, ['HDFC|5678']), 4200);
});

test('total expenses leave out card bills, investments and transfers, and take off refunds', async () => {
  const { summarizeRange, txKind } = await import('./money.ts');
  const txs = [
    tx({ amount: 3000, category: 'Shopping', isCard: true, bank: 'HDFC', account: '4455' }),
    tx({ amount: 3000, category: 'Card bill', bank: 'SBI', account: '1234' }),
    tx({ amount: 5000, category: 'Investment' }),
    tx({ amount: 4000, category: 'EMI' }),
    tx({ amount: 500, type: 'credit', category: 'Refund' }),
    tx({ amount: 50000, type: 'credit', category: 'Salary' }),
    tx({ amount: 9000, transfer: true }),
  ];
  const s = summarizeRange(txs, D('2026-11-01T00:00:00'), D('2026-12-01T00:00:00'));
  assert.equal(s.spent, 6500); // 3000 + 4000 − 500
  assert.equal(s.income, 50000);
  assert.equal(s.invested, 5000);
  assert.equal(s.cardBills, 3000);
  assert.equal(s.moved, 9000);
  assert.equal(s.leftOver, 38500);
  assert.equal(txKind({ type: 'credit', category: 'Card bill' }), 'cardbill');
});

test('debit card payments belong to the bank account', async () => {
  const { accountKeys, spentByAccount } = await import('./accounts.ts');
  const a = tx({ bank: 'HDFC', account: '5678', amount: 100 });
  const card = tx({ bank: 'HDFC', account: '9911', debitCard: true, amount: 800 });
  const keys = accountKeys([a, card]);
  assert.equal(keys.get(card.id), 'HDFC|5678');
  assert.equal(deriveAccounts([a, card]).length, 1);
  assert.equal(spentByAccount([a, card], D('2026-11-01T00:00:00'), D('2026-12-01T00:00:00')).get('HDFC|5678'), 900);
});

test('periods: day, week from Monday, month, year', async () => {
  const { periodBounds, shiftPeriod } = await import('./money.ts');
  const wed = new Date('2026-12-02T15:00:00');
  assert.equal(new Date(periodBounds('week', wed).from).getDate(), 30); // Monday 30 Nov
  assert.equal(new Date(periodBounds('month', wed).from).getDate(), 1);
  assert.equal(new Date(periodBounds('year', wed).to).getFullYear(), 2027);
  assert.equal(shiftPeriod('month', wed, -1).getMonth(), 10);
});

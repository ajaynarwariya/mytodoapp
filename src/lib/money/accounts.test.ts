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

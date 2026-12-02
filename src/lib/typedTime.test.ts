import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTyped, parseTypedDate, sameOrAfterDay } from './typedTime.ts';

test('typed times', () => {
  assert.deepEqual(parseTyped('7', '30', false), { h: 7, m: 30 });
  assert.deepEqual(parseTyped('12', '00', false), { h: 0, m: 0 }); // 12 AM = midnight
  assert.deepEqual(parseTyped('12', '15', true), { h: 12, m: 15 }); // 12 PM = noon
  assert.deepEqual(parseTyped('11', '', true), { h: 23, m: 0 });
  assert.equal(parseTyped('13', '00', false), null);
  assert.equal(parseTyped('0', '00', false), null);
  assert.equal(parseTyped('7', '60', false), null);
  assert.equal(parseTyped('', '10', false), null);
});

test('typed dates', () => {
  assert.equal(parseTypedDate('15', '12', '2026')?.toDateString(), new Date(2026, 11, 15).toDateString());
  assert.equal(parseTypedDate('1', '1', '27')?.getFullYear(), 2027);
  assert.equal(parseTypedDate('31', '4', '2026'), null); // no 31 April
  assert.equal(parseTypedDate('29', '2', '2028')?.getDate(), 29); // leap year
  assert.equal(parseTypedDate('29', '2', '2026'), null);
  assert.equal(parseTypedDate('', '2', '2026'), null);
  assert.equal(sameOrAfterDay(new Date(2026, 11, 2, 1), new Date(2026, 11, 2, 23)), true);
});

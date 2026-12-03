import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextSundayAt, weeklySummaryText } from './weekly.ts';

test('nextSundayAt: this Sunday evening, or next week once it has passed', () => {
  assert.equal(nextSundayAt(new Date('2026-12-02T14:00'), 19).toString(), new Date('2026-12-06T19:00').toString()); // Wednesday
  assert.equal(nextSundayAt(new Date('2026-12-06T10:00'), 19).toString(), new Date('2026-12-06T19:00').toString()); // Sunday morning
  assert.equal(nextSundayAt(new Date('2026-12-06T20:00'), 19).toString(), new Date('2026-12-13T19:00').toString()); // Sunday night
});

test('weeklySummaryText: averages over days with data, totals and the best day', () => {
  const t = weeklySummaryText([
    { day: '2026-11-30', glasses: 6, waterGoal: 8, steps: 4000, sleepMs: 7 * 3600_000, spent: 500, tasksDone: 2 },
    { day: '2026-12-01', glasses: 8, waterGoal: 8, steps: 8000, sleepMs: 8 * 3600_000, spent: 1500, tasksDone: 1 },
    { day: '2026-12-02', glasses: 0, waterGoal: 8 },
  ]);
  assert.match(t, /^Water 7 of 8 glasses a day/);
  assert.match(t, /6,000 steps a day/);
  assert.match(t, /sleep 7h 30m a night/);
  assert.match(t, /spent ₹2,000/);
  assert.match(t, /3 tasks done/);
  assert.match(t, /Best day: Tuesday/);
});

test('weeklySummaryText: nothing logged', () => {
  assert.match(weeklySummaryText([{ day: '2026-12-01' }]), /^Log water/);
});

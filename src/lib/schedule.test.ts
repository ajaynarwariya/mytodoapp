import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  autoWaterGap,
  awakeMinutes,
  aysaDayKey,
  formatGap,
  awakeWindowFor,
  formatClock,
  isAwake,
  planWaterReminders,
} from './schedule.ts';

const d = (s: string) => new Date(s); // local time
const hhmm = (x: Date) => `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;

test('awake window handles bedtime after midnight', () => {
  const w = awakeWindowFor(d('2026-12-01T00:00:00'), '07:00', '01:00');
  assert.equal(w.start.getDate(), 1);
  assert.equal(w.end.getDate(), 2);
  assert.equal(hhmm(w.end), '01:00');
});

test('isAwake respects wake and sleep times', () => {
  assert.equal(isAwake(d('2026-12-01T06:59:00'), '07:00', '23:00'), false);
  assert.equal(isAwake(d('2026-12-01T07:00:00'), '07:00', '23:00'), true);
  assert.equal(isAwake(d('2026-12-01T23:30:00'), '07:00', '23:00'), false);
  assert.equal(isAwake(d('2026-12-02T00:30:00'), '07:00', '01:00'), true);
});

test('late night still belongs to the previous Aysa day', () => {
  assert.equal(aysaDayKey(d('2026-12-02T00:30:00'), '07:00', '01:00'), '2026-12-01');
  assert.equal(aysaDayKey(d('2026-12-02T08:00:00'), '07:00', '01:00'), '2026-12-02');
});

test('first reminder comes one interval after the last glass', () => {
  const plan = planWaterReminders({
    now: d('2026-12-01T10:00:00'), wake: '07:00', sleep: '23:00',
    intervalMin: 90, goal: 8, countToday: 2, lastDrink: d('2026-12-01T09:45:00'), windows: 1,
  });
  assert.equal(hhmm(plan[0].at), '11:15');
  assert.equal(hhmm(plan[1].at), '12:45');
  assert.equal(plan.length, 6); // 6 glasses missing, all fit before 22:30
});

test('no reminders in the 30 min before bedtime', () => {
  const plan = planWaterReminders({
    now: d('2026-12-01T21:00:00'), wake: '07:00', sleep: '23:00',
    intervalMin: 60, goal: 8, countToday: 2, lastDrink: d('2026-12-01T20:45:00'), windows: 1,
  });
  assert.deepEqual(plan.map((p) => hhmm(p.at)), ['21:45']);
});

test('goal reached today: only tomorrow morning reminders', () => {
  const plan = planWaterReminders({
    now: d('2026-12-01T15:00:00'), wake: '07:00', sleep: '23:00',
    intervalMin: 120, goal: 3, countToday: 3, lastDrink: d('2026-12-01T14:00:00'), windows: 2,
  });
  assert.equal(plan[0].kind, 'morning');
  assert.equal(plan[0].at.getDate(), 2);
  assert.equal(hhmm(plan[0].at), '07:30');
  assert.equal(plan.length, 3);
});

test('overdue reminder is pushed a few minutes ahead, never in the past', () => {
  const now = d('2026-12-01T12:00:00');
  const plan = planWaterReminders({
    now, wake: '07:00', sleep: '23:00',
    intervalMin: 60, goal: 8, countToday: 0, lastDrink: null, windows: 1,
  });
  assert.ok(plan[0].at > now);
  assert.equal(hhmm(plan[0].at), '12:05');
});

test('asleep at night: plan starts at next wake-up', () => {
  const plan = planWaterReminders({
    now: d('2026-12-01T23:30:00'), wake: '07:00', sleep: '23:00',
    intervalMin: 90, goal: 8, countToday: 5, lastDrink: d('2026-12-01T21:00:00'), windows: 1,
  });
  assert.equal(plan[0].at.getDate(), 2);
  assert.equal(hhmm(plan[0].at), '07:30');
});

test('formatClock 12h', () => {
  assert.equal(formatClock('00:15'), '12:15 AM');
  assert.equal(formatClock('13:05'), '1:05 PM');
});

test('auto water gap spreads the goal over the waking day', () => {
  // 7 AM to 11 PM: 16 h awake, minus 30 min after waking and 30 min before bed = 900 min.
  assert.equal(awakeMinutes('07:00', '23:00'), 960);
  assert.equal(autoWaterGap('07:00', '23:00', 8), 125); // 900 / 7 gaps = 128 -> 125
  // 10 L in 250 ml glasses = 40 glasses: 900 / 39 = 23 -> 20 min.
  assert.equal(autoWaterGap('07:00', '23:00', 40), 20);
  // Never closer than 15 minutes.
  assert.equal(autoWaterGap('07:00', '23:00', 100), 15);
  // Bedtime after midnight.
  assert.equal(awakeMinutes('09:00', '01:00'), 960);
  assert.equal(autoWaterGap('09:00', '01:00', 8), 125);
  assert.equal(formatGap(125), '2 h 5 min');
  assert.equal(formatGap(20), '20 min');
  assert.equal(formatGap(120), '2 h');
});

test('auto gap reminders reach the goal before bedtime', () => {
  const gap = autoWaterGap('07:00', '23:00', 40);
  const plan = planWaterReminders({
    now: d('2026-12-01T06:00:00'), wake: '07:00', sleep: '23:00', intervalMin: gap, goal: 40, countToday: 0, lastDrink: null, windows: 1,
  });
  assert.equal(plan.length, 40);
  assert.equal(hhmm(plan[0].at), '07:30');
  assert.ok(plan[plan.length - 1].at <= d('2026-12-01T22:30:00'));
});

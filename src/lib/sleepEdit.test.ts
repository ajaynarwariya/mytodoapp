import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_NIGHT_MS, missingMornings, morningKeyOf, nightProblem, nudge, usualNight } from './sleepEdit.ts';

const T = (s: string) => new Date(s).getTime();

test('morningKeyOf: local date as YYYY-MM-DD', () => {
  assert.equal(morningKeyOf(new Date('2026-12-03T07:00:00')), '2026-12-03');
  assert.equal(morningKeyOf(new Date('2026-01-05T23:59:00')), '2026-01-05');
});

test('usualNight: 23:00 bedtime is the evening before, wake-up that morning', () => {
  assert.deepEqual(usualNight('2026-12-03', '23:00', '07:00'), { start: T('2026-12-02T23:00:00'), end: T('2026-12-03T07:00:00') });
});

test('usualNight: a bedtime after midnight (01:30) is on the same date as the morning', () => {
  assert.deepEqual(usualNight('2026-12-03', '01:30', '08:00'), { start: T('2026-12-03T01:30:00'), end: T('2026-12-03T08:00:00') });
});

test('usualNight: works across a month end', () => {
  assert.deepEqual(usualNight('2026-12-01', '22:30', '06:00'), { start: T('2026-11-30T22:30:00'), end: T('2026-12-01T06:00:00') });
});

test('nightProblem: a normal night is fine', () => {
  assert.equal(nightProblem(T('2026-12-02T23:00:00'), T('2026-12-03T07:00:00')), null);
});

test('nightProblem: wake-up before bedtime, too short and too long are refused', () => {
  assert.match(nightProblem(T('2026-12-03T07:00:00'), T('2026-12-02T23:00:00')) ?? '', /after bedtime/);
  assert.match(nightProblem(T('2026-12-03T07:00:00'), T('2026-12-03T07:00:00')) ?? '', /after bedtime/);
  assert.match(nightProblem(T('2026-12-03T07:00:00'), T('2026-12-03T07:20:00')) ?? '', /half an hour/);
  assert.match(nightProblem(0, MAX_NIGHT_MS + 1) ?? '', /16 hours/);
  assert.equal(nightProblem(0, MAX_NIGHT_MS), null);
});

test('missingMornings: lists mornings with no night, today first', () => {
  const sleep = { '2026-12-03': {}, '2026-12-01': {} };
  assert.deepEqual(missingMornings(sleep, new Date('2026-12-03T10:00:00'), 5), ['2026-12-02', '2026-11-30', '2026-11-29']);
});

test('missingMornings: nothing recorded means every day is missing; all recorded means none', () => {
  assert.equal(missingMornings({}, new Date('2026-12-03T10:00:00'), 30).length, 30);
  const all = Object.fromEntries(missingMornings({}, new Date('2026-12-03T10:00:00'), 7).map((k) => [k, {}]));
  assert.deepEqual(missingMornings(all, new Date('2026-12-03T10:00:00'), 7), []);
});

test('nudge: moves by minutes, both ways', () => {
  assert.equal(nudge(T('2026-12-02T23:00:00'), 15), T('2026-12-02T23:15:00'));
  assert.equal(nudge(T('2026-12-02T23:00:00'), -30), T('2026-12-02T22:30:00'));
});

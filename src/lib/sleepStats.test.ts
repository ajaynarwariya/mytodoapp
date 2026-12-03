import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatHours, monthlyHours, nightlyHours, plannedHours, recentNights, sleepRhythm } from './sleepStats.ts';

const at = (s: string) => new Date(s).getTime();
const night = (bed: string, wake: string) => ({ start: at(bed), end: at(wake) });

const sleep = {
  '2026-12-01': night('2026-11-30T23:00', '2026-12-01T07:00'), // 8h
  '2026-12-02': night('2026-12-02T00:30', '2026-12-02T06:30'), // 6h
  '2026-11-15': night('2026-11-14T23:30', '2026-11-15T07:30'), // 8h
};
const now = new Date('2026-12-02T14:00');

test('nightlyHours: one value per morning, 0 when nothing recorded', () => {
  const h = nightlyHours(sleep, 3, now);
  assert.deepEqual(h.map((d) => d.key), ['2026-11-30', '2026-12-01', '2026-12-02']);
  assert.deepEqual(h.map((d) => d.value), [0, 8, 6]);
});

test('monthlyHours: average of recorded nights only', () => {
  const m = monthlyHours(sleep, 2, now);
  assert.deepEqual(m.map((x) => x.key), ['2026-11', '2026-12']);
  assert.equal(m[0].value, 8);
  assert.equal(m[1].value, 7);
  assert.equal(m[1].nights, 2);
});

test('sleepRhythm: bedtimes either side of midnight average correctly', () => {
  const r = sleepRhythm([sleep['2026-12-01'], sleep['2026-12-02']])!;
  assert.equal(r.bedtime, '23:45');
  assert.equal(r.wake, '06:45');
  assert.equal(r.hours, 7);
  assert.equal(r.spreadMin, 45);
  assert.equal(sleepRhythm([]), null);
});

test('recentNights: newest first, within the range', () => {
  assert.deepEqual(recentNights(sleep, 7, now).map((n) => n.key), ['2026-12-02', '2026-12-01']);
  assert.equal(recentNights(sleep, 30, now).length, 3);
});

test('formatHours and plannedHours', () => {
  assert.equal(formatHours(7.5), '7h 30m');
  assert.equal(formatHours(8), '8h');
  assert.equal(formatHours(0.5), '30m');
  assert.equal(plannedHours('23:00', '07:00'), 8);
  assert.equal(plannedHours('01:00', '08:30'), 7.5);
});

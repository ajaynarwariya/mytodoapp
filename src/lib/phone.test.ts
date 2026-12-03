import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartHours, compareWith, continuousUseMinutes, countUnlocks, formatDuration, guessSleep, screenOnPeriods, usageEnd, usageTooOld, type ScreenEvent } from './phone.ts';

const T = (s: string) => new Date(s).getTime();
const ev = (s: string, type: ScreenEvent['type']): ScreenEvent => ({ t: T(s), type });
const hm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

const night: ScreenEvent[] = [
  ev('2026-12-01T21:30:00', 'on'), ev('2026-12-01T21:31:00', 'unlock'), ev('2026-12-01T23:40:00', 'off'),
  // checked the time at 3 AM for 20 seconds: ignored
  ev('2026-12-02T03:00:00', 'on'), ev('2026-12-02T03:00:20', 'off'),
  ev('2026-12-02T06:50:00', 'on'), ev('2026-12-02T06:50:30', 'unlock'), ev('2026-12-02T07:30:00', 'off'),
];

test('screen-on periods', () => {
  const p = screenOnPeriods(night, T('2026-12-01T21:00:00'), T('2026-12-02T12:00:00'));
  assert.equal(p.length, 3);
  assert.equal(hm(p[0].start), '21:30');
});

test('unlock count', () => {
  assert.equal(countUnlocks(night, T('2026-12-01T00:00:00'), T('2026-12-03T00:00:00')), 2);
});

test('sleep guess ignores a short check at night', () => {
  const g = guessSleep(night, T('2026-12-01T21:00:00'), T('2026-12-02T12:00:00'), T('2026-12-02T13:00:00'));
  assert.ok(g);
  assert.equal(hm(g.start), '23:40');
  assert.equal(hm(g.end), '06:50');
});

test('no guess while the night is still running', () => {
  const g = guessSleep(night.slice(0, 3), T('2026-12-01T21:00:00'), T('2026-12-02T12:00:00'), T('2026-12-02T01:00:00'));
  assert.equal(g, null);
});

test('no guess without any phone use', () => {
  assert.equal(guessSleep([], T('2026-12-01T21:00:00'), T('2026-12-02T12:00:00'), T('2026-12-02T13:00:00')), null);
});

test('continuous use joins short blinks and resets after a real break', () => {
  const now = T('2026-12-02T10:30:00');
  const e = [
    ev('2026-12-02T09:00:00', 'on'), ev('2026-12-02T09:20:00', 'off'), // break of 40 min
    ev('2026-12-02T10:00:00', 'on'), ev('2026-12-02T10:10:00', 'off'), ev('2026-12-02T10:10:30', 'on'),
  ];
  assert.equal(continuousUseMinutes(e, now), 30);
  assert.equal(continuousUseMinutes([...e, ev('2026-12-02T10:20:00', 'off')], now), 0);
});

test('a long phone-free morning does not beat a short night', () => {
  const e = [
    ev('2026-12-01T22:00:00', 'on'), ev('2026-12-02T01:30:00', 'off'),
    ev('2026-12-02T06:00:00', 'on'), ev('2026-12-02T06:40:00', 'off'), // then no phone until noon
  ];
  const g = guessSleep(e, T('2026-12-01T21:00:00'), T('2026-12-02T12:00:00'), T('2026-12-02T13:00:00'));
  assert.ok(g);
  assert.equal(hm(g.start), '01:30');
  assert.equal(hm(g.end), '06:00');
});

test('usageEnd: a finished range is read in full', () => {
  const from = T('2026-12-01T00:00:00');
  const to = T('2026-12-02T00:00:00');
  assert.equal(usageEnd(from, to, T('2026-12-03T18:00:00')), to);
});

test('usageEnd: a range still running stops at now', () => {
  const from = T('2026-12-03T00:00:00');
  assert.equal(usageEnd(from, T('2026-12-04T00:00:00'), T('2026-12-03T18:00:00')), T('2026-12-03T18:00:00'));
});

test('usageEnd: yesterday is read only up to the same time as today has reached', () => {
  const today = T('2026-12-03T00:00:00');
  const now = T('2026-12-03T18:00:00');
  assert.equal(usageEnd(T('2026-12-02T00:00:00'), today, now, today), T('2026-12-02T18:00:00'));
});

test('usageEnd: last week is read only as far as this week has got', () => {
  const thisWeek = T('2026-11-30T00:00:00');
  const now = T('2026-12-03T18:00:00'); // Thursday evening
  assert.equal(usageEnd(T('2026-11-23T00:00:00'), thisWeek, now, thisWeek), T('2026-11-26T18:00:00'));
});

test('compareWith: wording for days and weeks, running or finished', () => {
  assert.equal(compareWith('day', true), 'yesterday by this time');
  assert.equal(compareWith('day', false), 'the day before');
  assert.equal(compareWith('week', true), 'last week by this time');
  assert.equal(compareWith('week', false), 'the week before');
});

test('usageTooOld: the last week is fine, older ranges are not', () => {
  const now = new Date('2026-12-03T18:00:00');
  assert.equal(usageTooOld(T('2026-12-03T00:00:00'), now), false);
  assert.equal(usageTooOld(T('2026-11-27T00:00:00'), now), false);
  assert.equal(usageTooOld(T('2026-11-25T00:00:00'), now), true);
});

test('chartHours: short values that fit the chart boxes', () => {
  assert.equal(chartHours(0.75), '45m');
  assert.equal(chartHours(5.3), '5h 18m');
  assert.equal(chartHours(4), '4h');
  assert.equal(chartHours(28.2), '28h');
  assert.ok(chartHours(9.99).length <= 6);
});

test('formatDuration: minutes, hours and both', () => {
  assert.equal(formatDuration(20_000), '< 1 min');
  assert.equal(formatDuration(41 * 60_000), '41 min');
  assert.equal(formatDuration(120 * 60_000), '2h');
  assert.equal(formatDuration(132 * 60_000), '2h 12m');
});

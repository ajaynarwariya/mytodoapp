import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatLeft, skyFor } from './sky.ts';

test('dawn, day, dusk and night across a 07:00–23:00 day', () => {
  const at = (s: string) => skyFor(new Date(s), '07:00', '23:00');
  assert.equal(at('2026-12-02T07:30:00').phase, 'dawn');
  assert.equal(at('2026-12-02T15:00:00').phase, 'day');
  assert.equal(Math.round(at('2026-12-02T15:00:00').progress * 100), 50);
  assert.equal(at('2026-12-02T22:00:00').phase, 'dusk');
  assert.equal(at('2026-12-02T23:30:00').phase, 'night');
  assert.equal(at('2026-12-03T03:00:00').phase, 'night');
  assert.equal(Math.round(at('2026-12-03T03:00:00').progress * 100), 50);
  assert.equal(formatLeft(at('2026-12-02T15:00:00').leftMs), '8 h 0 min');
});

test('late bedtime after midnight', () => {
  const s = skyFor(new Date('2026-12-03T00:30:00'), '08:00', '01:30');
  assert.equal(s.phase, 'dusk');
  assert.equal(formatLeft(s.leftMs), '1 h 0 min');
});

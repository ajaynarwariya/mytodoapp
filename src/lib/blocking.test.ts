import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChange, blockReason, canBeStrict, gentleOverLimit, isLoosening, settlePending, type BlockRules } from './blocking.ts';

const base: BlockRules = {
  enabled: true,
  bedtimeBlock: true,
  focusBlock: true,
  apps: { 'com.instagram.android': { mode: 'strict', limit: 45 }, 'com.facebook.katana': { mode: 'gentle', limit: 60 } },
};
const IG = 'com.instagram.android';
const ctx = (p: Partial<Parameters<typeof blockReason>[2]>) => ({
  now: new Date('2026-12-01T15:00:00'), usedMin: 10, sleep: '23:00', wake: '07:00', focusUntil: 0, unlockedUntil: 0, ownPkg: 'com.ajaynarwariya.aysa', ...p,
});

test('strict app: blocked over limit, at bedtime and during focus', () => {
  assert.equal(blockReason(IG, base, ctx({})), null);
  assert.equal(blockReason(IG, base, ctx({ usedMin: 45 })), 'limit');
  assert.equal(blockReason(IG, base, ctx({ now: new Date('2026-12-01T23:30:00') })), 'bedtime');
  assert.equal(blockReason(IG, base, ctx({ now: new Date('2026-12-02T06:30:00') })), 'bedtime');
  assert.equal(blockReason(IG, base, ctx({ focusUntil: new Date('2026-12-01T15:20:00').getTime() })), 'focus');
});

test('emergency unlock and gentle/free apps are never blocked', () => {
  assert.equal(blockReason(IG, base, ctx({ usedMin: 90, unlockedUntil: new Date('2026-12-01T15:04:00').getTime() })), null);
  assert.equal(blockReason('com.facebook.katana', base, ctx({ usedMin: 999 })), null);
  assert.equal(blockReason('com.whatsapp', base, ctx({ usedMin: 999 })), null);
  assert.equal(blockReason(IG, { ...base, enabled: false }, ctx({ usedMin: 999 })), null);
});

test('phone, SMS and Aysa can never be strict', () => {
  assert.equal(canBeStrict('com.google.android.dialer', 'x'), false);
  assert.equal(canBeStrict('com.google.android.apps.messaging', 'x'), false);
  assert.equal(canBeStrict('com.ajaynarwariya.aysa', 'com.ajaynarwariya.aysa'), false);
  assert.equal(canBeStrict(IG, 'x'), true);
  const rules = { ...base, apps: { 'com.google.android.dialer': { mode: 'strict' as const, limit: 1 } } };
  assert.equal(blockReason('com.google.android.dialer', rules, ctx({ usedMin: 99 })), null);
});

test('loosening vs tightening', () => {
  assert.equal(isLoosening(base, { ...base, apps: { ...base.apps, [IG]: { mode: 'strict', limit: 30 } } }), false);
  assert.equal(isLoosening(base, { ...base, apps: { ...base.apps, [IG]: { mode: 'strict', limit: 60 } } }), true);
  assert.equal(isLoosening(base, { ...base, apps: { ...base.apps, [IG]: { mode: 'gentle', limit: 45 } } }), true);
  assert.equal(isLoosening(base, { ...base, enabled: false }), true);
  assert.equal(isLoosening(base, { ...base, bedtimeBlock: false }), true);
  assert.equal(isLoosening(base, { ...base, apps: { ...base.apps, 'com.snapchat.android': { mode: 'strict', limit: 20 } } }), false);
});

test('strict mode delays loosening until tomorrow', () => {
  const looser = { ...base, apps: { ...base.apps, [IG]: { mode: 'strict' as const, limit: 120 } } };
  const r = applyChange(base, looser, true, '2026-12-02');
  assert.equal(r.rules, base);
  assert.equal(r.pending?.effectiveDay, '2026-12-02');
  assert.equal(settlePending(r.rules, r.pending, '2026-12-01').rules, base);
  assert.equal(settlePending(r.rules, r.pending, '2026-12-02').rules, looser);
  assert.equal(applyChange(base, looser, false, '2026-12-02').rules, looser); // strict mode off: immediate
});

test('gentle nudges once per app per day', () => {
  assert.deepEqual(gentleOverLimit(base, { 'com.facebook.katana': 61 }, []), ['com.facebook.katana']);
  assert.deepEqual(gentleOverLimit(base, { 'com.facebook.katana': 61 }, ['com.facebook.katana']), []);
});

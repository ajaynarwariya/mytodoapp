import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmi, bmiLabel, daysLeft, doseKey, dosesToday, sittingTooLong, updateSteps, weightTrend, type Medicine, type StepState } from './health.ts';

const med = (p: Partial<Medicine>): Medicine => ({ id: 'm', name: 'Vitamin D', dose: '1 tablet', times: ['08:00', '20:00'], food: 'after', left: 20, perDose: 1, active: true, ...p });

test('doses today: order, taken, missed', () => {
  const now = new Date('2026-12-01T11:00:00');
  const meds = [med({}), med({ id: 'n', name: 'BP', times: ['09:30'] })];
  const items = dosesToday(meds, { [doseKey('m', '2026-12-01', '08:00')]: 1 }, '2026-12-01', now);
  assert.deepEqual(items.map((i) => `${i.med.id}@${i.time}`), ['m@08:00', 'n@09:30', 'm@20:00']);
  assert.equal(items[0].taken, true);
  assert.equal(items[1].missed, false); // 90 min late, not yet missed
  assert.equal(dosesToday(meds, {}, '2026-12-01', new Date('2026-12-01T12:00:00'))[1].missed, true);
});

test('days of medicine left', () => {
  assert.equal(daysLeft(med({ left: 7 })), 3);
  assert.equal(daysLeft(med({ left: null })), null);
});

test('steps: adds deltas, survives a phone restart', () => {
  let s: StepState = { daily: {}, lastSensor: null, recent: [] };
  s = updateSteps(s, 10000, new Date('2026-12-01T08:00:00'), '2026-12-01'); // first reading: baseline only
  assert.equal(s.daily['2026-12-01'], 0);
  s = updateSteps(s, 12500, new Date('2026-12-01T10:00:00'), '2026-12-01');
  assert.equal(s.daily['2026-12-01'], 2500);
  s = updateSteps(s, 300, new Date('2026-12-01T11:00:00'), '2026-12-01'); // rebooted
  assert.equal(s.daily['2026-12-01'], 2800);
  s = updateSteps(s, 1300, new Date('2026-12-02T09:00:00'), '2026-12-02');
  assert.equal(s.daily['2026-12-02'], 1000);
});

test('sitting too long', () => {
  const t = (h: string) => new Date(`2026-12-01T${h}:00`).getTime();
  const still: [number, number][] = [[t('10:00'), 3000], [t('10:30'), 3020], [t('11:05'), 3050]];
  assert.equal(sittingTooLong(still, new Date('2026-12-01T11:05:00')), true);
  const walked: [number, number][] = [[t('10:00'), 3000], [t('11:05'), 3600]];
  assert.equal(sittingTooLong(walked, new Date('2026-12-01T11:05:00')), false);
  assert.equal(sittingTooLong([[t('10:30'), 3000]], new Date('2026-12-01T11:05:00')), false); // not enough data
});

test('weight trend and BMI', () => {
  const now = new Date('2026-12-01');
  const tr = weightTrend([{ date: new Date('2026-10-20').getTime(), kg: 80 }, { date: new Date('2026-11-25').getTime(), kg: 78.4 }], now);
  assert.deepEqual(tr, { latest: 78.4, change30: -1.6, first: 80 });
  assert.equal(bmi(70, 170), 24.2);
  assert.equal(bmiLabel(24.2), 'Overweight');
});

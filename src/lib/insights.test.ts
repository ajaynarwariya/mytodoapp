import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterQuiet, biggestGap, earnedBadges, healthScore, inQuietHours, weekStart, weeklyProgress, type DayData } from './insights.ts';

const H = 3_600_000;

test('perfect day scores 100', () => {
  const s = healthScore({ day: 'd', sleepMs: 8 * H, glasses: 8, waterGoal: 8, steps: 9000, stepGoal: 8000, screenMs: 2 * H, mood: 5, medsTaken: 2, medsTotal: 2 });
  assert.equal(s.score, 100);
});

test('missing parts are left out, not counted as zero', () => {
  const s = healthScore({ day: 'd', sleepMs: 8 * H, glasses: 4, waterGoal: 8 });
  // sleep 25/25 + water 10/20 = 35/45
  assert.equal(s.score, 78);
  assert.equal(healthScore({ day: 'd', mood: 3 }).score, null); // too little data
});

test('short sleep and long screen time pull the score down; biggest gap found', () => {
  const s = healthScore({ day: 'd', sleepMs: 5.5 * H, glasses: 8, waterGoal: 8, screenMs: 6 * H });
  assert.ok(s.score! < 70);
  assert.equal(biggestGap(s.parts)?.key, 'sleep');
});

test('weekly goal progress', () => {
  const week: DayData[] = [
    { day: '1', sleepMs: 7.5 * H }, { day: '2', sleepMs: 6 * H }, { day: '3', sleepMs: 8 * H },
  ];
  assert.deepEqual(weeklyProgress({ kind: 'sleep7', days: 2 }, week), { met: 2, target: 2, done: true });
  assert.equal(weeklyProgress({ kind: 'nospend', days: 3 }, [{ day: '1', spent: 0 }, { day: '2', spent: 120 }]).met, 1);
  assert.equal(weekStart(new Date('2026-12-03T15:00:00')).getDate(), 30); // Thursday -> Monday Nov 30
});

test('badges', () => {
  const days: DayData[] = Array.from({ length: 7 }, (_, i) => ({ day: String(i), glasses: 8, waterGoal: 8, steps: i === 3 ? 10500 : 4000, screenMs: 2 * H }));
  const b = earnedBadges({ days, focusSessions: 3, bestHabitStreak: 5, goalsReached: 0, journalStreak: 0 });
  assert.deepEqual(b.sort(), ['screen3w', 'steps10k', 'water7']);
});

test('quiet hours, including across midnight', () => {
  const w = [{ from: '13:00', to: '14:00', label: 'Lunch meeting' }, { from: '23:30', to: '06:00', label: 'Night' }];
  assert.equal(inQuietHours(new Date('2026-12-01T13:30:00'), w), true);
  assert.equal(inQuietHours(new Date('2026-12-01T14:00:00'), w), false);
  assert.equal(inQuietHours(new Date('2026-12-02T02:00:00'), w), true);
  const moved = afterQuiet(new Date('2026-12-01T13:20:00'), w);
  assert.equal(`${moved.getHours()}:${moved.getMinutes()}`, '14:0');
  const night = afterQuiet(new Date('2026-12-01T23:45:00'), w);
  assert.equal(night.getDate(), 2);
  assert.equal(night.getHours(), 6);
});

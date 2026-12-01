import { addDays, aysaDayKey, dayKey } from './schedule';
import type { Settings } from '../store/useAysa';

/** Glasses that belong to the current Aysa day (wake-up to bedtime). */
export function glassesToday(water: number[], s: Settings, now = new Date()): number[] {
  const key = aysaDayKey(now, s.wakeTime, s.sleepTime);
  return water.filter((t) => aysaDayKey(new Date(t), s.wakeTime, s.sleepTime) === key);
}

export function lastGlass(water: number[]): Date | null {
  return water.length ? new Date(water[water.length - 1]) : null;
}

/** Glasses per day for the last `days` days, oldest first. */
export function waterHistory(water: number[], s: Settings, days = 7, now = new Date()) {
  const counts = new Map<string, number>();
  for (const t of water) {
    const k = aysaDayKey(new Date(t), s.wakeTime, s.sleepTime);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const today = aysaDayKey(now, s.wakeTime, s.sleepTime);
  const [y, m, d] = today.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(base, i - (days - 1));
    const key = dayKey(day);
    return { key, day, count: counts.get(key) ?? 0 };
  });
}

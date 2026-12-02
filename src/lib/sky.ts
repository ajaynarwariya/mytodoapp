// Time of day for the Today sky picture. Pure logic, unit tested.
import { addDays, awakeWindowFor, currentOrNextWindow, type ClockTime } from './schedule.ts';

export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface Sky {
  phase: SkyPhase;
  /** 0..1 across your awake day (sun) or across the night (moon). */
  progress: number;
  /** Awake: time until bedtime. Asleep: time until wake-up. */
  leftMs: number;
}

const EDGE = 90 * 60_000; // first and last 90 minutes of the day are dawn and dusk

export function skyFor(now: Date, wake: ClockTime, sleep: ClockTime): Sky {
  const w = currentOrNextWindow(now, wake, sleep);
  const t = now.getTime();
  if (t >= w.start.getTime() && t < w.end.getTime()) {
    const len = w.end.getTime() - w.start.getTime();
    const since = t - w.start.getTime();
    const left = w.end.getTime() - t;
    return { phase: since < EDGE ? 'dawn' : left < EDGE ? 'dusk' : 'day', progress: since / len, leftMs: left };
  }
  const nightStart = awakeWindowFor(addDays(w.start, -1), wake, sleep).end.getTime();
  const len = Math.max(1, w.start.getTime() - nightStart);
  return { phase: 'night', progress: Math.min(1, Math.max(0, (t - nightStart) / len)), leftMs: w.start.getTime() - t };
}

export function formatLeft(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

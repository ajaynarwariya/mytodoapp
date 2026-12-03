// Sleep history: nights per day and per month, average bedtime and wake-up. Pure logic, unit tested.
import { addDays, dayKey } from './schedule.ts';

export interface Night {
  start: number;
  end: number;
  confirmed?: boolean;
  source?: 'guess' | 'manual';
}

const HOUR = 60 * 60_000;

/** Hours slept for each of the last `days` mornings (oldest first); 0 when nothing was recorded. */
export function nightlyHours(sleep: Record<string, Night>, days: number, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1));
    const key = dayKey(day);
    const e = sleep[key];
    return { key, day, value: e ? (e.end - e.start) / HOUR : 0 };
  });
}

/** Average hours per recorded night for each of the last `months` months (oldest first). */
export function monthlyHours(sleep: Record<string, Night>, months: number, now = new Date()) {
  return Array.from({ length: months }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    const prefix = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-`;
    const nights = Object.entries(sleep).filter(([k]) => k.startsWith(prefix));
    const total = nights.reduce((n, [, e]) => n + (e.end - e.start) / HOUR, 0);
    return { key: prefix.slice(0, -1), day, value: nights.length ? total / nights.length : 0, nights: nights.length };
  });
}

/** Minutes after noon, so a bedtime of 23:30 (690) and 00:30 (750) average sensibly. */
function afterNoon(t: number) {
  const d = new Date(t);
  return (((d.getHours() - 12 + 24) % 24) * 60 + d.getMinutes());
}

/** "23:45" style clock from minutes after noon. */
function clockFromNoon(m: number) {
  const mins = Math.round(m + 12 * 60) % (24 * 60);
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

/** Usual bedtime and wake-up over the nights given, and how much bedtime moves around. */
export function sleepRhythm(nights: Night[]) {
  if (!nights.length) return null;
  const beds = nights.map((n) => afterNoon(n.start));
  // Wake-ups are compared from midnight (they are in the morning).
  const wakes = nights.map((n) => {
    const d = new Date(n.end);
    return d.getHours() * 60 + d.getMinutes();
  });
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const bed = mean(beds);
  const wake = mean(wakes);
  const spread = Math.sqrt(mean(beds.map((b) => (b - bed) ** 2))); // minutes
  const hours = mean(nights.map((n) => (n.end - n.start) / HOUR));
  return {
    bedtime: clockFromNoon(bed),
    wake: clockFromNoon(Math.round(wake) - 12 * 60),
    hours,
    /** Bedtime varies by about this many minutes. */
    spreadMin: Math.round(spread),
    nights: nights.length,
  };
}

/** Nights in the last `days` mornings, newest first. */
export function recentNights(sleep: Record<string, Night>, days: number, now = new Date()) {
  const from = dayKey(addDays(new Date(now.getFullYear(), now.getMonth(), now.getDate()), -(days - 1)));
  return Object.entries(sleep)
    .filter(([k]) => k >= from)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, e]) => ({ key, ...e }));
}

/** "6h 40m" from hours. */
export function formatHours(h: number) {
  const mins = Math.round(h * 60);
  if (!mins) return '0h';
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return hh ? (mm ? `${hh}h ${mm}m` : `${hh}h`) : `${mm}m`;
}

/** The sleep you planned for in Settings (bedtime to wake-up), in hours. */
export function plannedHours(sleepTime: string, wakeTime: string) {
  const [sh, sm] = sleepTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  const mins = (wh * 60 + wm - (sh * 60 + sm) + 24 * 60) % (24 * 60);
  return mins / 60;
}

// Pure date and reminder-planning logic. No React Native imports here,
// so it can be unit tested with `npm test` (node --test).

/** "HH:MM" in 24h, e.g. "07:00" or "23:30". */
export type ClockTime = string;

export function parseClock(t: ClockTime): { h: number; m: number } {
  const [h, m] = t.split(':').map(Number);
  return { h: h || 0, m: m || 0 };
}

export function clockToMinutes(t: ClockTime): number {
  const { h, m } = parseClock(t);
  return h * 60 + m;
}

export function minutesToClock(total: number): ClockTime {
  const n = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

/** Local calendar day key, e.g. "2026-12-01". */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function atClock(day: Date, t: ClockTime): Date {
  const { h, m } = parseClock(t);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export interface AwakeWindow {
  start: Date; // wake-up time
  end: Date; // bedtime (may be after midnight, i.e. on the next calendar day)
}

/** The awake window that begins on the calendar day of `day`. */
export function awakeWindowFor(day: Date, wake: ClockTime, sleep: ClockTime): AwakeWindow {
  const start = atClock(day, wake);
  let end = atClock(day, sleep);
  if (end <= start) end = addDays(end, 1); // bedtime after midnight
  return { start, end };
}

/**
 * The awake window that `now` belongs to: either the one currently running,
 * or, when asleep, the one that starts next.
 */
export function currentOrNextWindow(now: Date, wake: ClockTime, sleep: ClockTime): AwakeWindow {
  // A window that started yesterday can still be running (late bedtime).
  for (const offset of [-1, 0, 1]) {
    const w = awakeWindowFor(addDays(now, offset), wake, sleep);
    if (now < w.end) return w;
  }
  return awakeWindowFor(addDays(now, 1), wake, sleep);
}

export function isAwake(now: Date, wake: ClockTime, sleep: ClockTime): boolean {
  const w = currentOrNextWindow(now, wake, sleep);
  return now >= w.start && now < w.end;
}

/** The "Aysa day" a moment belongs to: the day its awake window started. */
export function aysaDayKey(now: Date, wake: ClockTime, sleep: ClockTime): string {
  const w = currentOrNextWindow(now, wake, sleep);
  return now >= w.start ? dayKey(w.start) : dayKey(now);
}

export interface WaterPlanInput {
  now: Date;
  wake: ClockTime;
  sleep: ClockTime;
  intervalMin: number;
  goal: number;
  /** Glasses logged in the current awake window. */
  countToday: number;
  /** Time of the last glass, if any (any day). */
  lastDrink: Date | null;
  /** How many future awake windows to plan, counting the current one. */
  windows?: number;
}

export interface PlannedReminder {
  at: Date;
  kind: 'nudge' | 'morning';
}

/** Stop this long before bedtime so we never buzz while falling asleep. */
const BEDTIME_BUFFER_MIN = 30;
/** First reminder of a new day comes this long after waking up. */
const MORNING_DELAY_MIN = 30;

/**
 * Plans water reminders:
 * - Only while awake, never in the last 30 min before bedtime.
 * - In the current window: one `interval` after the last glass (or after waking),
 *   then every `interval`, until the goal is reached.
 * - Future windows: 30 min after waking, then every `interval`.
 * Re-run this after every logged glass or settings change.
 */
export function planWaterReminders(input: WaterPlanInput): PlannedReminder[] {
  const { now, wake, sleep, goal, countToday, lastDrink } = input;
  const interval = Math.max(15, input.intervalMin) * 60_000;
  const windows = input.windows ?? 2;
  const out: PlannedReminder[] = [];

  let w = currentOrNextWindow(now, wake, sleep);
  for (let i = 0; i < windows; i++) {
    const cutoff = w.end.getTime() - BEDTIME_BUFFER_MIN * 60_000;
    const inThisWindow = now >= w.start && now < w.end;
    let remaining: number;
    let t: number;
    let first: PlannedReminder['kind'];

    if (inThisWindow) {
      remaining = Math.max(0, goal - countToday);
      const base = lastDrink && lastDrink >= w.start ? lastDrink.getTime() : w.start.getTime();
      t = base + interval;
      first = 'nudge';
      // Overdue already: remind soon, not in the past.
      if (t <= now.getTime()) t = now.getTime() + 5 * 60_000;
    } else {
      remaining = goal;
      t = w.start.getTime() + MORNING_DELAY_MIN * 60_000;
      first = 'morning';
    }

    let kind = first;
    // One reminder per glass still missing; stops once the goal is reached.
    for (let n = 0; n < remaining && t < cutoff; n++) {
      if (t > now.getTime()) out.push({ at: new Date(t), kind });
      t += interval;
      kind = 'nudge';
    }

    w = awakeWindowFor(addDays(w.start, 1), wake, sleep);
  }
  return out;
}

/** Minutes awake between wake-up and bedtime (bedtime after midnight is fine). */
export function awakeMinutes(wake: ClockTime, sleep: ClockTime): number {
  const m = (clockToMinutes(sleep) - clockToMinutes(wake) + 24 * 60) % (24 * 60);
  return m === 0 ? 24 * 60 : m;
}

/**
 * The gap between glasses that spreads the goal evenly over the day: first glass 30 min after
 * waking, last one 30 min before bed. Rounded down to 5 minutes, never under 15.
 */
export function autoWaterGap(wake: ClockTime, sleep: ClockTime, goal: number): number {
  const usable = Math.max(60, awakeMinutes(wake, sleep) - MORNING_DELAY_MIN - BEDTIME_BUFFER_MIN);
  const gaps = Math.max(1, goal - 1);
  return Math.max(15, Math.floor(usable / gaps / 5) * 5);
}

/** The reminder gap in use: the one picked, or the automatic one when set to Auto (0). */
export function waterGapMin(s: { waterIntervalMin: number; wakeTime: ClockTime; sleepTime: ClockTime; waterGoal: number }): number {
  return s.waterIntervalMin > 0 ? s.waterIntervalMin : autoWaterGap(s.wakeTime, s.sleepTime, s.waterGoal);
}

/** "2 h 5 min", "45 min". */
export function formatGap(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

export function formatClock(t: ClockTime, use24h = false): string {
  const { h, m } = parseClock(t);
  if (use24h) return t;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatTime(d: Date, use24h = false): string {
  return formatClock(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, use24h);
}

export function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

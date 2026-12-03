// Pure logic for screen time, unlocks, sleep guess and eye rest.
// Input is the screen event list from the native AysaUsage module. Unit tested.

export interface ScreenEvent {
  t: number;
  type: 'on' | 'off' | 'unlock';
}

export interface Interval {
  start: number;
  end: number;
}

/** Turns on/off events into periods when the screen was on. */
export function screenOnPeriods(events: ScreenEvent[], from: number, to: number): Interval[] {
  const sorted = events.filter((e) => e.type !== 'unlock').sort((a, b) => a.t - b.t);
  const out: Interval[] = [];
  let onSince: number | null = null;
  // If the first event is "off", the screen was on from the start of the range.
  if (sorted.length && sorted[0].type === 'off') onSince = from;
  for (const e of sorted) {
    if (e.type === 'on' && onSince === null) onSince = Math.max(e.t, from);
    if (e.type === 'off' && onSince !== null) {
      if (e.t > onSince) out.push({ start: onSince, end: Math.min(e.t, to) });
      onSince = null;
    }
  }
  if (onSince !== null && to > onSince) out.push({ start: onSince, end: to });
  return out.filter((p) => p.end > p.start);
}

export function countUnlocks(events: ScreenEvent[], from: number, to: number): number {
  return events.filter((e) => e.type === 'unlock' && e.t >= from && e.t < to).length;
}

/** Screen-on periods shorter than this at night (checking the time) are ignored for sleep. */
const SHORT_CHECK_MS = 3 * 60_000;
/** A sleep needs at least this much phone-free time. */
const MIN_SLEEP_MS = 3 * 60 * 60_000;
/** Sleep must start within this long after `nightStart` (9 PM + 7 h = 4 AM). */
const LATEST_SLEEP_START_MS = 7 * 60 * 60_000;

export interface SleepGuess {
  start: number; // fell asleep
  end: number; // woke up
}

/**
 * Guesses last night's sleep: the longest phone-free stretch that starts after `nightStart`
 * (e.g. 9 PM yesterday) and ends before `morningEnd` (e.g. 12 noon today).
 * Short screen checks (under 3 min) inside it are ignored. Needs at least 3 h.
 */
export function guessSleep(
  events: ScreenEvent[],
  nightStart: number,
  morningEnd: number,
  now: number = Date.now(),
): SleepGuess | null {
  const to = Math.min(morningEnd, now);
  const used = screenOnPeriods(events, nightStart, to).filter((p) => p.end - p.start >= SHORT_CHECK_MS);
  // Gaps between real use are candidate sleeps.
  const found: { best: SleepGuess | null } = { best: null };
  let cursor = nightStart;
  const consider = (gapStart: number, gapEnd: number) => {
    const b = found.best;
    const startsAtNight = gapStart - nightStart <= LATEST_SLEEP_START_MS;
    if (startsAtNight && gapEnd - gapStart >= MIN_SLEEP_MS && (!b || gapEnd - gapStart > b.end - b.start)) {
      found.best = { start: gapStart, end: gapEnd };
    }
  };
  for (const p of used) {
    consider(cursor, p.start);
    cursor = Math.max(cursor, p.end);
  }
  // A gap still running at "now" is not finished, so it is not a full night yet.
  if (to === morningEnd) consider(cursor, morningEnd);
  // If the phone was never used in the window at all, we cannot tell: no guess.
  if (used.length === 0) return null;
  return found.best;
}

/**
 * Minutes of continuous screen-on use ending at `now` (0 if the screen is off now).
 * Short screen-off blinks under 1 minute do not break a session.
 */
export function continuousUseMinutes(events: ScreenEvent[], now: number): number {
  const periods = screenOnPeriods(events, now - 6 * 60 * 60_000, now);
  if (!periods.length) return 0;
  const last = periods[periods.length - 1];
  if (last.end < now - 60_000) return 0;
  let start = last.start;
  for (let i = periods.length - 2; i >= 0; i--) {
    if (start - periods[i].end < 60_000) start = periods[i].start;
    else break;
  }
  return Math.floor((now - start) / 60_000);
}

/**
 * Where to stop reading usage for `from`–`to`: never past now, and with `sameAs` (the start of the period
 * still running) only as far into this range as that period has got, so today until now is compared with
 * yesterday until the same time.
 */
export function usageEnd(from: number, to: number, now: number, sameAs?: number): number {
  return Math.min(to, now, sameAs != null ? from + (now - sameAs) : Infinity);
}

/** What the screen time is compared with: "yesterday by this time", "the day before", "last week by this time"... */
export function compareWith(period: 'day' | 'week', running: boolean): string {
  if (period === 'day') return running ? 'yesterday by this time' : 'the day before';
  return running ? 'last week by this time' : 'the week before';
}

/** Android keeps detailed app use for about a week; a range ending before that comes back empty. */
export function usageTooOld(to: number, now: Date): boolean {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return to < today - 7 * 86_400_000;
}

/** Hours for the screen-time chart boxes, kept short: "45m", "5h 18m", "28h". */
export function chartHours(h: number): string {
  return h >= 10 ? `${Math.round(h)}h` : formatDuration(h * 3_600_000).replace(/ min$/, 'm');
}

export function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return '< 1 min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

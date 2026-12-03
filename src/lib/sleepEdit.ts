/** Adding, fixing and removing nights by hand (on the Sleep page). Nights are filed under the morning you woke up. */

const DAY = 86_400_000;

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** "YYYY-MM-DD" for a local date. */
export function morningKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function morningDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Your usual night before this morning: bedtime from settings (the evening before, or after midnight
 * on the same date for a late bedtime like 01:00) to your usual wake-up time.
 */
export function usualNight(morningKey: string, sleepTime: string, wakeTime: string): { start: number; end: number } {
  const morning = morningDate(morningKey);
  const wake = toMin(wakeTime);
  const bed = toMin(sleepTime);
  const end = new Date(morning.getFullYear(), morning.getMonth(), morning.getDate(), Math.floor(wake / 60), wake % 60).getTime();
  const bedDayOffset = bed < wake ? 0 : -1;
  const start = new Date(morning.getFullYear(), morning.getMonth(), morning.getDate() + bedDayOffset, Math.floor(bed / 60), bed % 60).getTime();
  return { start, end };
}

export const MIN_NIGHT_MS = 30 * 60_000;
export const MAX_NIGHT_MS = 16 * 3_600_000;

/** Why a night can't be saved, or null if it's fine. */
export function nightProblem(start: number, end: number): string | null {
  if (end <= start) return 'Wake-up has to be after bedtime.';
  if (end - start < MIN_NIGHT_MS) return 'That’s less than half an hour. Check the times.';
  if (end - start > MAX_NIGHT_MS) return 'That’s more than 16 hours. Check the times.';
  return null;
}

/** Mornings in the last `days` days (today first) with no night recorded, so a missed night can be added. */
export function missingMornings(sleep: Record<string, unknown>, today: Date, days = 30): string[] {
  const out: string[] = [];
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  for (let i = 0; i < days; i++) {
    const key = morningKeyOf(new Date(base.getTime() - i * DAY + 12 * 3_600_000));
    if (!(key in sleep)) out.push(key);
  }
  return out;
}

/** Move a bedtime or wake-up by some minutes. */
export function nudge(ms: number, minutes: number): number {
  return ms + minutes * 60_000;
}

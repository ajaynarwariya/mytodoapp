import { AysaUsage } from '../../modules/aysa-usage';
import { addDays, atClock, clockToMinutes, dayKey, minutesToClock } from './schedule';
import { guessSleep } from './phone';
import { useAysa, type Settings } from '../store/useAysa';

/**
 * The night to look at for the morning of `now`:
 * from 3 h before your usual bedtime yesterday, to 5 h after your usual wake-up today.
 */
export function nightWindow(s: Settings, now: Date) {
  const sleepMin = clockToMinutes(s.sleepTime);
  const wakeMin = clockToMinutes(s.wakeTime);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  // Bedtime after midnight (e.g. 01:00) belongs to the same morning's night.
  const bedDay = sleepMin < wakeMin ? today : addDays(today, -1);
  const nightStart = atClock(bedDay, minutesToClock(sleepMin - 180));
  if (sleepMin < wakeMin && sleepMin - 180 < 0) nightStart.setDate(nightStart.getDate() - 1);
  const morningEnd = atClock(today, minutesToClock(Math.min(wakeMin + 300, 23 * 60)));
  return { nightStart, morningEnd, morningKey: dayKey(today) };
}

/**
 * Updates last night's sleep guess from phone use, unless the user already confirmed or edited it.
 * Safe to call often (app open, background task).
 */
export async function refreshSleepGuess(now = new Date()): Promise<void> {
  if (!AysaUsage.hasUsageAccess()) return;
  const { settings, sleep, setSleep } = useAysa.getState();
  const { nightStart, morningEnd, morningKey } = nightWindow(settings, now);
  const existing = sleep[morningKey];
  if (existing?.confirmed || existing?.source === 'manual') return;
  if (now.getTime() < nightStart.getTime()) return;

  const events = await AysaUsage.getScreenEvents(nightStart.getTime(), Math.min(morningEnd.getTime(), now.getTime()));
  const guess = guessSleep(events, nightStart.getTime(), morningEnd.getTime(), now.getTime());
  // Before the morning window is over, only accept a guess once the user is clearly up again.
  if (!guess) return;
  if (guess.end > now.getTime() - 10 * 60_000) return;
  setSleep(morningKey, { start: guess.start, end: guess.end, confirmed: false, source: 'guess' });
}

export function lastNight(now = new Date()) {
  const { morningKey } = nightWindow(useAysa.getState().settings, now);
  return { key: morningKey, entry: useAysa.getState().sleep[morningKey] };
}

export function sleepHistory(sleep: Record<string, { start: number; end: number }>, days = 7, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1));
    const key = dayKey(day);
    const e = sleep[key];
    return { key, day, ms: e ? e.end - e.start : 0 };
  });
}

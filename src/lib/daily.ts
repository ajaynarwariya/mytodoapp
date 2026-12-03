import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaUsage } from '../../modules/aysa-usage';
import { BADGES, biggestGap, earnedBadges, healthScore, tipFor, type DayData } from './insights';
import { formatINR, spentOn } from './money/money';
import { goalProgress, nextDue } from './money/plans';
import { formatDuration } from './phone';
import { bestStreak, currentStreak, focusMinutesOn } from './plan';
import { addDays, atClock, aysaDayKey, dayKey } from './schedule';
import { nextSundayAt, weeklySummaryText } from './weekly';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { useLife } from '../store/useLife';
import { useMoney } from '../store/useMoney';
import { usePlan } from '../store/usePlan';

function bounds(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  const from = new Date(y, m - 1, d).getTime();
  return { from, to: from + 86400000 };
}

/** Everything Aysa knows about one day. Screen time is read from Android when `withScreen` is true. */
export async function collectDay(key: string, withScreen = true): Promise<DayData> {
  const { settings, water, sleep } = useAysa.getState();
  const h = useHealth.getState();
  const p = usePlan.getState();
  const money = useMoney.getState();
  const { from, to } = bounds(key);
  const glasses = water.filter((t) => aysaDayKey(new Date(t), settings.wakeTime, settings.sleepTime) === key).length;
  const s = sleep[key];
  const medsTotal = h.medicines.filter((m) => m.active).reduce((n, m) => n + m.times.length, 0);
  const medsTaken = Object.keys(h.doses).filter((k) => k.split('|')[1] === key).length;
  let screenMs: number | undefined;
  if (withScreen && AysaUsage.hasUsageAccess()) {
    const apps = await AysaUsage.getAppUsage(from, Math.min(to, Date.now()));
    screenMs = apps.reduce((n, a) => n + a.totalMs, 0);
  }
  return {
    day: key,
    glasses,
    waterGoal: settings.waterGoal,
    sleepMs: s ? s.end - s.start : undefined,
    steps: h.steps.daily[key],
    stepGoal: h.stepGoal,
    screenMs,
    mood: p.moods[key]?.mood,
    medsTaken: medsTotal ? Math.min(medsTaken, medsTotal) : undefined,
    medsTotal: medsTotal || undefined,
    spent: money.txs.length ? spentOn(money.txs, from, to) : undefined,
    tasksDone: p.tasks.filter((t) => t.done && (t.doneAt ?? 0) >= from && (t.doneAt ?? 0) < to).length,
    focusMin: focusMinutesOn(p.sessions, from, to),
    habitsDone: p.habits.filter((x) => x.done.includes(key)).length,
    habitsTotal: p.habits.length,
  };
}

export async function collectDays(endKey: string, count: number, withScreen = true): Promise<DayData[]> {
  const end = new Date(`${endKey}T12:00:00`);
  const keys = Array.from({ length: count }, (_, i) => dayKey(addDays(end, i - (count - 1))));
  return Promise.all(keys.map((k) => collectDay(k, withScreen)));
}

// ---------- Reports ----------

const REPORT_TAG = 'aysa-report';
export const REPORT_CHANNEL = 'reports';

export async function setupReportChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REPORT_CHANNEL, {
    name: 'Morning plan and night report',
    description: 'Your plan for the day and a summary in the evening',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Text for the morning plan of `key`. */
export function morningPlanText(key: string): string {
  const p = usePlan.getState();
  const h = useHealth.getState();
  const money = useMoney.getState();
  const tasks = p.tasks.filter((t) => !t.done && (!t.due || t.due <= key));
  const high = tasks.find((t) => t.priority === 'high');
  const doses = h.medicines.filter((m) => m.active).reduce((n, m) => n + m.times.length, 0);
  const day = new Date(`${key}T12:00:00`);
  const bills = money.bills.filter((b) => b.active && Math.abs(nextDue(b, day).getTime() - day.getTime()) < 1.5 * 86400000);
  const appts = h.appointments.filter((a) => dayKey(new Date(a.date)) === key);
  const bits = [
    tasks.length ? `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}${high ? ` (first: ${high.title})` : ''}` : 'no tasks yet',
    doses ? `${doses} medicine ${doses === 1 ? 'dose' : 'doses'}` : '',
    appts.length ? `doctor: ${appts[0].title}` : '',
    bills.length ? `bill due: ${bills.map((b) => `${b.name} ${formatINR(b.amount)}`).join(', ')}` : '',
    `water goal ${useAysa.getState().settings.waterGoal} glasses`,
  ].filter(Boolean);
  return `Today: ${bits.join(' · ')}.`;
}

/** Text for the night report from today's data. */
export function nightReportText(d: DayData): string {
  const s = healthScore(d);
  const bits = [
    s.score != null ? `Score ${s.score}` : '',
    `${d.glasses ?? 0}/${d.waterGoal} glasses`,
    d.steps != null ? `${d.steps.toLocaleString('en-IN')} steps` : '',
    d.screenMs != null ? `${formatDuration(d.screenMs)} on phone` : '',
    d.spent != null ? `spent ${formatINR(d.spent)}` : '',
    d.tasksDone ? `${d.tasksDone} ${d.tasksDone === 1 ? 'task' : 'tasks'} done` : '',
  ].filter(Boolean);
  return `${bits.join(' · ')}. ${tipFor(biggestGap(s.parts))}`;
}

/** Schedules the next morning plan (15 min after waking) and tonight's report (45 min before bed). */
export async function rescheduleReports(now = new Date()) {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.content.data?.tag === REPORT_TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  const { settings } = useAysa.getState();
  const life = useLife.getState();

  if (life.morningPlan) {
    let at = atClock(now, settings.wakeTime);
    at.setMinutes(at.getMinutes() + 15);
    if (at <= now) at = addDays(at, 1);
    const key = dayKey(at);
    await Notifications.scheduleNotificationAsync({
      content: { title: `Aysa · Good morning${settings.name ? `, ${settings.name}` : ''} ☀️`, body: morningPlanText(key), data: { tag: REPORT_TAG, kind: 'morning' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REPORT_CHANNEL },
    });
  }

  if (life.nightReport) {
    const key = aysaDayKey(now, settings.wakeTime, settings.sleepTime);
    let at = atClock(new Date(`${key}T12:00:00`), settings.sleepTime);
    if (at.getHours() < 12) at = addDays(at, 1); // bedtime after midnight
    at = new Date(at.getTime() - 45 * 60_000);
    if (at > now) {
      const d = await collectDay(key);
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Aysa · Your day', body: nightReportText(d), data: { tag: REPORT_TAG, kind: 'night' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REPORT_CHANNEL },
      });
    }
  }

  // Sunday 7 PM: the week (Monday to Sunday) in one notification. Re-written on every check, so the numbers stay fresh.
  if (life.weeklyReport) {
    const at = nextSundayAt(now, 19);
    const days = await collectDays(dayKey(at), 7);
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Aysa · Your week 📊', body: weeklySummaryText(days), data: { tag: REPORT_TAG, kind: 'week' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: REPORT_CHANNEL },
    });
  }
}

/** Checks for newly earned badges (last 30 days) and celebrates them. */
export async function checkBadges(now = new Date()) {
  const { settings } = useAysa.getState();
  const key = aysaDayKey(now, settings.wakeTime, settings.sleepTime);
  // Screen time only for the last 14 days to keep this light.
  const older = await collectDays(dayKey(addDays(new Date(`${key}T12:00:00`), -14)), 16, false);
  const recent = await collectDays(key, 14, true);
  const p = usePlan.getState();
  const money = useMoney.getState();
  const life = useLife.getState();
  let journalStreak = 0;
  for (let d = new Date(`${key}T12:00:00`); life.journal[dayKey(d)]; d = addDays(d, -1)) journalStreak++;
  const ids = earnedBadges({
    days: [...older, ...recent],
    focusSessions: p.sessions.length,
    bestHabitStreak: Math.max(0, ...p.habits.map((h) => Math.max(bestStreak(h.done), currentStreak(h.done, key)))),
    goalsReached: money.goals.filter((g) => goalProgress(g, now).done).length,
    journalStreak,
  });
  const fresh = ids.filter((id) => !life.badges[id]);
  if (!fresh.length) return;
  life.addBadges(fresh);
  if (Platform.OS === 'web') return;
  for (const id of fresh) {
    const b = BADGES.find((x) => x.id === id);
    if (!b) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: `Aysa · New badge: ${b.title} 🏅`, body: b.detail, data: { tag: 'aysa-badge' } },
      trigger: { channelId: REPORT_CHANNEL },
    });
  }
}

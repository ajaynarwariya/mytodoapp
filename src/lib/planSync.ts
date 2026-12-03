import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaUsage } from '../../modules/aysa-usage';
import { AysaAlarm, alarmAvailable } from '../../modules/aysa-usage/alarm';
import { keptWindow, taskReminderTime, type ChallengeId } from './plan';
import { addDays, atClock, dayKey } from './schedule';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { usePlan } from '../store/usePlan';

const FOCUS_TAG = 'aysa-focus';
export const FOCUS_CHANNEL = 'focus';

const TASK_TAG = 'aysa-task';
export const TASK_CHANNEL = 'tasks';

export async function setupFocusChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(TASK_CHANNEL, {
    name: 'Task reminders',
    description: 'Reminds you about a task at the time you set',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync(FOCUS_CHANNEL, {
    name: 'Focus timer',
    description: 'Tells you when a focus session or break ends',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Starts a focus session or a break, with a notification when it ends. */
export async function startTimer(mode: 'focus' | 'break', minutes: number) {
  const endsAt = Date.now() + minutes * 60_000;
  usePlan.getState().setFocus({ mode, endsAt, minutes });
  if (Platform.OS === 'web') return;
  await cancelTimerNotification();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: mode === 'focus' ? 'Aysa · Focus session done 🎯' : 'Aysa · Break over',
      body: mode === 'focus' ? `${minutes} minutes of focus. Take a short break: stand, stretch, drink water.` : 'Ready for the next focus session?',
      data: { tag: FOCUS_TAG },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(endsAt), channelId: FOCUS_CHANNEL },
  });
}

async function cancelTimerNotification() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.content.data?.tag === FOCUS_TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

/** Stops the timer. A focus session counts for the minutes actually done (at least 5). */
export async function stopTimer() {
  const { focus, setFocus, addSession } = usePlan.getState();
  if (focus?.mode === 'focus') {
    const done = Math.round((focus.minutes * 60_000 - Math.max(0, focus.endsAt - Date.now())) / 60_000);
    if (done >= 5) addSession({ start: focus.endsAt - focus.minutes * 60_000, minutes: done });
  }
  setFocus(null);
  if (Platform.OS !== 'web') await cancelTimerNotification();
}

/** Called when a running timer reaches its end. */
export function finishTimerIfDone(now = Date.now()) {
  const { focus, setFocus, addSession } = usePlan.getState();
  if (!focus || focus.endsAt > now) return;
  if (focus.mode === 'focus') addSession({ start: focus.endsAt - focus.minutes * 60_000, minutes: focus.minutes });
  setFocus(null);
}

/**
 * Checks the phone-down challenges for windows that have finished, using screen-on data.
 * Results are stored per day; already-decided windows are not checked again.
 */
export async function evaluateChallenges(now = new Date()) {
  const { challenges, challengeLog, logChallenges } = usePlan.getState();
  if (!challenges.length || !AysaUsage.hasUsageAccess()) return;
  const { settings, sleep } = useAysa.getState();
  const meals = useHealth.getState().meals.times;

  for (const offset of [-1, 0]) {
    const day = addDays(now, offset);
    const key = dayKey(day);
    const done = challengeLog[key] ?? {};
    const from = new Date(day);
    from.setHours(0, 0, 0, 0);
    const events = await AysaUsage.getScreenEvents(from.getTime() - 6 * 60 * 60_000, Math.min(now.getTime(), from.getTime() + 30 * 60 * 60_000));
    const results: Partial<Record<ChallengeId, boolean>> = {};

    if (challenges.includes('morning') && done.morning === undefined) {
      const wake = sleep[key]?.end ?? atClock(day, settings.wakeTime).getTime();
      if (now.getTime() >= wake + 30 * 60_000) results.morning = keptWindow(events, wake, wake + 30 * 60_000);
    }
    if (challenges.includes('meals') && done.meals === undefined) {
      const lunch = atClock(day, meals.lunch).getTime();
      const dinner = atClock(day, meals.dinner).getTime();
      if (now.getTime() >= dinner + 30 * 60_000) {
        results.meals = keptWindow(events, lunch, lunch + 30 * 60_000) && keptWindow(events, dinner, dinner + 30 * 60_000);
      }
    }
    if (challenges.includes('bedtime') && done.bedtime === undefined) {
      // The night that starts on this day: fell asleep time is stored on the next morning.
      const next = sleep[dayKey(addDays(day, 1))];
      const planned = atClock(day, settings.sleepTime).getTime();
      const asleep = next?.start ?? (planned < atClock(day, settings.wakeTime).getTime() ? planned + 86400000 : planned);
      if (now.getTime() >= asleep && next) results.bedtime = keptWindow(events, asleep - 60 * 60_000, asleep);
    }
    if (Object.keys(results).length) logChallenges(key, results);
  }
}

/**
 * Re-creates every task reminder from the saved tasks: a notification, or an alarm that rings like a call.
 * Only open tasks with a time still ahead (within the next 30 days) are scheduled.
 */
export async function rescheduleTasks(now = new Date()) {
  if (Platform.OS === 'web') return;
  AysaAlarm.cancelKind('task:');
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.content.data?.tag === TASK_TAG).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  const today = dayKey(now);
  const until = now.getTime() + 30 * 86400_000;
  const tasks = usePlan.getState().tasks;
  const repeat = useAysa.getState().settings.repeatReminders && alarmAvailable;

  // A repeating task reminder stops once the task is done, deleted, or its reminder moved or switched off.
  for (const chain of AysaAlarm.activeNags().filter((c) => c.startsWith('task:'))) {
    const t = tasks.find((x) => x.id === chain.slice(5));
    const at = t ? taskReminderTime(t, today) : null;
    if (!repeat || !t || t.done || t.remindHow === 'alarm' || !at || at.getTime() > now.getTime()) AysaAlarm.stopNag(chain);
  }

  for (const t of tasks) {
    const at = taskReminderTime(t, today);
    if (!at || at.getTime() <= now.getTime() || at.getTime() > until) continue;
    const body = t.notes ? t.notes.slice(0, 120) : t.priority === 'high' ? 'High priority' : 'Time for this task';
    if (t.remindHow === 'alarm' && alarmAvailable) {
      AysaAlarm.schedule(`task:${t.id}:${at.getTime()}`, at, 'task', t.title, body, JSON.stringify({ taskId: t.id }));
    } else if (repeat) {
      // Keeps coming back every 30 seconds until the task is ticked done (or snoozed from the notification).
      AysaAlarm.scheduleNag(`task:${t.id}:${at.getTime()}`, at, 'task', `Aysa · ${t.title}`, body, `task:${t.id}`);
    } else {
      await Notifications.scheduleNotificationAsync({
        content: { title: `Aysa · ${t.title}`, body, data: { tag: TASK_TAG, taskId: t.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: TASK_CHANNEL },
      });
    }
  }
}

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaAlarm, alarmAvailable } from '../../modules/aysa-usage/alarm';
import { AysaSteps } from '../../modules/aysa-usage/steps';
import { daysLeft, doseKey, sittingTooLong, updateSteps } from './health';
import { addDays, aysaDayKey, dayKey, formatClock, isAwake } from './schedule';
import { inQuietHours } from './insights';
import { useAysa } from '../store/useAysa';
import { useLife } from '../store/useLife';
import { useHealth, type MealName } from '../store/useHealth';

export const MED_CHANNEL = 'medicine';
export const MEAL_CHANNEL = 'meals';
export const ACTIVITY_CHANNEL = 'activity';
export const MED_CATEGORY = 'medicine';

const TAGS = ['aysa-med', 'aysa-med-follow', 'aysa-meal', 'aysa-appt'];

const MEAL_TEXT: Record<MealName, { title: string; body: string }> = {
  breakfast: { title: 'Breakfast time', body: 'Start the day with a proper breakfast. Fruit, eggs or poha beat skipping it.' },
  lunch: { title: 'Lunch time', body: 'Take a real break for lunch, away from the screen.' },
  dinner: { title: 'Dinner time', body: 'A lighter dinner, 2–3 hours before bed, helps you sleep better.' },
};

export async function setupHealthChannels() {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace
    const HIGH = Notifications.AndroidImportance.HIGH;
    // eslint-disable-next-line import/namespace
    const DEFAULT = Notifications.AndroidImportance.DEFAULT;
    await Notifications.setNotificationChannelAsync(MED_CHANNEL, { name: 'Medicine', description: 'Dose reminders and refills', importance: HIGH });
    await Notifications.setNotificationChannelAsync(MEAL_CHANNEL, { name: 'Meals', description: 'Breakfast, lunch, dinner and your own meal reminders', importance: DEFAULT });
    await Notifications.setNotificationChannelAsync(ACTIVITY_CHANNEL, { name: 'Activity', description: 'Stand-up nudges and doctor visits', importance: DEFAULT });
  }
  // No buttons on reminders for now: the dose is marked inside the app. Removes the old "Taken" button.
  await Notifications.deleteNotificationCategoryAsync(MED_CATEGORY).catch(() => false);
}

/** Re-creates every medicine, meal and appointment reminder from the saved data. */
export async function rescheduleHealth(now = new Date()) {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => TAGS.includes(String(n.content.data?.tag))).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  AysaAlarm.cancelKind('med:');
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  const h = useHealth.getState();
  const settings = useAysa.getState().settings;
  const medAlarm = settings.medAlarm && alarmAvailable;
  const medRepeat = !medAlarm && settings.repeatReminders && alarmAvailable;

  // Repeating dose reminders stop once the dose is marked taken (or the medicine is gone or paused).
  for (const chain of AysaAlarm.activeNags().filter((c) => c.startsWith('med:'))) {
    // "med:<id>:<day>:<HH:MM>" (the time has its own colon)
    const [, medId, day, ...clock] = chain.split(':');
    const time = clock.join(':');
    const med = h.medicines.find((x) => x.id === medId);
    if (!medRepeat || !med?.active || h.doses[doseKey(medId, day, time)]) AysaAlarm.stopNag(chain);
  }

  for (const m of h.medicines.filter((x) => x.active)) {
    const food = m.food === 'before' ? ' before food' : m.food === 'after' ? ' after food' : '';
    for (const time of m.times) {
      const [hh, mm] = time.split(':').map(Number);
      if (medAlarm) {
        // Ring at the dose time today and tomorrow, unless already taken. Re-planned every few minutes.
        for (const offset of [0, 1]) {
          const day = addDays(now, offset);
          const at = new Date(day);
          at.setHours(hh, mm, 0, 0);
          const dk = dayKey(day);
          if (at <= now || h.doses[doseKey(m.id, dk, time)]) continue;
          AysaAlarm.schedule(`med:${m.id}:${dk}:${time}`, at, 'med', `${m.name}`, `Time for ${m.dose}${food}.`, JSON.stringify({ medId: m.id, day: dk, time }));
        }
        continue;
      }
      if (medRepeat) {
        // A reminder at the dose time, today and tomorrow, that keeps coming back until the dose is marked taken.
        for (const offset of [0, 1]) {
          const day = addDays(now, offset);
          const at = new Date(day);
          at.setHours(hh, mm, 0, 0);
          const dk = dayKey(day);
          if (at <= now || h.doses[doseKey(m.id, dk, time)]) continue;
          AysaAlarm.scheduleNag(`med:${m.id}:${dk}:${time}`, at, 'med', `Aysa · ${m.name}`, `Time for ${m.dose}${food}. Mark it taken in Aysa.`, `med:${m.id}:${dk}:${time}`);
        }
        continue;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Aysa · ${m.name}`,
          body: `Time for ${m.dose}${food}.`,
          data: { tag: 'aysa-med', medId: m.id, time },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hh, minute: mm, channelId: MED_CHANNEL },
      });
      // Follow-up 30 minutes later, today and tomorrow, unless already taken.
      for (const offset of [0, 1]) {
        const day = addDays(now, offset);
        const at = new Date(day);
        at.setHours(hh, mm + 30, 0, 0);
        if (at <= now || h.doses[doseKey(m.id, dayKey(day), time)]) continue;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Aysa · Did you take ${m.name}?`,
            body: `It was due at ${formatClock(time)}. Tap Taken if you did.`,
            data: { tag: 'aysa-med-follow', medId: m.id, time, day: dayKey(day) },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: MED_CHANNEL },
        });
      }
    }
  }

  if (h.meals.enabled) {
    for (const meal of ['breakfast', 'lunch', 'dinner'] as MealName[]) {
      const [hh, mm] = h.meals.times[meal].split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: { title: `Aysa · ${MEAL_TEXT[meal].title}`, body: MEAL_TEXT[meal].body, data: { tag: 'aysa-meal', meal } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hh, minute: mm, channelId: MEAL_CHANNEL },
      });
    }
    // Your own meal times (snacks, evening tea...).
    for (const m of h.meals.custom ?? []) {
      const [hh, mm] = m.time.split(':').map(Number);
      await Notifications.scheduleNotificationAsync({
        content: { title: `Aysa · ${m.label}`, body: `Time for ${m.label.toLowerCase()}. Tick it off in Health when you’ve had it.`, data: { tag: 'aysa-meal', meal: m.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hh, minute: mm, channelId: MEAL_CHANNEL },
      });
    }
  }

  for (const a of h.appointments) {
    const date = new Date(a.date);
    const eveBefore = addDays(date, -1);
    eveBefore.setHours(19, 0, 0, 0);
    const twoHours = new Date(a.date - 2 * 60 * 60_000);
    const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    for (const [at, title] of [
      [eveBefore, `Tomorrow: ${a.title}`],
      [twoHours, `In 2 hours: ${a.title}`],
    ] as [Date, string][]) {
      if (at <= now) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: `Aysa · ${title}`, body: `At ${time}.${a.note ? ` ${a.note}` : ''}`, data: { tag: 'aysa-appt' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: ACTIVITY_CHANNEL },
      });
    }
  }
}

/** Warns once a day when a medicine will run out within 3 days. */
export async function checkRefills(now = new Date()) {
  if (Platform.OS === 'web') return;
  const h = useHealth.getState();
  const today = dayKey(now);
  for (const m of h.medicines.filter((x) => x.active)) {
    const d = daysLeft(m);
    if (d == null || d > 3 || h.refillAlerted[m.id] === today) continue;
    h.setRefillAlerted(m.id, today);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Aysa · ${m.name} is running out`,
        body: d <= 0 ? 'No doses left. Buy more today.' : `Only ${d} ${d === 1 ? 'day' : 'days'} left. Time to buy a refill.`,
        data: { tag: 'aysa-refill' },
      },
      trigger: { channelId: MED_CHANNEL },
    });
  }
}

/** Reads the step counter, updates today's steps and nudges you to stand up after an hour of sitting. */
export async function refreshSteps(now = new Date()) {
  if (!AysaSteps.available() || !(await AysaSteps.hasPermission())) return;
  const value = await AysaSteps.read();
  if (value == null) return;
  const { settings } = useAysa.getState();
  const h = useHealth.getState();
  const day = aysaDayKey(now, settings.wakeTime, settings.sleepTime);
  const steps = updateSteps(h.steps, value, now, day);
  h.setSteps(steps);

  const hour = now.getHours();
  const workingHours = hour >= 9 && hour < 21;
  if (
    h.standReminder &&
    workingHours &&
    !inQuietHours(now, useLife.getState().quietHours) &&
    isAwake(now, settings.wakeTime, settings.sleepTime) &&
    now.getTime() - h.lastStandAt > 60 * 60_000 &&
    sittingTooLong(steps.recent, now)
  ) {
    h.setLastStandAt(now.getTime());
    if (Platform.OS !== 'web') {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Aysa · Time to stand up 🚶', body: 'You have been sitting for an hour. Walk for 2–3 minutes, stretch, refill your water.', data: { tag: 'aysa-stand' } },
        trigger: { channelId: ACTIVITY_CHANNEL },
      });
    }
  }
}

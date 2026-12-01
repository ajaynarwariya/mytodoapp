import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { planWaterReminders } from './schedule';
import { glassesToday, lastGlass } from './water';
import type { Settings } from '../store/useAysa';

export const WATER_CHANNEL = 'water';
export const WATER_CATEGORY = 'water';
export const ACTION_DRANK = 'drank';

const WATER_TAG = 'aysa-water';

const nudges = [
  'Time for a glass of water 💧',
  'A quick sip keeps you sharp. Have a glass?',
  'Your body could use some water now.',
  'Water break! One glass, then back to it.',
];

/** Show reminders even when the app is open. Call once at startup. */
export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupChannelsAndCategories() {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(WATER_CHANNEL, {
      name: 'Water reminders',
      description: 'Reminds you to drink water during the day',
      // Exported via a re-exported .d.ts that eslint-plugin-import cannot follow; tsc verifies it.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#0F6B5C',
    });
  }
  await Notifications.setNotificationCategoryAsync(WATER_CATEGORY, [
    { identifier: ACTION_DRANK, buttonTitle: 'I drank a glass ✓', options: { opensAppToForeground: true } },
  ]);
}

export async function getPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

async function cancelWater() {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => n.content.data?.tag === WATER_TAG)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/**
 * Replaces all scheduled water reminders with a fresh plan.
 * Call after every logged glass, on settings change, and when the app opens.
 * Returns the time of the next reminder, or null.
 */
export async function rescheduleWater(settings: Settings, water: number[]): Promise<Date | null> {
  if (Platform.OS === 'web') return null;
  await cancelWater();
  if (!settings.waterReminders) return null;
  if ((await getPermission()) !== 'granted') return null;

  const now = new Date();
  const count = glassesToday(water, settings, now).length;
  const plan = planWaterReminders({
    now,
    wake: settings.wakeTime,
    sleep: settings.sleepTime,
    intervalMin: settings.waterIntervalMin,
    goal: settings.waterGoal,
    countToday: count,
    lastDrink: lastGlass(water),
    windows: 2,
  });

  let i = 0;
  for (const r of plan) {
    const body =
      r.kind === 'morning'
        ? `Good morning${settings.name ? `, ${settings.name}` : ''}! Start the day with a glass of water.`
        : `${nudges[i++ % nudges.length]} (${count} of ${settings.waterGoal} today)`;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.kind === 'morning' ? 'Aysa · Water' : 'Aysa · Drink water',
        body,
        categoryIdentifier: WATER_CATEGORY,
        data: { tag: WATER_TAG },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: WATER_CHANNEL,
      },
    });
  }
  return plan[0]?.at ?? null;
}

export async function sendTestReminder() {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Aysa · Drink water',
      body: 'This is how your water reminders will look 💧',
      categoryIdentifier: WATER_CATEGORY,
      data: { tag: 'aysa-test' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: WATER_CHANNEL,
    },
  });
}

import * as Notifications from 'expo-notifications';

import { AysaAlarm, alarmAvailable } from '../../modules/aysa-usage/alarm';
import { Platform } from 'react-native';

import { afterQuiet, inQuietHours } from './insights';
import { planWaterReminders, waterGapMin } from './schedule';
import { useLife } from '../store/useLife';
import { glassesToday, lastGlass } from './water';
import type { Settings } from '../store/useAysa';

export const WATER_CHANNEL = 'water';
export const WATER_CATEGORY = 'water';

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
  // No buttons on reminders for now: the glass is logged inside the app. Removes the old "I drank a glass" button.
  await Notifications.deleteNotificationCategoryAsync(WATER_CATEGORY).catch(() => false);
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
  AysaAlarm.cancelKind('water:');
  // A repeating reminder stops once a glass is logged after it started (or reminders are turned off).
  const since = AysaAlarm.nagSince('water');
  if (!settings.waterReminders || !settings.waterRepeat || settings.waterAlarm || (since > 0 && (lastGlass(water)?.getTime() ?? 0) >= since)) {
    AysaAlarm.stopNag('water');
  }
  if (!settings.waterReminders) return null;
  const asAlarm = settings.waterAlarm && alarmAvailable;
  const repeat = !asAlarm && settings.waterRepeat !== false && alarmAvailable;
  if ((await getPermission()) !== 'granted') return null;

  const now = new Date();
  const count = glassesToday(water, settings, now).length;
  const plan = planWaterReminders({
    now,
    wake: settings.wakeTime,
    sleep: settings.sleepTime,
    intervalMin: waterGapMin(settings),
    goal: settings.waterGoal,
    countToday: count,
    lastDrink: lastGlass(water),
    windows: 2,
  });

  // Quiet hours: a reminder that falls inside one moves to its end (duplicates dropped).
  const quiet = useLife.getState().quietHours;
  const seen = new Set<number>();
  const adjusted = plan
    .map((r) => (inQuietHours(r.at, quiet) ? { ...r, at: afterQuiet(r.at, quiet) } : r))
    .filter((r) => {
      const k = Math.round(r.at.getTime() / 60_000);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  let i = 0;
  for (const r of adjusted) {
    const body =
      r.kind === 'morning'
        ? `Good morning${settings.name ? `, ${settings.name}` : ''}! Start the day with a glass of water.`
        : `${nudges[i++ % nudges.length]} (${count} of ${settings.waterGoal} today)`;
    if (asAlarm) {
      AysaAlarm.schedule(`water:${r.at.getTime()}`, r.at, 'water', r.kind === 'morning' ? 'Good morning! Water first' : 'Time for water', body);
      continue;
    }
    if (repeat) {
      AysaAlarm.scheduleNag(`water:${r.at.getTime()}`, r.at, 'water', r.kind === 'morning' ? 'Aysa · Water' : 'Aysa · Drink water', body);
      continue;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.kind === 'morning' ? 'Aysa · Water' : 'Aysa · Drink water',
        body,
        data: { tag: WATER_TAG },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: WATER_CHANNEL,
      },
    });
  }
  return adjusted[0]?.at ?? null;
}

export async function sendTestReminder() {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Aysa · Drink water',
      body: 'This is how your water reminders will look 💧',
      data: { tag: 'aysa-test' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: WATER_CHANNEL,
    },
  });
}

// ---------- Sleep and eye rest ----------

export const SLEEP_CHANNEL = 'sleep';
export const EYES_CHANNEL = 'eyes';
const BEDTIME_TAG = 'aysa-bedtime';

export async function setupPhase2Channels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(SLEEP_CHANNEL, {
    name: 'Bedtime',
    description: 'Reminds you 30 minutes before bedtime',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync(EYES_CHANNEL, {
    name: 'Eye rest',
    description: 'A nudge to rest your eyes after long phone use',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** One daily reminder, 30 minutes before bedtime. */
export async function rescheduleBedtime(settings: Settings): Promise<void> {
  if (Platform.OS === 'web') return;
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => n.content.data?.tag === BEDTIME_TAG)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!settings.bedtimeReminder) return;
  if ((await getPermission()) !== 'granted') return;
  const [h, m] = settings.sleepTime.split(':').map(Number);
  const total = (((h * 60 + m - 30) % 1440) + 1440) % 1440;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Aysa · Bedtime in 30 minutes',
      body: 'Time to wind down. Put the phone away, dim the lights, and get ready for sleep. 🌙',
      data: { tag: BEDTIME_TAG },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: Math.floor(total / 60),
      minute: total % 60,
      channelId: SLEEP_CHANNEL,
    },
  });
}

export async function showEyeRest(minutes: number) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Aysa · Rest your eyes 👀',
      body: `You've been on your phone for ${minutes} minutes. Look at something far away for 20 seconds.`,
      data: { tag: 'aysa-eyes' },
    },
    trigger: { channelId: EYES_CHANNEL },
  });
}

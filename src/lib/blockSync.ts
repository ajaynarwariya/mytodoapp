import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { AysaUsage } from '../../modules/aysa-usage';
import { AysaBlocker } from '../../modules/aysa-usage/blocker';
import { NEVER_BLOCK, gentleOverLimit } from './blocking';
import { inQuietHours } from './insights';
import { dayKey } from './schedule';
import { dayRange } from './usePhone';
import { useAysa } from '../store/useAysa';
import { useBlock } from '../store/useBlock';
import { useLife } from '../store/useLife';
import { usePlan } from '../store/usePlan';

export const LIMITS_CHANNEL = 'limits';

export async function setupLimitsChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(LIMITS_CHANNEL, {
    name: 'App limits',
    description: 'Nudges when a Gentle app passes its daily limit',
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Sends the current rules to the Android blocker. Safe to call often. */
export function writeBlockRules() {
  useBlock.getState().settle();
  const b = useBlock.getState();
  const { settings } = useAysa.getState();
  const focus = usePlan.getState().focus;
  AysaBlocker.setRules(
    JSON.stringify({
      enabled: b.rules.enabled,
      apps: b.rules.apps,
      bedtimeBlock: b.rules.bedtimeBlock,
      focusBlock: b.rules.focusBlock,
      sleep: settings.sleepTime,
      wake: settings.wakeTime,
      focusUntil: focus?.mode === 'focus' ? focus.endsAt : 0,
      never: NEVER_BLOCK,
      unlockWait: 60,
      unlockMinutes: 5,
      unlocksPerDay: 3,
      contactName: b.contactName,
      contactPhone: b.contactPhone,
    }),
  );
}

/** Friendly nudge, once a day, for Gentle apps over their limit. */
export async function nudgeGentleApps(now = new Date()) {
  const b = useBlock.getState();
  if (!b.rules.enabled || !AysaUsage.hasUsageAccess()) return;
  if (inQuietHours(now, useLife.getState().quietHours)) return;
  const { from, to } = dayRange(0, now);
  const apps = await AysaUsage.getAppUsage(from, to);
  const used: Record<string, number> = {};
  for (const a of apps) used[a.packageName] = a.totalMs / 60_000;
  const day = dayKey(now);
  const over = gentleOverLimit(b.rules, used, b.nudged[day] ?? []);
  if (!over.length) return;
  b.markNudged(day, over);
  if (Platform.OS === 'web') return;
  for (const pkg of over) {
    const label = apps.find((a) => a.packageName === pkg)?.label ?? 'This app';
    const limit = b.rules.apps[pkg].limit;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Aysa · ${label}: ${limit} minutes reached`,
        body: 'That’s your limit for today. Take a break: stand up, drink water, or step outside for a bit.',
        data: { tag: 'aysa-limit' },
      },
      trigger: { channelId: LIMITS_CHANNEL },
    });
  }
}

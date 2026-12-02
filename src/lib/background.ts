import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { AysaUsage } from '../../modules/aysa-usage';
import { applyAlarmEvents } from './alarms';
import { nudgeGentleApps, writeBlockRules } from './blockSync';
import { checkBadges, collectDay, rescheduleReports } from './daily';
import { checkRefills, refreshSteps } from './healthSync';
import { inQuietHours } from './insights';
import { evaluateChallenges, finishTimerIfDone } from './planSync';
import { collectWidgetGlasses, updateWidget } from './widget';
import { importBankSms, rescheduleMoneyReminders } from './money/sync';
import { rescheduleBedtime, rescheduleWater, showEyeRest } from './notifications';
import { continuousUseMinutes } from './phone';
import { aysaDayKey, isAwake } from './schedule';
import { refreshSleepGuess } from './sleep';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { useMoney } from '../store/useMoney';
import { useBlock } from '../store/useBlock';
import { useLife } from '../store/useLife';
import { usePlan } from '../store/usePlan';

export const AYSA_TASK = 'aysa-background';

/** Remind to rest the eyes after long continuous use, at most once per session. */
export async function checkEyeRest(now = Date.now()): Promise<void> {
  const { settings, lastEyeRestAt, setLastEyeRestAt } = useAysa.getState();
  if (!settings.eyeRest || !AysaUsage.hasUsageAccess()) return;
  if (!isAwake(new Date(now), settings.wakeTime, settings.sleepTime)) return;
  if (inQuietHours(new Date(now), useLife.getState().quietHours)) return;
  const events = await AysaUsage.getScreenEvents(now - 6 * 60 * 60_000, now);
  const mins = continuousUseMinutes(events, now);
  if (mins < settings.eyeRestMin) return;
  // Not again until another full stretch of use has passed.
  if (now - lastEyeRestAt < settings.eyeRestMin * 60_000) return;
  await showEyeRest(mins);
  setLastEyeRestAt(now);
}

/** Everything Aysa does in the background. Also called when the app opens. */
export async function runAysaChecks(): Promise<void> {
  if (!useAysa.getState().onboarded) return;
  applyAlarmEvents();
  collectWidgetGlasses();
  writeBlockRules();
  const st = useAysa.getState();
  await Promise.allSettled([
    rescheduleWater(st.settings, st.water),
    rescheduleBedtime(st.settings),
    refreshSleepGuess(),
    checkEyeRest(),
    importBankSms().then(() => rescheduleMoneyReminders()),
    refreshSteps(),
    checkRefills(),
    evaluateChallenges(),
    Promise.resolve(finishTimerIfDone()),
    rescheduleReports(),
    checkBadges(),
    nudgeGentleApps(),
  ]);
  const s = useAysa.getState().settings;
  updateWidget(await collectDay(aysaDayKey(new Date(), s.wakeTime, s.sleepTime)).catch(() => undefined));
}

// Must be defined at the top level so Android can run it when the app is closed.
if (Platform.OS === 'android') {
  TaskManager.defineTask(AYSA_TASK, async () => {
    try {
      // The app may have been closed: load saved data first.
      if (!useAysa.persist.hasHydrated()) await useAysa.persist.rehydrate();
      if (!useMoney.persist.hasHydrated()) await useMoney.persist.rehydrate();
      if (!useHealth.persist.hasHydrated()) await useHealth.persist.rehydrate();
      if (!usePlan.persist.hasHydrated()) await usePlan.persist.rehydrate();
      if (!useLife.persist.hasHydrated()) await useLife.persist.rehydrate();
      if (!useBlock.persist.hasHydrated()) await useBlock.persist.rehydrate();
      await runAysaChecks();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundTask(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  if (await TaskManager.isTaskRegisteredAsync(AYSA_TASK)) return;
  await BackgroundTask.registerTaskAsync(AYSA_TASK, { minimumInterval: 15 });
}

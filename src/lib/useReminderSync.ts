import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { applyAlarmEvents } from './alarms';
import { create } from 'zustand';

import { rescheduleBedtime, rescheduleWater } from './notifications';
import { checkRefills, refreshSteps, rescheduleHealth } from './healthSync';
import { importBankSms, rescheduleMoneyReminders } from './money/sync';
import { evaluateChallenges, rescheduleTasks } from './planSync';
import { checkBadges, rescheduleReports } from './daily';
import { collectWidgetGlasses, updateWidget } from './widget';
import { nudgeGentleApps, writeBlockRules } from './blockSync';
import { refreshSleepGuess } from './sleep';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { useMoney } from '../store/useMoney';
import { useBlock } from '../store/useBlock';
import { useLife } from '../store/useLife';
import { usePlan } from '../store/usePlan';

/** Not persisted: when the next water reminder will fire. */
export const useNextReminder = create<{ next: Date | null; set: (d: Date | null) => void }>((set) => ({
  next: null,
  set: (next) => set({ next }),
}));

/** True once saved data (health and money) has been loaded from the phone. */
export function useHydrated() {
  return useSyncExternalStore(
    (onChange) => {
      const a = useAysa.persist.onFinishHydration(onChange);
      const b = useMoney.persist.onFinishHydration(onChange);
      const c = useHealth.persist.onFinishHydration(onChange);
      const d = usePlan.persist.onFinishHydration(onChange);
      const e = useLife.persist.onFinishHydration(onChange);
      const f = useBlock.persist.onFinishHydration(onChange);
      return () => {
        a();
        b();
        c();
        d();
        e();
        f();
      };
    },
    () =>
      useAysa.persist.hasHydrated() &&
      useMoney.persist.hasHydrated() &&
      useHealth.persist.hasHydrated() &&
      usePlan.persist.hasHydrated() &&
      useLife.persist.hasHydrated() &&
      useBlock.persist.hasHydrated(),
    () => false,
  );
}

/**
 * Keeps scheduled water reminders in step with the data:
 * after each glass, each settings change, and whenever the app comes back to the front.
 * Also keeps the bedtime reminder current and updates last night's sleep guess.
 */
export function useReminderSync(enabled: boolean) {
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const waterSnoozeUntil = useAysa((s) => s.waterSnoozeUntil);
  const setNext = useNextReminder((s) => s.set);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      applyAlarmEvents(); // buttons tapped on ringing alarms while the app was closed
      collectWidgetGlasses();
      updateWidget();
      const { settings: s, water: w } = useAysa.getState();
      rescheduleWater(s, w)
        .then(setNext)
        .catch(() => setNext(null));
      rescheduleBedtime(s).catch(() => {});
      refreshSleepGuess().catch(() => {});
      importBankSms()
        .then(() => rescheduleMoneyReminders())
        .catch(() => {});
      refreshSteps().catch(() => {});
      checkRefills().catch(() => {});
      evaluateChallenges().catch(() => {});
      rescheduleReports().catch(() => {});
      nudgeGentleApps().catch(() => {});
      checkBadges().catch(() => {});
    }, 400);
  };

  useEffect(() => {
    if (enabled) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, settings, water, waterSnoozeUntil]);

  // The Android blocker follows rule changes, focus sessions and bed/wake times.
  const blockRules = useBlock((s) => s.rules);
  const contact = useBlock((s) => s.contactPhone);
  const focus = usePlan((s) => s.focus);
  useEffect(() => {
    if (enabled) writeBlockRules();
  }, [enabled, blockRules, contact, focus, settings.sleepTime, settings.wakeTime]);

  // Medicine, meal and appointment reminders follow their data.
  const medicines = useHealth((s) => s.medicines);
  const doses = useHealth((s) => s.doses);
  const meals = useHealth((s) => s.meals);
  const appointments = useHealth((s) => s.appointments);
  useEffect(() => {
    if (!enabled) return;
    const id = setTimeout(() => rescheduleHealth().catch(() => {}), 500);
    return () => clearTimeout(id);
  }, [enabled, medicines, doses, meals, appointments, settings.medAlarm, settings.repeatReminders]);

  // Task reminders follow the task list.
  const tasks = usePlan((s) => s.tasks);
  useEffect(() => {
    if (!enabled) return;
    const id = setTimeout(() => rescheduleTasks().catch(() => {}), 500);
    return () => clearTimeout(id);
  }, [enabled, tasks, settings.repeatReminders]);

  // Morning plan, night report and weekly summary follow their switches.
  const morningPlan = useLife((s) => s.morningPlan);
  const nightReport = useLife((s) => s.nightReport);
  const weeklyReport = useLife((s) => s.weeklyReport);
  useEffect(() => {
    if (!enabled) return;
    const id = setTimeout(() => rescheduleReports().catch(() => {}), 500);
    return () => clearTimeout(id);
  }, [enabled, morningPlan, nightReport, weeklyReport]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}

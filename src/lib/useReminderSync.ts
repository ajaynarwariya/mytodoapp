import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { rescheduleBedtime, rescheduleWater } from './notifications';
import { refreshSleepGuess } from './sleep';
import { useAysa } from '../store/useAysa';

/** Not persisted: when the next water reminder will fire. */
export const useNextReminder = create<{ next: Date | null; set: (d: Date | null) => void }>((set) => ({
  next: null,
  set: (next) => set({ next }),
}));

/** True once saved data has been loaded from the phone. */
export function useHydrated() {
  return useSyncExternalStore(
    (onChange) => useAysa.persist.onFinishHydration(onChange),
    () => useAysa.persist.hasHydrated(),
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
  const setNext = useNextReminder((s) => s.set);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const run = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { settings: s, water: w } = useAysa.getState();
      rescheduleWater(s, w)
        .then(setNext)
        .catch(() => setNext(null));
      rescheduleBedtime(s).catch(() => {});
      refreshSleepGuess().catch(() => {});
    }, 400);
  };

  useEffect(() => {
    if (enabled) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, settings, water]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}

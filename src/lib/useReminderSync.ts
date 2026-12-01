import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { rescheduleWater } from './notifications';
import { useAysa } from '../store/useAysa';

/** Not persisted: when the next water reminder will fire. */
export const useNextReminder = create<{ next: Date | null; set: (d: Date | null) => void }>((set) => ({
  next: null,
  set: (next) => set({ next }),
}));

/** True once saved data has been loaded from the phone. */
export function useHydrated() {
  const [h, setH] = useState(useAysa.persist.hasHydrated());
  useEffect(() => {
    const unsub = useAysa.persist.onFinishHydration(() => setH(true));
    setH(useAysa.persist.hasHydrated());
    return unsub;
  }, []);
  return h;
}

/**
 * Keeps scheduled water reminders in step with the data:
 * after each glass, each settings change, and whenever the app comes back to the front.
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

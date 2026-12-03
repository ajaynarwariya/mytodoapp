import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ClockTime } from '../lib/schedule';
import { DEFAULT_HEALTH_TABS } from '../lib/healthTabs';

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Settings {
  name: string;
  wakeTime: ClockTime;
  sleepTime: ClockTime;
  waterGoal: number; // glasses per day
  glassMl: number;
  waterReminders: boolean;
  /** Water reminders ring like an alarm (full screen, until answered) instead of a notification. */
  waterAlarm: boolean;
  /** Water, medicine and task notifications come back every 30 seconds until done or snoozed. */
  repeatReminders: boolean;
  /** Sections on the Health screen, in order (see lib/healthTabs). */
  healthTabs: string[];
  /** Medicine reminders ring like an alarm. */
  medAlarm: boolean;
  waterIntervalMin: number;
  theme: ThemeChoice;
  bedtimeReminder: boolean;
  eyeRest: boolean;
  eyeRestMin: number;
  appLock: boolean;
}

export interface SleepEntry {
  start: number; // fell asleep (ms)
  end: number; // woke up (ms)
  confirmed: boolean;
  source: 'guess' | 'manual';
}

export interface AysaState {
  settings: Settings;
  /** Water log: timestamps (ms) of every glass, newest last. */
  water: number[];
  onboarded: boolean;
  /** Sleep per morning, keyed by the day you woke up ("2026-12-02"). */
  sleep: Record<string, SleepEntry>;
  /** User ticked "I turned on Autostart" (it cannot be detected). */
  autostartDone: boolean;
  /** Last eye-rest reminder, to avoid repeats. */
  lastEyeRestAt: number;
  /** Water reminders are snoozed until this time (ms), from the app or the notification. 0 = not snoozed. */
  waterSnoozeUntil: number;

  updateSettings: (patch: Partial<Settings>) => void;
  addGlass: (at?: number) => void;
  removeGlass: (at: number) => void;
  setOnboarded: () => void;
  setSleep: (day: string, entry: SleepEntry) => void;
  deleteSleep: (day: string) => void;
  setAutostartDone: (v: boolean) => void;
  setLastEyeRestAt: (t: number) => void;
  setWaterSnooze: (until: number) => void;
}

export const defaultSettings: Settings = {
  name: '',
  wakeTime: '07:00',
  sleepTime: '23:00',
  waterGoal: 8,
  glassMl: 250,
  waterReminders: true,
  waterAlarm: false,
  repeatReminders: true,
  healthTabs: [...DEFAULT_HEALTH_TABS],
  medAlarm: false,
  waterIntervalMin: 0, // 0 = Auto: spread the goal over the waking day
  theme: 'system',
  bedtimeReminder: true,
  eyeRest: true,
  eyeRestMin: 20,
  appLock: false,
};

/** Keep about a year of water history. */
const MAX_WATER_ENTRIES = 5000;

export const useAysa = create<AysaState>()(
  persist(
    (set) => ({
      settings: defaultSettings,
      water: [],
      onboarded: false,
      sleep: {},
      autostartDone: false,
      lastEyeRestAt: 0,
      waterSnoozeUntil: 0,

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      // A glass logged ends any water snooze.
      addGlass: (at = Date.now()) =>
        set((s) => ({ water: [...s.water, at].sort((a, b) => a - b).slice(-MAX_WATER_ENTRIES), waterSnoozeUntil: 0 })),
      removeGlass: (at) =>
        set((s) => {
          const i = s.water.lastIndexOf(at);
          if (i < 0) return s;
          const water = s.water.slice();
          water.splice(i, 1);
          return { water };
        }),
      setOnboarded: () => set({ onboarded: true }),
      deleteSleep: (day) =>
        set((s) => {
          const sleep = { ...s.sleep };
          delete sleep[day];
          return { sleep };
        }),
      setSleep: (day, entry) =>
        set((s) => {
          // Keep about a year of nights.
          const keys = Object.keys(s.sleep).sort();
          const sleep = { ...s.sleep, [day]: entry };
          if (keys.length > 400) delete sleep[keys[0]];
          return { sleep };
        }),
      setAutostartDone: (autostartDone) => set({ autostartDone }),
      setLastEyeRestAt: (lastEyeRestAt) => set({ lastEyeRestAt }),
      setWaterSnooze: (waterSnoozeUntil) => set({ waterSnoozeUntil }),
    }),
    {
      name: 'aysa-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        settings: s.settings,
        water: s.water,
        onboarded: s.onboarded,
        sleep: s.sleep,
        autostartDone: s.autostartDone,
        lastEyeRestAt: s.lastEyeRestAt,
        waterSnoozeUntil: s.waterSnoozeUntil,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AysaState>;
        return { ...current, ...p, settings: { ...defaultSettings, ...p.settings } };
      },
    },
  ),
);

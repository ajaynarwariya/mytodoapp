import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ClockTime } from '../lib/schedule';

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface Settings {
  name: string;
  wakeTime: ClockTime;
  sleepTime: ClockTime;
  waterGoal: number; // glasses per day
  glassMl: number;
  waterReminders: boolean;
  waterIntervalMin: number;
  theme: ThemeChoice;
}

export interface AysaState {
  settings: Settings;
  /** Water log: timestamps (ms) of every glass, newest last. */
  water: number[];
  onboarded: boolean;

  updateSettings: (patch: Partial<Settings>) => void;
  addGlass: (at?: number) => void;
  removeGlass: (at: number) => void;
  setOnboarded: () => void;
}

export const defaultSettings: Settings = {
  name: '',
  wakeTime: '07:00',
  sleepTime: '23:00',
  waterGoal: 8,
  glassMl: 250,
  waterReminders: true,
  waterIntervalMin: 90,
  theme: 'system',
};

/** Keep about a year of water history. */
const MAX_WATER_ENTRIES = 5000;

export const useAysa = create<AysaState>()(
  persist(
    (set) => ({
      settings: defaultSettings,
      water: [],
      onboarded: false,

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      addGlass: (at = Date.now()) =>
        set((s) => ({ water: [...s.water, at].sort((a, b) => a - b).slice(-MAX_WATER_ENTRIES) })),
      removeGlass: (at) =>
        set((s) => {
          const i = s.water.lastIndexOf(at);
          if (i < 0) return s;
          const water = s.water.slice();
          water.splice(i, 1);
          return { water };
        }),
      setOnboarded: () => set({ onboarded: true }),
    }),
    {
      name: 'aysa-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ settings: s.settings, water: s.water, onboarded: s.onboarded }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AysaState>;
        return { ...current, ...p, settings: { ...defaultSettings, ...p.settings } };
      },
    },
  ),
);

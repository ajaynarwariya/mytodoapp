import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { QuietWindow, WeeklyGoal } from '../lib/insights';

export interface LifeState {
  journal: Record<string, string>;
  weeklyGoals: WeeklyGoal[];
  /** badge id → when it was earned */
  badges: Record<string, number>;
  quietHours: QuietWindow[];
  nightMode: boolean;
  morningPlan: boolean;
  nightReport: boolean;
  /** Sunday evening summary of the week. */
  weeklyReport: boolean;

  setJournal: (day: string, text: string) => void;
  setWeeklyGoals: (g: WeeklyGoal[]) => void;
  addBadges: (ids: string[]) => void;
  setQuietHours: (q: QuietWindow[]) => void;
  setNightMode: (v: boolean) => void;
  setReports: (morning: boolean, night: boolean) => void;
  setWeeklyReport: (v: boolean) => void;
}

export const useLife = create<LifeState>()(
  persist(
    (set) => ({
      journal: {},
      weeklyGoals: [
        { kind: 'sleep7', days: 5 },
        { kind: 'water', days: 5 },
      ],
      badges: {},
      quietHours: [],
      nightMode: true,
      morningPlan: true,
      nightReport: true,
      weeklyReport: true,

      setJournal: (day, text) =>
        set((s) => {
          const journal = { ...s.journal };
          if (text.trim()) journal[day] = text.slice(0, 500);
          else delete journal[day];
          return { journal };
        }),
      setWeeklyGoals: (weeklyGoals) => set({ weeklyGoals }),
      addBadges: (ids) =>
        set((s) => {
          const badges = { ...s.badges };
          for (const id of ids) if (!badges[id]) badges[id] = Date.now();
          return { badges };
        }),
      setQuietHours: (quietHours) => set({ quietHours }),
      setNightMode: (nightMode) => set({ nightMode }),
      setReports: (morningPlan, nightReport) => set({ morningPlan, nightReport }),
      setWeeklyReport: (weeklyReport) => set({ weeklyReport }),
    }),
    {
      name: 'aysa-life-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        journal: s.journal,
        weeklyGoals: s.weeklyGoals,
        badges: s.badges,
        quietHours: s.quietHours,
        nightMode: s.nightMode,
        morningPlan: s.morningPlan,
        nightReport: s.nightReport,
        weeklyReport: s.weeklyReport,
      }),
      merge: (persisted, current) => ({ ...current, ...((persisted ?? {}) as Partial<LifeState>) }),
    },
  ),
);

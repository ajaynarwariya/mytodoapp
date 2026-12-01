import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ChallengeId, FocusSession, Habit, Task } from '../lib/plan';

export interface MoodEntry {
  mood: 1 | 2 | 3 | 4 | 5;
  note: string;
  at: number;
}

export interface FocusTimer {
  mode: 'focus' | 'break';
  endsAt: number;
  minutes: number;
}

export interface PlanState {
  tasks: Task[];
  habits: Habit[];
  /** Challenges the user signed up for. */
  challenges: ChallengeId[];
  /** dayKey → challenge → kept */
  challengeLog: Record<string, Partial<Record<ChallengeId, boolean>>>;
  focus: FocusTimer | null;
  focusMinutes: number;
  breakMinutes: number;
  sessions: FocusSession[];
  moods: Record<string, MoodEntry>;

  saveTask: (t: Task) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  saveHabit: (h: Habit) => void;
  toggleHabit: (id: string, day: string) => void;
  deleteHabit: (id: string) => void;
  setChallenges: (c: ChallengeId[]) => void;
  logChallenges: (day: string, results: Partial<Record<ChallengeId, boolean>>) => void;
  setFocus: (f: FocusTimer | null) => void;
  setFocusLengths: (focus: number, brk: number) => void;
  addSession: (s: FocusSession) => void;
  setMood: (day: string, m: MoodEntry) => void;
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

export const usePlan = create<PlanState>()(
  persist(
    (set) => ({
      tasks: [],
      habits: [],
      challenges: [],
      challengeLog: {},
      focus: null,
      focusMinutes: 25,
      breakMinutes: 5,
      sessions: [],
      moods: {},

      saveTask: (t) => set((s) => ({ tasks: upsert(s.tasks, t) })),
      toggleTask: (id) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done, doneAt: t.done ? null : Date.now() } : t)),
        })),
      // Finished tasks older than 60 days are dropped to keep the list light.
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id && !(t.done && (t.doneAt ?? 0) < Date.now() - 60 * 86400000)) })),
      saveHabit: (h) => set((s) => ({ habits: upsert(s.habits, h) })),
      toggleHabit: (id, day) =>
        set((s) => ({
          habits: s.habits.map((h) =>
            h.id !== id ? h : { ...h, done: h.done.includes(day) ? h.done.filter((d) => d !== day) : [...h.done, day].slice(-800) },
          ),
        })),
      deleteHabit: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
      setChallenges: (challenges) => set({ challenges }),
      logChallenges: (day, results) =>
        set((s) => {
          const challengeLog = { ...s.challengeLog, [day]: { ...(s.challengeLog[day] ?? {}), ...results } };
          const keys = Object.keys(challengeLog).sort();
          if (keys.length > 400) delete challengeLog[keys[0]];
          return { challengeLog };
        }),
      setFocus: (focus) => set({ focus }),
      setFocusLengths: (focusMinutes, breakMinutes) => set({ focusMinutes, breakMinutes }),
      addSession: (x) => set((s) => ({ sessions: [...s.sessions, x].slice(-2000) })),
      setMood: (day, m) =>
        set((s) => {
          const moods = { ...s.moods, [day]: m };
          const keys = Object.keys(moods).sort();
          if (keys.length > 400) delete moods[keys[0]];
          return { moods };
        }),
    }),
    {
      name: 'aysa-plan-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        tasks: s.tasks,
        habits: s.habits,
        challenges: s.challenges,
        challengeLog: s.challengeLog,
        focus: s.focus,
        focusMinutes: s.focusMinutes,
        breakMinutes: s.breakMinutes,
        sessions: s.sessions,
        moods: s.moods,
      }),
      merge: (persisted, current) => ({ ...current, ...((persisted ?? {}) as Partial<PlanState>) }),
    },
  ),
);

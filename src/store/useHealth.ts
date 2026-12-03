import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { DoseLog, Medicine, StepState, WeightEntry } from '../lib/health';
import { addFood, removeFood, type CustomMeal, type FoodEntry, type FoodLog } from '../lib/meals';

export interface Appointment {
  id: string;
  title: string; // "Dr. Sharma – dentist"
  date: number;
  note: string;
}

export type MealName = 'breakfast' | 'lunch' | 'dinner';
export type { CustomMeal, FoodEntry };

export interface HealthState {
  medicines: Medicine[];
  doses: DoseLog;
  appointments: Appointment[];
  /** The usual three meal times, plus your own (snacks, evening tea...). */
  meals: { enabled: boolean; times: Record<MealName, string>; custom: CustomMeal[] };
  /** dayKey → meal (a built-in name or your own meal's id) → eaten at */
  mealLog: Record<string, Record<string, number>>;
  /** What you ate, by day. */
  foodLog: FoodLog;
  steps: StepState;
  stepGoal: number;
  standReminder: boolean;
  lastStandAt: number;
  weights: WeightEntry[];
  heightCm: number;
  refillAlerted: Record<string, string>; // medId → dayKey alerted

  saveMedicine: (m: Medicine) => void;
  deleteMedicine: (id: string) => void;
  takeDose: (medId: string, day: string, time: string, taken: boolean) => void;
  saveAppointment: (a: Appointment) => void;
  deleteAppointment: (id: string) => void;
  setMeals: (m: Partial<HealthState['meals']>) => void;
  markMeal: (day: string, meal: string, eaten: boolean) => void;
  setCustomMeals: (custom: CustomMeal[]) => void;
  /** Log what you ate; also ticks that meal as eaten. */
  logFood: (day: string, entry: FoodEntry) => void;
  deleteFood: (day: string, id: string) => void;
  setSteps: (s: StepState) => void;
  setStepGoal: (n: number) => void;
  setStandReminder: (v: boolean) => void;
  setLastStandAt: (t: number) => void;
  addWeight: (w: WeightEntry) => void;
  deleteWeight: (date: number) => void;
  setHeight: (cm: number) => void;
  setRefillAlerted: (medId: string, day: string) => void;
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

export const useHealth = create<HealthState>()(
  persist(
    (set) => ({
      medicines: [],
      doses: {},
      appointments: [],
      meals: { enabled: true, times: { breakfast: '08:30', lunch: '13:30', dinner: '20:30' }, custom: [] },
      mealLog: {},
      foodLog: {},
      steps: { daily: {}, lastSensor: null, recent: [] },
      stepGoal: 8000,
      standReminder: true,
      lastStandAt: 0,
      weights: [],
      heightCm: 0,
      refillAlerted: {},

      saveMedicine: (m) => set((s) => ({ medicines: upsert(s.medicines, m) })),
      deleteMedicine: (id) => set((s) => ({ medicines: s.medicines.filter((m) => m.id !== id) })),
      takeDose: (medId, day, time, taken) =>
        set((s) => {
          const key = `${medId}|${day}|${time}`;
          const already = !!s.doses[key];
          if (already === taken) return s;
          const doses = { ...s.doses };
          if (taken) doses[key] = Date.now();
          else delete doses[key];
          // Count pills down (or back up when un-ticked).
          const medicines = s.medicines.map((m) =>
            m.id !== medId || m.left == null ? m : { ...m, left: Math.max(0, m.left + (taken ? -m.perDose : m.perDose)) },
          );
          // Keep about 120 days of dose history.
          const cutoff = Date.now() - 120 * 86400000;
          for (const [k, v] of Object.entries(doses)) if (v < cutoff) delete doses[k];
          return { doses, medicines };
        }),
      saveAppointment: (a) => set((s) => ({ appointments: upsert(s.appointments, a).sort((x, y) => x.date - y.date) })),
      deleteAppointment: (id) => set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) })),
      setMeals: (m) => set((s) => ({ meals: { ...s.meals, ...m, times: { ...s.meals.times, ...(m.times ?? {}) } } })),
      setCustomMeals: (custom) => set((s) => ({ meals: { ...s.meals, custom } })),
      logFood: (day, entry) =>
        set((s) => {
          const foodLog = addFood(s.foodLog, day, entry);
          if (foodLog === s.foodLog) return s;
          if (!entry.meal || s.mealLog[day]?.[entry.meal]) return { foodLog };
          return { foodLog, mealLog: { ...s.mealLog, [day]: { ...(s.mealLog[day] ?? {}), [entry.meal]: entry.at } } };
        }),
      deleteFood: (day, id) => set((s) => ({ foodLog: removeFood(s.foodLog, day, id) })),
      markMeal: (day, meal, eaten) =>
        set((s) => {
          const d = { ...(s.mealLog[day] ?? {}) };
          if (eaten) d[meal] = Date.now();
          else delete d[meal];
          const mealLog = { ...s.mealLog, [day]: d };
          const keys = Object.keys(mealLog).sort();
          if (keys.length > 120) delete mealLog[keys[0]];
          return { mealLog };
        }),
      setSteps: (steps) => set({ steps }),
      setStepGoal: (stepGoal) => set({ stepGoal }),
      setStandReminder: (standReminder) => set({ standReminder }),
      setLastStandAt: (lastStandAt) => set({ lastStandAt }),
      addWeight: (w) => set((s) => ({ weights: [...s.weights.filter((x) => x.date !== w.date), w].sort((a, b) => a.date - b.date).slice(-500) })),
      deleteWeight: (date) => set((s) => ({ weights: s.weights.filter((w) => w.date !== date) })),
      setHeight: (heightCm) => set({ heightCm }),
      setRefillAlerted: (medId, day) => set((s) => ({ refillAlerted: { ...s.refillAlerted, [medId]: day } })),
    }),
    {
      name: 'aysa-health-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        medicines: s.medicines,
        doses: s.doses,
        appointments: s.appointments,
        meals: s.meals,
        mealLog: s.mealLog,
        foodLog: s.foodLog,
        steps: s.steps,
        stepGoal: s.stepGoal,
        standReminder: s.standReminder,
        lastStandAt: s.lastStandAt,
        weights: s.weights,
        heightCm: s.heightCm,
        refillAlerted: s.refillAlerted,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<HealthState>;
        // Saved data from before custom meals has no `custom` list: keep the default (none).
        return { ...current, ...p, meals: { ...current.meals, ...(p.meals ?? {}), custom: p.meals?.custom ?? [] } };
      },
    },
  ),
);

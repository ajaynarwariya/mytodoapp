/** Meals: the usual three, your own extra meal times (snacks, evening tea...), and a log of what you ate. */

export type BuiltInMeal = 'breakfast' | 'lunch' | 'dinner';

export interface CustomMeal {
  id: string;
  label: string;
  /** "HH:MM" */
  time: string;
}

export interface MealSlot {
  /** 'breakfast' | 'lunch' | 'dinner' or a custom meal's id. */
  key: string;
  label: string;
  time: string;
  custom: boolean;
}

export interface FoodEntry {
  id: string;
  /** When you ate (or logged) it. */
  at: number;
  /** The meal it belongs to (a MealSlot key), or null for "Other". */
  meal: string | null;
  text: string;
}

/** dayKey → what you ate that day, oldest first. */
export type FoodLog = Record<string, FoodEntry[]>;

export const BUILT_IN: { key: BuiltInMeal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
];

export const MAX_CUSTOM_MEALS = 5;
export const MAX_MEAL_NAME = 24;
export const MAX_FOOD_TEXT = 120;
/** Days of food history kept on the phone. */
export const FOOD_DAYS_KEPT = 120;

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** Every meal, built-in and your own, in time order. */
export function allMeals(times: Record<BuiltInMeal, string>, custom: CustomMeal[] = []): MealSlot[] {
  return [
    ...BUILT_IN.map((b) => ({ key: b.key, label: b.label, time: times[b.key], custom: false })),
    ...custom.map((c) => ({ key: c.id, label: c.label, time: c.time, custom: true })),
  ].sort((a, b) => toMin(a.time) - toMin(b.time));
}

/** The meal closest to this time of day (within 2 hours), so a new entry is filed under the right meal. */
export function mealFor(now: Date, slots: MealSlot[]): string | null {
  const mins = now.getHours() * 60 + now.getMinutes();
  let best: MealSlot | null = null;
  let bestGap = Infinity;
  for (const s of slots) {
    const raw = Math.abs(toMin(s.time) - mins);
    const gap = Math.min(raw, 1440 - raw);
    if (gap < bestGap) {
      best = s;
      bestGap = gap;
    }
  }
  return best && bestGap <= 120 ? best.key : null;
}

/** Tidy typed text: trim, single spaces, not too long. */
export function cleanText(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

/** Add your own meal time. Refuses an empty or repeated name, a bad time, or more than MAX_CUSTOM_MEALS. */
export function addCustomMeal(
  custom: CustomMeal[],
  label: string,
  time: string,
  id: string,
): { ok: true; list: CustomMeal[] } | { ok: false; error: string } {
  const name = cleanText(label, MAX_MEAL_NAME);
  if (!name) return { ok: false, error: 'Give the meal a name, like Evening tea.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, error: 'Pick a time for the meal.' };
  if (custom.length >= MAX_CUSTOM_MEALS) return { ok: false, error: `You can add up to ${MAX_CUSTOM_MEALS} meals of your own.` };
  const taken = [...BUILT_IN.map((b) => b.label), ...custom.map((c) => c.label)].some((l) => l.toLowerCase() === name.toLowerCase());
  if (taken) return { ok: false, error: `You already have ${name}.` };
  return { ok: true, list: [...custom, { id, label: name, time }] };
}

/** Add what you ate on `day`. Empty text is ignored; history older than FOOD_DAYS_KEPT days is dropped. */
export function addFood(log: FoodLog, day: string, entry: FoodEntry): FoodLog {
  const text = cleanText(entry.text, MAX_FOOD_TEXT);
  if (!text) return log;
  const list = [...(log[day] ?? []), { ...entry, text }].sort((a, b) => a.at - b.at);
  const next: FoodLog = { ...log, [day]: list };
  const days = Object.keys(next).sort();
  while (days.length > FOOD_DAYS_KEPT) delete next[days.shift()!];
  return next;
}

export function removeFood(log: FoodLog, day: string, id: string): FoodLog {
  const list = (log[day] ?? []).filter((e) => e.id !== id);
  const next = { ...log };
  if (list.length) next[day] = list;
  else delete next[day];
  return next;
}

/** Days before `today` with something logged, newest first. */
export function earlierDays(log: FoodLog, today: string): string[] {
  return Object.keys(log)
    .filter((d) => d < today && log[d].length)
    .sort()
    .reverse();
}

/** "Breakfast", your own meal's name, or "Other" (also for a meal you have since removed). */
export function mealLabel(key: string | null, slots: MealSlot[]): string {
  return slots.find((s) => s.key === key)?.label ?? 'Other';
}

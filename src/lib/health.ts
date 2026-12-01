// Medicine, steps, sitting and weight logic. Pure, unit tested.

export interface Medicine {
  id: string;
  name: string;
  dose: string; // "1 tablet", "5 ml"
  times: string[]; // "08:00"
  food: 'before' | 'after' | 'any';
  /** Pills/doses left in the strip/bottle; null = not tracking. */
  left: number | null;
  perDose: number;
  active: boolean;
}

/** Taken doses: key `${medId}|${dayKey}|${time}` → timestamp. */
export type DoseLog = Record<string, number>;

export function doseKey(medId: string, day: string, time: string) {
  return `${medId}|${day}|${time}`;
}

export interface DoseItem {
  med: Medicine;
  time: string;
  taken: boolean;
  missed: boolean; // more than 2 hours late
}

function mins(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

/** Today's doses in time order, with taken/missed state. */
export function dosesToday(meds: Medicine[], log: DoseLog, day: string, now: Date): DoseItem[] {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: DoseItem[] = [];
  for (const med of meds.filter((m) => m.active)) {
    for (const time of med.times) {
      const taken = !!log[doseKey(med.id, day, time)];
      out.push({ med, time, taken, missed: !taken && nowMin - mins(time) > 120 });
    }
  }
  return out.sort((a, b) => mins(a.time) - mins(b.time));
}

/** Whole days of medicine left at the current schedule; null when not tracked. */
export function daysLeft(med: Medicine): number | null {
  if (med.left == null || !med.times.length) return null;
  return Math.floor(med.left / (med.perDose * med.times.length));
}

// ---------- Steps ----------

export interface StepState {
  /** Steps per day. */
  daily: Record<string, number>;
  /** Last raw value of Android's step counter (counts since the phone booted). */
  lastSensor: number | null;
  /** Recent samples for the sitting check: [time, steps today at that time]. */
  recent: [number, number][];
}

/**
 * Adds the steps walked since the last reading to today.
 * The sensor resets to 0 when the phone restarts, so a drop means "reset".
 */
export function updateSteps(state: StepState, sensor: number, now: Date, day: string): StepState {
  let delta = 0;
  if (state.lastSensor != null) delta = sensor >= state.lastSensor ? sensor - state.lastSensor : sensor;
  // Ignore impossible jumps (e.g. a stale reading after many hours offline counts once, capped).
  delta = Math.min(delta, 30000);
  const today = (state.daily[day] ?? 0) + delta;
  const recent = [...state.recent.filter(([t]) => now.getTime() - t < 3 * 60 * 60_000), [now.getTime(), today] as [number, number]];
  const daily = { ...state.daily, [day]: today };
  // Keep about a year.
  const keys = Object.keys(daily).sort();
  if (keys.length > 400) delete daily[keys[0]];
  return { daily, lastSensor: sensor, recent };
}

/**
 * True if you have barely moved in the last hour (under 100 steps).
 * Needs readings that cover the whole hour, otherwise it says nothing.
 */
export function sittingTooLong(recent: [number, number][], now: Date, minutes = 60): boolean {
  const from = now.getTime() - minutes * 60_000;
  const before = [...recent].filter(([t]) => t <= from).pop();
  const last = recent[recent.length - 1];
  if (!before || !last || last[0] < now.getTime() - 20 * 60_000) return false;
  const moved = last[1] >= before[1] ? last[1] - before[1] : last[1]; // new day: count from 0
  return moved < 100;
}

// ---------- Weight ----------

export interface WeightEntry {
  date: number;
  kg: number;
}

export function weightTrend(entries: WeightEntry[], now: Date) {
  const sorted = [...entries].sort((a, b) => a.date - b.date);
  const last = sorted[sorted.length - 1];
  if (!last) return null;
  const monthAgo = now.getTime() - 30 * 86400000;
  const ref = [...sorted].filter((e) => e.date <= monthAgo).pop() ?? sorted[0];
  return { latest: last.kg, change30: Math.round((last.kg - ref.kg) * 10) / 10, first: sorted[0].kg };
}

export function bmi(kg: number, heightCm: number): number | null {
  if (!heightCm) return null;
  const m = heightCm / 100;
  return Math.round((kg / (m * m)) * 10) / 10;
}

export function bmiLabel(v: number): string {
  if (v < 18.5) return 'Underweight';
  if (v < 23) return 'Healthy'; // Asian cut-offs
  if (v < 27.5) return 'Overweight';
  return 'Obese';
}

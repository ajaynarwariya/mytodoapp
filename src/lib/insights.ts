// Daily health score, weekly goals, badges and quiet hours. Pure logic, unit tested.

/** What Aysa knows about one day. Missing values are left out of the score. */
export interface DayData {
  day: string;
  glasses?: number;
  waterGoal?: number;
  sleepMs?: number;
  steps?: number;
  stepGoal?: number;
  screenMs?: number;
  mood?: number; // 1–5
  medsTaken?: number;
  medsTotal?: number;
  spent?: number;
  tasksDone?: number;
  focusMin?: number;
  habitsDone?: number;
  habitsTotal?: number;
}

export interface ScorePart {
  key: 'sleep' | 'water' | 'steps' | 'screen' | 'mood' | 'meds';
  label: string;
  points: number; // 0..weight
  weight: number;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** 0–100 from sleep, water, steps, screen time, mood and medicine. Missing parts are left out and the rest scaled up. */
export function healthScore(d: DayData): { score: number | null; parts: ScorePart[] } {
  const parts: ScorePart[] = [];
  if (d.sleepMs != null) {
    const h = d.sleepMs / 3_600_000;
    // Full marks for 7–9 h; falls to 0 at 4 h or 12 h.
    const v = h < 7 ? clamp01((h - 4) / 3) : h <= 9 ? 1 : clamp01((12 - h) / 3);
    parts.push({ key: 'sleep', label: 'Sleep', points: 25 * v, weight: 25 });
  }
  if (d.glasses != null && d.waterGoal) parts.push({ key: 'water', label: 'Water', points: 20 * clamp01(d.glasses / d.waterGoal), weight: 20 });
  if (d.steps != null && d.stepGoal) parts.push({ key: 'steps', label: 'Steps', points: 20 * clamp01(d.steps / d.stepGoal), weight: 20 });
  if (d.screenMs != null) {
    const h = d.screenMs / 3_600_000;
    parts.push({ key: 'screen', label: 'Screen time', points: 15 * clamp01((7 - h) / 4), weight: 15 }); // ≤3 h full, ≥7 h zero
  }
  if (d.mood != null) parts.push({ key: 'mood', label: 'Mood', points: 10 * clamp01((d.mood - 1) / 4), weight: 10 });
  if (d.medsTotal) parts.push({ key: 'meds', label: 'Medicine', points: 10 * clamp01((d.medsTaken ?? 0) / d.medsTotal), weight: 10 });
  const w = parts.reduce((n, p) => n + p.weight, 0);
  if (w < 30) return { score: null, parts }; // too little data to be meaningful
  return { score: Math.round((parts.reduce((n, p) => n + p.points, 0) / w) * 100), parts };
}

/** The one thing that would most improve tomorrow. */
export function biggestGap(parts: ScorePart[]): ScorePart | null {
  return [...parts].sort((a, b) => b.weight - b.points - (a.weight - a.points))[0] ?? null;
}

export function tipFor(part: ScorePart | null): string {
  switch (part?.key) {
    case 'sleep':
      return 'Tomorrow: aim for 7–8 hours. Phone away 30 minutes before bed.';
    case 'water':
      return 'Tomorrow: keep a bottle in sight and drink a glass with every meal.';
    case 'steps':
      return 'Tomorrow: a 15-minute walk after lunch or dinner adds about 2,000 steps.';
    case 'screen':
      return 'Tomorrow: try the phone-free meals challenge to cut screen time.';
    case 'mood':
      return 'Tomorrow: get some sunlight in the morning and talk to a friend.';
    case 'meds':
      return 'Tomorrow: keep your medicine next to your water bottle so you don’t miss it.';
    default:
      return 'Good day. Keep the same rhythm tomorrow.';
  }
}

// ---------- Weekly goals ----------

export type WeeklyGoalKind = 'sleep7' | 'water' | 'steps' | 'screen' | 'nospend' | 'focus';

export interface WeeklyGoal {
  kind: WeeklyGoalKind;
  days: number; // target number of days this week
  value?: number; // e.g. screen hours limit
}

export const WEEKLY_GOAL_LABEL: Record<WeeklyGoalKind, (g: WeeklyGoal) => string> = {
  sleep7: (g) => `Sleep 7+ hours on ${g.days} nights`,
  water: (g) => `Reach the water goal on ${g.days} days`,
  steps: (g) => `Reach the step goal on ${g.days} days`,
  screen: (g) => `Under ${g.value ?? 3} h screen time on ${g.days} days`,
  nospend: (g) => `${g.days} no-spend days`,
  focus: (g) => `Focus 60+ minutes on ${g.days} days`,
};

export function dayMeets(kind: WeeklyGoalKind, d: DayData, value?: number): boolean {
  switch (kind) {
    case 'sleep7':
      return (d.sleepMs ?? 0) >= 7 * 3_600_000;
    case 'water':
      return !!d.waterGoal && (d.glasses ?? 0) >= d.waterGoal;
    case 'steps':
      return !!d.stepGoal && (d.steps ?? 0) >= d.stepGoal;
    case 'screen':
      return d.screenMs != null && d.screenMs < (value ?? 3) * 3_600_000;
    case 'nospend':
      return d.spent != null && d.spent === 0;
    case 'focus':
      return (d.focusMin ?? 0) >= 60;
  }
}

export function weeklyProgress(goal: WeeklyGoal, week: DayData[]) {
  const met = week.filter((d) => dayMeets(goal.kind, d, goal.value)).length;
  return { met, target: goal.days, done: met >= goal.days };
}

/** Monday of the week containing `d`, as a Date at midnight. */
export function weekStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

// ---------- Badges ----------

export interface Badge {
  id: string;
  title: string;
  detail: string;
}

export const BADGES: Badge[] = [
  { id: 'water7', title: 'Hydrated week', detail: 'Water goal 7 days in a row' },
  { id: 'steps10k', title: '10K day', detail: '10,000 steps in one day' },
  { id: 'sleep7x5', title: 'Well rested', detail: '7+ hours of sleep on 5 nights in a row' },
  { id: 'screen3w', title: 'Phone tamer', detail: 'A full week averaging under 3 h screen time' },
  { id: 'focus10', title: 'Deep worker', detail: '10 focus sessions' },
  { id: 'habit30', title: 'Habit master', detail: 'A 30-day habit streak' },
  { id: 'meds7', title: 'Never missed', detail: 'Every medicine dose for 7 days' },
  { id: 'goal1', title: 'Saver', detail: 'Reached a savings goal' },
  { id: 'score90', title: 'Top day', detail: 'Health score of 90 or more' },
  { id: 'journal7', title: 'Reflective', detail: 'Wrote in the journal 7 days in a row' },
];

export interface BadgeInput {
  days: DayData[]; // oldest first, consecutive
  focusSessions: number;
  bestHabitStreak: number;
  goalsReached: number;
  journalStreak: number;
}

function runOf(days: DayData[], pred: (d: DayData) => boolean): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    run = pred(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** IDs of all badges the data qualifies for. */
export function earnedBadges(x: BadgeInput): string[] {
  const out: string[] = [];
  if (runOf(x.days, (d) => dayMeets('water', d)) >= 7) out.push('water7');
  if (x.days.some((d) => (d.steps ?? 0) >= 10000)) out.push('steps10k');
  if (runOf(x.days, (d) => dayMeets('sleep7', d)) >= 5) out.push('sleep7x5');
  for (let i = 0; i + 7 <= x.days.length; i++) {
    const w = x.days.slice(i, i + 7);
    if (w.every((d) => d.screenMs != null) && w.reduce((n, d) => n + d.screenMs!, 0) / 7 < 3 * 3_600_000) {
      out.push('screen3w');
      break;
    }
  }
  if (x.focusSessions >= 10) out.push('focus10');
  if (x.bestHabitStreak >= 30) out.push('habit30');
  if (runOf(x.days, (d) => !!d.medsTotal && d.medsTaken === d.medsTotal) >= 7) out.push('meds7');
  if (x.goalsReached > 0) out.push('goal1');
  if (
    x.days.some((d) => {
      const s = healthScore(d);
      return s.parts.length >= 4 && (s.score ?? 0) >= 90;
    })
  )
    out.push('score90');
  if (x.journalStreak >= 7) out.push('journal7');
  return out;
}

// ---------- Quiet hours ----------

export interface QuietWindow {
  from: string; // "13:00"
  to: string; // "14:00"
  label: string;
}

function m(t: string) {
  const [h, mm] = t.split(':').map(Number);
  return h * 60 + mm;
}

/** True if the moment falls inside any quiet window (windows may cross midnight). */
export function inQuietHours(d: Date, windows: QuietWindow[]): boolean {
  const now = d.getHours() * 60 + d.getMinutes();
  return windows.some((w) => {
    const a = m(w.from);
    const b = m(w.to);
    return a <= b ? now >= a && now < b : now >= a || now < b;
  });
}

/** Moves a reminder time that falls in quiet hours to the end of that window. */
export function afterQuiet(d: Date, windows: QuietWindow[]): Date {
  let x = new Date(d);
  for (let i = 0; i < 4 && inQuietHours(x, windows); i++) {
    const now = x.getHours() * 60 + x.getMinutes();
    const w = windows.find((q) => {
      const a = m(q.from);
      const b = m(q.to);
      return a <= b ? now >= a && now < b : now >= a || now < b;
    })!;
    const end = new Date(x);
    end.setHours(Math.floor(m(w.to) / 60), m(w.to) % 60, 0, 0);
    if (end <= x) end.setDate(end.getDate() + 1);
    x = end;
  }
  return x;
}

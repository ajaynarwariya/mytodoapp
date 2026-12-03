// Tasks, habits/streaks, phone-down challenges and focus. Pure logic, unit tested.
import { screenOnPeriods, type ScreenEvent } from './phone.ts';

export type Priority = 'high' | 'medium' | 'low';
export type Area = 'work' | 'personal';

export interface Task {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  area: Area;
  due: string | null; // dayKey
  done: boolean;
  doneAt: number | null;
  createdAt: number;
  /** Reminder time on the due day ("HH:MM"); none when missing. */
  remindAt?: string | null;
  /** How to remind: a notification, or ringing like a call. */
  remindHow?: 'notify' | 'alarm';
  /** Chosen icon and colour (keys); when missing they are picked from the title. */
  icon?: TaskIconKey | null;
  color?: TaskColor | null;
}

/** Line icons a task can have (drawn by components/TaskIcon). */
export const TASK_ICONS = [
  'note', 'briefcase', 'phone', 'mail', 'bulb', 'wallet', 'cart', 'dumbbell', 'leaf', 'plane', 'book', 'sparkles',
  'utensils', 'pill', 'stethoscope', 'car', 'cake', 'gift', 'party', 'users', 'paw', 'sprout', 'wrench', 'laptop',
  'calendar', 'home', 'heart', 'music', 'camera', 'star', 'target', 'flag',
] as const;
export type TaskIconKey = (typeof TASK_ICONS)[number];

/** Soft colours for icon tiles, Notion-style. */
export const TASK_COLORS = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const;
export type TaskColor = (typeof TASK_COLORS)[number];

// Words in a title -> icon and colour, checked in order (first match wins).
const GUESSES: [RegExp, TaskIconKey, TaskColor][] = [
  [/\b(call|phone|ring)\b/i, 'phone', 'green'],
  [/\b(mail|email|e-mail|reply)\b/i, 'mail', 'blue'],
  [/\b(electric|electricity|light bill|power)\b/i, 'bulb', 'yellow'],
  [/\b(pay|bill|rent|emi|bank|tax|invoice|loan|money|recharge)\b/i, 'wallet', 'green'],
  [/\b(buy|shop|shopping|grocery|groceries|order|market)\b/i, 'cart', 'orange'],
  [/\b(gym|workout|exercise|run|running|walk|jog|cycle|cycling)\b/i, 'dumbbell', 'red'],
  [/\b(yoga|meditate|meditation|breathe)\b/i, 'leaf', 'green'],
  [/\b(flight|flights|trip|travel|ticket|tickets|train|hotel|bus)\b/i, 'plane', 'blue'],
  [/\b(read|study|book|books|exam|learn|course|homework)\b/i, 'book', 'brown'],
  [/\b(clean|wash|laundry|tidy|dishes)\b/i, 'sparkles', 'blue'],
  [/\b(cook|dinner|lunch|breakfast|meal)\b/i, 'utensils', 'orange'],
  [/\b(medicine|tablet|pill|pharmacy)\b/i, 'pill', 'pink'],
  [/\b(doctor|dentist|hospital|clinic|checkup|test report)\b/i, 'stethoscope', 'red'],
  [/\b(car|bike|service|petrol|fuel|drive)\b/i, 'car', 'gray'],
  [/\b(birthday|bday)\b/i, 'cake', 'pink'],
  [/\b(gift|present)\b/i, 'gift', 'purple'],
  [/\b(party|celebrate|celebration|wedding|anniversary)\b/i, 'party', 'purple'],
  [/\b(mom|mum|dad|family|parents|kids|son|daughter|wife|husband)\b/i, 'users', 'pink'],
  [/\b(dog|cat|pet|vet)\b/i, 'paw', 'brown'],
  [/\b(plant|garden|water the)\b/i, 'sprout', 'green'],
  [/\b(fix|repair|plumber|electrician)\b/i, 'wrench', 'gray'],
  [/\b(code|deploy|laptop|computer|update|meeting|presentation|report|deck)\b/i, 'laptop', 'blue'],
  [/\b(appointment|schedule|plan)\b/i, 'calendar', 'purple'],
  [/\b(house|home|rent)\b/i, 'home', 'brown'],
];

/** An icon and colour that fit the words in a title, if any. */
export function guessIcon(title: string): { icon: TaskIconKey; color: TaskColor } | null {
  for (const [re, icon, color] of GUESSES) if (re.test(title)) return { icon, color };
  return null;
}

/** The icon shown for a task: the one chosen, else a guess from the title, else by area. */
export function taskIcon(t: Pick<Task, 'title' | 'area' | 'icon' | 'color'>): { icon: TaskIconKey; color: TaskColor } {
  const g = guessIcon(t.title) ?? (t.area === 'work' ? { icon: 'briefcase' as const, color: 'blue' as const } : { icon: 'note' as const, color: 'gray' as const });
  return { icon: t.icon ?? g.icon, color: t.color ?? g.color };
}

/** The icon for a habit, from its name. */
export function habitIcon(name: string): { icon: TaskIconKey; color: TaskColor } {
  return guessIcon(name) ?? { icon: 'star', color: 'yellow' };
}

/** When the task's reminder should go off, or null (no reminder, done, or no time). Undated tasks use today. */
export function taskReminderTime(t: Task, today: string): Date | null {
  if (t.done || !t.remindAt) return null;
  const [h, m] = t.remindAt.split(':').map(Number);
  const d = new Date(`${t.due ?? today}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d;
}

const PRI: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Today's list: open tasks due today or earlier (or with no date), plus tasks finished today.
 * Open first, by priority then due date; finished at the end.
 */
export function tasksForToday(tasks: Task[], today: string, todayStart: number): Task[] {
  return tasks
    .filter((t) => (!t.done && (!t.due || t.due <= today)) || (t.done && (t.doneAt ?? 0) >= todayStart))
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (PRI[a.priority] !== PRI[b.priority]) return PRI[a.priority] - PRI[b.priority];
      return (a.due ?? '9999').localeCompare(b.due ?? '9999');
    });
}

export function upcomingTasks(tasks: Task[], today: string): Task[] {
  return tasks.filter((t) => !t.done && t.due && t.due > today).sort((a, b) => a.due!.localeCompare(b.due!));
}

export function isOverdue(t: Task, today: string) {
  return !t.done && !!t.due && t.due < today;
}

// ---------- Habits ----------

export interface Habit {
  id: string;
  name: string;
  createdAt: number;
  /** Days done, as dayKeys. */
  done: string[];
}

function prevDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const x = new Date(y, m - 1, d - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Days in a row up to today. If today isn't ticked yet, yesterday's streak still counts. */
export function currentStreak(done: string[], today: string): number {
  const set = new Set(done);
  let day = set.has(today) ? today : prevDay(today);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = prevDay(day);
  }
  return n;
}

export function bestStreak(done: string[]): number {
  const sorted = [...new Set(done)].sort();
  let best = 0;
  let run = 0;
  let last: string | null = null;
  for (const d of sorted) {
    run = last && prevDay(d) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = d;
  }
  return best;
}

// ---------- Phone-down challenges ----------

export type ChallengeId = 'morning' | 'meals' | 'bedtime';

export const CHALLENGES: Record<ChallengeId, { title: string; detail: string }> = {
  morning: { title: 'Phone-free first 30 minutes', detail: 'No phone for 30 minutes after you wake up' },
  meals: { title: 'Phone-free meals', detail: 'No phone for 30 minutes from lunch and dinner time' },
  bedtime: { title: 'Phone down before bed', detail: 'No phone in the last hour before you fall asleep' },
};

/** Minutes the screen was on between two moments. */
export function screenMinutes(events: ScreenEvent[], from: number, to: number): number {
  return Math.round(screenOnPeriods(events, from, to).reduce((n, p) => n + (p.end - p.start), 0) / 60_000);
}

/** A window counts as phone-free with at most 2 minutes of quick glances. */
export const GLANCE_ALLOWANCE_MIN = 2;

export function keptWindow(events: ScreenEvent[], from: number, to: number): boolean {
  return screenMinutes(events, from, to) <= GLANCE_ALLOWANCE_MIN;
}

// ---------- Focus ----------

export interface FocusSession {
  start: number;
  minutes: number;
}

export function focusMinutesOn(sessions: FocusSession[], from: number, to: number): number {
  return sessions.filter((s) => s.start >= from && s.start < to).reduce((n, s) => n + s.minutes, 0);
}

// The Sunday evening summary of the week. Pure logic, unit tested.
import { healthScore, type DayData } from './insights.ts';
import { formatINR } from './money/money.ts';

const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function hm(ms: number) {
  const mins = Math.round(ms / 60_000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/** One short paragraph about the week: averages per day, money spent, tasks done and the best day. */
export function weeklySummaryText(days: DayData[]): string {
  const known = <K extends keyof DayData>(k: K) => days.map((d) => d[k]).filter((v): v is NonNullable<DayData[K]> => v != null);
  const glasses = avgOf(known('glasses').filter((g) => (g as number) > 0) as number[]);
  const goal = days.find((d) => d.waterGoal)?.waterGoal;
  const steps = avgOf(known('steps').filter((s) => (s as number) > 0) as number[]);
  const sleep = avgOf(known('sleepMs').filter((s) => (s as number) > 0) as number[]);
  const screen = avgOf(known('screenMs') as number[]);
  const spent = (known('spent') as number[]).reduce((a, b) => a + b, 0);
  const tasks = (known('tasksDone') as number[]).reduce((a, b) => a + b, 0);

  const scored = days.map((d) => ({ d, s: healthScore(d).score })).filter((x): x is { d: DayData; s: number } => x.s != null);
  const best = scored.reduce<{ d: DayData; s: number } | null>((b, x) => (!b || x.s > b.s ? x : b), null);
  const weekday = (key: string) => {
    const [y, m, dd] = key.split('-').map(Number);
    return new Date(y, m - 1, dd).toLocaleDateString('en-IN', { weekday: 'long' });
  };

  const bits = [
    glasses != null ? `Water ${glasses.toFixed(1).replace(/\.0$/, '')}${goal ? ` of ${goal}` : ''} glasses a day` : '',
    steps != null ? `${Math.round(steps).toLocaleString('en-IN')} steps a day` : '',
    sleep != null ? `sleep ${hm(sleep)} a night` : '',
    screen != null ? `phone ${hm(screen)} a day` : '',
    spent > 0 ? `spent ${formatINR(spent)}` : '',
    tasks > 0 ? `${tasks} ${tasks === 1 ? 'task' : 'tasks'} done` : '',
  ].filter(Boolean);
  if (!bits.length) return 'Log water, sleep and steps this week and Aysa will sum up how it went.';
  const first = bits.join(' · ');
  return `${first[0].toUpperCase()}${first.slice(1)}.${best ? ` Best day: ${weekday(best.d.day)} (score ${best.s}).` : ''}`;
}

/** The next Sunday at `hour`:00 after `now` (this Sunday if it is still before then). */
export function nextSundayAt(now: Date, hour: number): Date {
  const at = new Date(now);
  at.setHours(hour, 0, 0, 0);
  at.setDate(at.getDate() + ((7 - at.getDay()) % 7));
  if (at <= now) at.setDate(at.getDate() + 7);
  return at;
}

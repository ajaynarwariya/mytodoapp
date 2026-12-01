import { AysaWidget } from '../../modules/aysa-usage/widget';
import { healthScore, type DayData } from './insights';
import { tasksForToday } from './plan';
import { aysaDayKey, dayKey } from './schedule';
import { glassesToday } from './water';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';
import { usePlan } from '../store/usePlan';

/** Adds glasses that were tapped on the home-screen widget while the app was closed. */
export function collectWidgetGlasses() {
  const n = AysaWidget.takePendingGlasses();
  const { addGlass } = useAysa.getState();
  const now = Date.now();
  // Spread them a second apart so they are separate entries.
  for (let i = 0; i < n; i++) addGlass(now - (n - 1 - i) * 1000);
}

/** Sends today's numbers to the widget. Pass the day data if it is already collected. */
export function updateWidget(day?: DayData) {
  const { settings, water } = useAysa.getState();
  const h = useHealth.getState();
  const now = new Date();
  const key = aysaDayKey(now, settings.wakeTime, settings.sleepTime);
  const glasses = glassesToday(water, settings, now).length;
  const steps = h.steps.daily[key];
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const next = tasksForToday(usePlan.getState().tasks, dayKey(now), start.getTime()).find((t) => !t.done);
  const score = day ? healthScore(day).score : null;
  AysaWidget.update({
    title: `Aysa · ${now.toLocaleDateString(undefined, { weekday: 'long' })}`,
    glasses,
    goal: settings.waterGoal,
    steps: steps != null ? `${steps.toLocaleString('en-IN')} steps` : '',
    score: score != null ? `Score ${score}` : '',
    next: next ? `Next: ${next.title}` : 'No tasks left today',
  });
}

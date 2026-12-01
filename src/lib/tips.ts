import { clockToMinutes } from './schedule';

/** Built-in assistant tip for the Today screen. No AI, no internet. */
export function tipFor(
  now: Date,
  d: { glasses: number; goal: number; sleepTime: string },
): string {
  const mins = now.getHours() * 60 + now.getMinutes();
  const bed = clockToMinutes(d.sleepTime);
  const toBed = (bed - mins + 1440) % 1440;
  const expected = Math.round((d.goal * Math.min(mins, 22 * 60)) / (22 * 60));

  if (toBed <= 60 && toBed > 0) return 'Bedtime in under an hour. Put the phone away and dim the lights.';
  if (d.glasses >= d.goal) return 'Water goal done for today. Keep sipping when you feel thirsty.';
  if (mins < 10 * 60 && d.glasses === 0) return 'Start your morning with a glass of water before tea or coffee.';
  if (d.glasses < expected - 1)
    return `You're ${expected - d.glasses} glasses behind for this time of day. Have one now.`;
  if (mins >= 13 * 60 && mins < 15 * 60) return 'After lunch, a short walk and a glass of water beat the afternoon slump.';
  return 'Keep a bottle of water on your desk. You drink more when you can see it.';
}

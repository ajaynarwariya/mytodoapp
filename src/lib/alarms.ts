import { AysaAlarm } from '../../modules/aysa-usage/alarm';
import { useAysa } from '../store/useAysa';
import { useHealth } from '../store/useHealth';

/**
 * Logs what was tapped on ringing alarms since last time: "I drank a glass" adds a glass at that moment,
 * "I took it" marks that dose as taken. Works even if the app was closed when the button was tapped.
 */
export function applyAlarmEvents(): number {
  const events = AysaAlarm.takeEvents();
  for (const e of events) {
    // Water snoozed from the notification: the app's own reminders wait until then too.
    if (e.action === 'snooze' && e.chain === 'water' && e.until) {
      useAysa.getState().setWaterSnooze(e.until);
      continue;
    }
    if (e.action !== 'done') continue;
    if (e.kind === 'water') {
      useAysa.getState().addGlass(e.at);
    } else if (e.kind === 'med') {
      try {
        const d = JSON.parse(e.extra) as { medId: string; day: string; time: string };
        useHealth.getState().takeDose(d.medId, d.day, d.time, true);
      } catch {
        // Unreadable extra: ignore this one.
      }
    }
  }
  return events.length;
}

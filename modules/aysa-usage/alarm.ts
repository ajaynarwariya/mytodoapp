import { requireOptionalNativeModule } from 'expo';

interface AysaAlarmNative {
  schedule(id: string, atMs: number, kind: string, title: string, body: string, extra: string): void;
  cancelKind(prefix: string): void;
  scheduleNag(id: string, atMs: number, kind: string, title: string, body: string, chain: string): void;
  snoozeNag(chain: string, kind: string, title: string, body: string, mins: number): void;
  stopNag(chain: string): void;
  nagSince(chain: string): number;
  activeNags(): string;
  takeEvents(): string;
  canFullScreen(): boolean;
  openFullScreenSettings(): void;
}

const native = requireOptionalNativeModule<AysaAlarmNative>('AysaAlarm');

/** Alarm-style reminders (ring like a call) exist only in the installed Android app. */
export const alarmAvailable = native != null;

export type AlarmKind = 'water' | 'med' | 'task';

export interface AlarmEvent {
  kind: AlarmKind;
  action: 'done' | 'open' | 'snooze' | 'dismiss';
  extra: string;
  at: number;
  /** Which reminder (repeating ones), and for a snooze when it comes back. */
  chain?: string;
  until?: number;
}

export const AysaAlarm = {
  schedule: (id: string, at: Date, kind: 'water' | 'med' | 'task', title: string, body: string, extra = '') =>
    native?.schedule(id, at.getTime(), kind, title, body, extra),
  cancelKind: (prefix: string) => native?.cancelKind(prefix),
  /**
   * A notification at `at` that comes back every 30 seconds until stopNag or a snooze (15 min / 30 min / 1 hour).
   * `chain` names the reminder: "water", "med:<id>:<day>:<time>" or "task:<id>".
   */
  scheduleNag: (id: string, at: Date, kind: AlarmKind, title: string, body: string, chain: string) =>
    native?.scheduleNag(id, at.getTime(), kind, title, body, chain),
  /** Quiet now, remind again (repeating) after `mins`. */
  snoozeNag: (chain: string, kind: AlarmKind, title: string, body: string, mins: number) => native?.snoozeNag(chain, kind, title, body, mins),
  stopNag: (chain: string) => native?.stopNag(chain),
  /** Since when a repeating reminder has been waiting (0 = none). */
  nagSince: (chain: string): number => native?.nagSince(chain) ?? 0,
  /** Reminders repeating or snoozed right now (their chains). */
  activeNags: (): string[] => {
    if (!native) return [];
    try {
      return JSON.parse(native.activeNags()) as string[];
    } catch {
      return [];
    }
  },
  takeEvents: (): AlarmEvent[] => {
    if (!native) return [];
    try {
      return JSON.parse(native.takeEvents()) as AlarmEvent[];
    } catch {
      return [];
    }
  },
  /** Android 14+: has the person allowed Aysa to show full-screen alerts? */
  canFullScreen: () => native?.canFullScreen() ?? false,
  openFullScreenSettings: () => native?.openFullScreenSettings(),
};

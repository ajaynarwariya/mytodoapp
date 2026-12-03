import { requireOptionalNativeModule } from 'expo';

interface AysaAlarmNative {
  schedule(id: string, atMs: number, kind: string, title: string, body: string, extra: string): void;
  cancelKind(prefix: string): void;
  scheduleNag(id: string, atMs: number, kind: string, title: string, body: string): void;
  stopNag(kind: string): void;
  nagSince(kind: string): number;
  takeEvents(): string;
  canFullScreen(): boolean;
  openFullScreenSettings(): void;
}

const native = requireOptionalNativeModule<AysaAlarmNative>('AysaAlarm');

/** Alarm-style reminders (ring like a call) exist only in the installed Android app. */
export const alarmAvailable = native != null;

export interface AlarmEvent {
  kind: 'water' | 'med' | 'task';
  action: 'done' | 'open' | 'snooze' | 'dismiss';
  extra: string;
  at: number;
}

export const AysaAlarm = {
  schedule: (id: string, at: Date, kind: 'water' | 'med' | 'task', title: string, body: string, extra = '') =>
    native?.schedule(id, at.getTime(), kind, title, body, extra),
  cancelKind: (prefix: string) => native?.cancelKind(prefix),
  /** A notification at `at` that comes back every 30 seconds until stopNag or a snooze (15 min / 30 min / 1 hour). */
  scheduleNag: (id: string, at: Date, kind: 'water', title: string, body: string) => native?.scheduleNag(id, at.getTime(), kind, title, body),
  stopNag: (kind: 'water') => native?.stopNag(kind),
  /** Since when a repeating reminder has been waiting (0 = none). */
  nagSince: (kind: 'water'): number => native?.nagSince(kind) ?? 0,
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

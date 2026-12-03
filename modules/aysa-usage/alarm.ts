import { requireOptionalNativeModule } from 'expo';

interface AysaAlarmNative {
  schedule(id: string, atMs: number, kind: string, title: string, body: string, extra: string): void;
  cancelKind(prefix: string): void;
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

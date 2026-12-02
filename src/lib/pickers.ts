import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

import { minutesToClock, parseClock, type ClockTime } from './schedule';

/** True where the phone's own date/time dialogs are available (the Android app). */
export const canPick = Platform.OS === 'android';

function open(mode: 'date' | 'time', value: Date, opts: { min?: Date; max?: Date; title?: string } = {}): Promise<Date | null> {
  if (!canPick) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      DateTimePickerAndroid.open({
        value,
        mode,
        is24Hour: false,
        minimumDate: opts.min,
        maximumDate: opts.max,
        onChange: (e, d) => resolve(e.type === 'set' && d ? d : null),
        onError: () => resolve(null),
      });
    } catch {
      resolve(null);
    }
  });
}

/** Opens the phone's clock dialog. Resolves with the chosen time, or null if cancelled. */
export async function pickClock(current: ClockTime): Promise<ClockTime | null> {
  const { h, m } = parseClock(current);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  const r = await open('time', d);
  return r ? minutesToClock(r.getHours() * 60 + r.getMinutes()) : null;
}

/** Clock dialog that keeps the day of `current` and changes only the time. */
export async function pickTimeOf(current: Date): Promise<Date | null> {
  const r = await open('time', current);
  if (!r) return null;
  const d = new Date(current);
  d.setHours(r.getHours(), r.getMinutes(), 0, 0);
  return d;
}

/** Calendar dialog that keeps the time of `current` and changes only the day. */
export async function pickDayOf(current: Date, opts: { min?: Date; max?: Date } = {}): Promise<Date | null> {
  const r = await open('date', current, opts);
  if (!r) return null;
  const d = new Date(current);
  d.setFullYear(r.getFullYear(), r.getMonth(), r.getDate());
  return d;
}

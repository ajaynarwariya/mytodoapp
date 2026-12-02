import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { minutesToClock, parseClock, type ClockTime } from './schedule';

/** Typing a time or date works everywhere; the clock and calendar dialogs only in the Android app. */
export const canPick = true;
export const hasNativeDialogs = Platform.OS === 'android';

export interface PickRequest {
  mode: 'time' | 'date';
  value: Date;
  title: string;
  min?: Date;
  max?: Date;
  resolve: (d: Date | null) => void;
}

/** The one open "type a time / date" box. Shown by <PickerHost /> in the root layout. */
export const usePickRequest = create<{ req: PickRequest | null; set: (r: PickRequest | null) => void }>((set) => ({
  req: null,
  set: (req) => set({ req }),
}));

function ask(mode: 'time' | 'date', value: Date, title: string, opts: { min?: Date; max?: Date } = {}): Promise<Date | null> {
  return new Promise((resolve) => {
    const prev = usePickRequest.getState().req;
    prev?.resolve(null);
    usePickRequest.getState().set({ mode, value, title, ...opts, resolve });
  });
}

/** The phone's own clock or calendar dialog (Android). Resolves null if cancelled or unavailable. */
export function nativeDialog(mode: 'date' | 'time', value: Date, opts: { min?: Date; max?: Date } = {}): Promise<Date | null> {
  if (!hasNativeDialogs) return Promise.resolve(null);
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

/** Asks for a clock time: type it, or use the phone's clock. Null if cancelled. */
export async function pickClock(current: ClockTime, title = 'Set time'): Promise<ClockTime | null> {
  const { h, m } = parseClock(current);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  const r = await ask('time', d, title);
  return r ? minutesToClock(r.getHours() * 60 + r.getMinutes()) : null;
}

/** Changes only the time of `current`. */
export async function pickTimeOf(current: Date, title = 'Set time'): Promise<Date | null> {
  const r = await ask('time', current, title);
  if (!r) return null;
  const d = new Date(current);
  d.setHours(r.getHours(), r.getMinutes(), 0, 0);
  return d;
}

/** Changes only the day of `current`. */
export async function pickDayOf(current: Date, opts: { min?: Date; max?: Date; title?: string } = {}): Promise<Date | null> {
  const r = await ask('date', current, opts.title ?? 'Set date', opts);
  if (!r) return null;
  const d = new Date(current);
  d.setFullYear(r.getFullYear(), r.getMonth(), r.getDate());
  return d;
}

export { parseTyped, parseTypedDate, sameOrAfterDay } from './typedTime';

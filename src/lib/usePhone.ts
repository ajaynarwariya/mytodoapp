import * as Device from 'expo-device';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { AysaUsage, usageAvailable, type AppUsage, type ScreenEvent } from '../../modules/aysa-usage';
import { getPermission } from './notifications';
import { addDays } from './schedule';

export interface PhoneStatus {
  notifications: 'granted' | 'denied' | 'undetermined';
  usageAccess: boolean;
  batteryUnrestricted: boolean;
  /** False on web / without the native module (e.g. Expo Go). */
  native: boolean;
}

async function readStatus(): Promise<PhoneStatus> {
  return {
    notifications: await getPermission(),
    usageAccess: AysaUsage.hasUsageAccess(),
    batteryUnrestricted: AysaUsage.isIgnoringBatteryOptimizations(),
    native: usageAvailable,
  };
}

/** Permission status, refreshed when the screen is focused and when the user returns from Settings. */
export function usePhoneStatus() {
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const refresh = useCallback(() => {
    readStatus().then(setStatus).catch(() => {});
  }, []);
  useFocusEffect(refresh);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);
  return { status, refresh };
}

export type Brand = 'xiaomi' | 'oneplus' | 'samsung' | 'oppo' | 'realme' | 'vivo' | 'other';

export function phoneBrand(): Brand {
  if (Platform.OS !== 'android') return 'other';
  const b = `${Device.brand ?? ''} ${Device.manufacturer ?? ''}`.toLowerCase();
  if (/xiaomi|redmi|poco/.test(b)) return 'xiaomi';
  if (/oneplus/.test(b)) return 'oneplus';
  if (/samsung/.test(b)) return 'samsung';
  if (/realme/.test(b)) return 'realme';
  if (/oppo/.test(b)) return 'oppo';
  if (/vivo|iqoo/.test(b)) return 'vivo';
  return 'other';
}

export function dayRange(offsetDays: number, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const from = addDays(start, offsetDays);
  const to = addDays(from, 1);
  return { from: from.getTime(), to: Math.min(to.getTime(), now.getTime()) };
}

export interface DayUsage {
  apps: AppUsage[];
  totalMs: number;
  events: ScreenEvent[];
}

/**
 * App usage and screen events between `from` and `to` (a range still running stops at now).
 * With `sameAs`, only as much of the range as the period starting at `sameAs` has run so far,
 * so "today until now" is compared with "yesterday until the same time".
 */
export function useRangeUsage(from: number, to: number, enabled: boolean, sameAs?: number) {
  const [data, setData] = useState<DayUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    if (!enabled) return;
    const end = Math.min(to, Date.now(), sameAs != null ? from + (Date.now() - sameAs) : Infinity);
    if (end <= from) {
      setData({ apps: [], events: [], totalMs: 0 });
      return;
    }
    setLoading(true);
    Promise.all([AysaUsage.getAppUsage(from, end), AysaUsage.getScreenEvents(from, end)])
      .then(([apps, events]) => setData({ apps, events, totalMs: apps.reduce((n, a) => n + a.totalMs, 0) }))
      .catch(() => setData({ apps: [], events: [], totalMs: 0 }))
      .finally(() => setLoading(false));
  }, [from, to, enabled, sameAs]);
  useFocusEffect(load);
  return { data, loading, reload: load };
}

/** App usage and screen events for one calendar day (0 = today, -1 = yesterday). The day is worked out on each load, so it moves on past midnight. */
export function useDayUsage(offsetDays: number, enabled: boolean) {
  const [data, setData] = useState<DayUsage | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    if (!enabled) return;
    const { from, to } = dayRange(offsetDays);
    setLoading(true);
    Promise.all([AysaUsage.getAppUsage(from, to), AysaUsage.getScreenEvents(from, to)])
      .then(([apps, events]) => setData({ apps, events, totalMs: apps.reduce((n, a) => n + a.totalMs, 0) }))
      .catch(() => setData({ apps: [], events: [], totalMs: 0 }))
      .finally(() => setLoading(false));
  }, [offsetDays, enabled]);
  useFocusEffect(load);
  return { data, loading, reload: load };
}

/** Total screen time per day for the last `days` days, oldest first. */
export function useWeekTotals(enabled: boolean, days = 7) {
  const [totals, setTotals] = useState<{ day: Date; ms: number }[]>([]);
  const load = useCallback(() => {
    if (!enabled) return;
    const offsets = Array.from({ length: days }, (_, i) => i - (days - 1));
    Promise.all(
      offsets.map(async (o) => {
        const { from, to } = dayRange(o);
        const apps = await AysaUsage.getAppUsage(from, to);
        return { day: new Date(from), ms: apps.reduce((n, a) => n + a.totalMs, 0) };
      }),
    )
      .then(setTotals)
      .catch(() => setTotals([]));
  }, [enabled, days]);
  useFocusEffect(load);
  return totals;
}

const iconCache = new Map<string, string | null>();

export function useAppIcon(pkg: string) {
  const [uri, setUri] = useState<string | null>(iconCache.has(pkg) ? (iconCache.get(pkg) ?? null) : null);
  useEffect(() => {
    if (iconCache.has(pkg)) return;
    let alive = true;
    AysaUsage.getAppIcon(pkg, 72)
      .then((b64) => {
        const v = b64 ? `data:image/png;base64,${b64}` : null;
        iconCache.set(pkg, v);
        if (alive) setUri(v);
      })
      .catch(() => iconCache.set(pkg, null));
    return () => {
      alive = false;
    };
  }, [pkg]);
  return uri;
}

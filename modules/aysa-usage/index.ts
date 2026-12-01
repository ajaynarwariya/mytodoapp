import { requireOptionalNativeModule } from 'expo';

export interface AppUsage {
  packageName: string;
  label: string;
  totalMs: number;
  opens: number;
  system: boolean;
}

export interface ScreenEvent {
  t: number;
  type: 'on' | 'off' | 'unlock';
}

interface AysaUsageNative {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): void;
  getAppUsage(startMs: number, endMs: number): Promise<AppUsage[]>;
  getScreenEvents(startMs: number, endMs: number): Promise<ScreenEvent[]>;
  getAppIcon(packageName: string, size: number): Promise<string | null>;
  isIgnoringBatteryOptimizations(): boolean;
  openBatteryOptimization(): void;
  openAutostartSettings(): 'autostart' | 'appInfo';
  openAppInfo(): void;
}

/** Null on web, in Expo Go, or anywhere the native module is not built in. */
const native = requireOptionalNativeModule<AysaUsageNative>('AysaUsage');

export const usageAvailable = native != null;

export const AysaUsage = {
  hasUsageAccess: () => native?.hasUsageAccess() ?? false,
  openUsageAccessSettings: () => native?.openUsageAccessSettings(),
  getAppUsage: async (start: number, end: number) => (native ? native.getAppUsage(start, end) : []),
  getScreenEvents: async (start: number, end: number) => (native ? native.getScreenEvents(start, end) : []),
  getAppIcon: async (pkg: string, size = 64) => (native ? native.getAppIcon(pkg, size) : null),
  isIgnoringBatteryOptimizations: () => native?.isIgnoringBatteryOptimizations() ?? true,
  openBatteryOptimization: () => native?.openBatteryOptimization(),
  openAutostartSettings: () => native?.openAutostartSettings() ?? 'appInfo',
  openAppInfo: () => native?.openAppInfo(),
};

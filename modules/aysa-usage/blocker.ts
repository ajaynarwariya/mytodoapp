import { requireOptionalNativeModule } from 'expo';

interface AysaBlockerNative {
  isServiceEnabled(): boolean;
  openAccessibilitySettings(): void;
  openXiaomiPopupPermission(): boolean;
  setRules(json: string): void;
  unlocksUsedToday(): number;
}

const native = requireOptionalNativeModule<AysaBlockerNative>('AysaBlocker');

export const blockerAvailable = native != null;

export const AysaBlocker = {
  isServiceEnabled: () => native?.isServiceEnabled() ?? false,
  openAccessibilitySettings: () => native?.openAccessibilitySettings(),
  openXiaomiPopupPermission: () => native?.openXiaomiPopupPermission() ?? false,
  setRules: (json: string) => native?.setRules(json),
  unlocksUsedToday: () => native?.unlocksUsedToday() ?? 0,
};

import { useColorScheme } from 'react-native';

import { palettes, type Colors } from './tokens';
import { isAwake } from '../lib/schedule';
import { useAysa } from '../store/useAysa';
import { useLife } from '../store/useLife';

export function useTheme(): { c: Colors; dark: boolean; night: boolean } {
  const system = useColorScheme();
  const choice = useAysa((s) => s.settings.theme);
  const wake = useAysa((s) => s.settings.wakeTime);
  const sleep = useAysa((s) => s.settings.sleepTime);
  const nightMode = useLife((s) => s.nightMode);
  // Night mode: dim and warm between bedtime and wake-up.
  const night = nightMode && !isAwake(new Date(), wake, sleep);
  if (night) return { c: palettes.night, dark: true, night };
  const dark = choice === 'dark' || (choice === 'system' && system === 'dark');
  return { c: dark ? palettes.dark : palettes.light, dark, night };
}

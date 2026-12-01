import { useColorScheme } from 'react-native';

import { palettes, type Colors } from './tokens';
import { useAysa } from '../store/useAysa';

export function useTheme(): { c: Colors; dark: boolean } {
  const system = useColorScheme();
  const choice = useAysa((s) => s.settings.theme);
  const dark = choice === 'dark' || (choice === 'system' && system === 'dark');
  return { c: dark ? palettes.dark : palettes.light, dark };
}

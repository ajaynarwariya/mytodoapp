import { View } from 'react-native';

import { Nova, type NovaMood } from './Nova';
import { T } from './ui';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Friendly empty screen: Nova with a short message. */
export function EmptyState({ text, mood = 'happy', size = 72 }: { text: string; mood?: NovaMood; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space[2], paddingVertical: space[4] }}>
      <Nova size={size} mood={mood} />
      <T v="body" color={c.muted} style={{ textAlign: 'center', maxWidth: 280 }}>
        {text}
      </T>
    </View>
  );
}

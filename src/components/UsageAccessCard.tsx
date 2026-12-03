import { ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { Button, Card, T } from './ui';
import { AysaUsage } from '../../modules/aysa-usage';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Shown until the user grants Android "Usage access". */
export function UsageAccessCard({ native, why }: { native: boolean; why: string }) {
  const { c } = useTheme();
  if (!native) {
    return (
      <Card>
        <T v="body" color={c.muted}>
          Screen time and sleep tracking work in the installed Android app only.
        </T>
      </Card>
    );
  }
  return (
    <Card style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
        <ShieldCheck color={c.brand} size={24} strokeWidth={1.75} />
        <T v="title" style={{ flex: 1 }}>
          Allow usage access
        </T>
      </View>
      <T v="body" color={c.muted}>
        {why} Android keeps this behind a special setting. On the next screen, find Aysa and turn on{' '}
        <T v="body" style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
          Permit usage access
        </T>
        . Your data stays on this phone.
      </T>
      <Button label="Open usage access settings" onPress={() => AysaUsage.openUsageAccessSettings()} />
    </Card>
  );
}

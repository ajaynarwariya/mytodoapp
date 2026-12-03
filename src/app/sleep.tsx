import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { SleepHistory } from '../components/SleepHistory';
import { Screen, T } from '../components/ui';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Sleep over weeks and months (also a section on the Health screen). */
export default function SleepPage() {
  const { c } = useTheme();
  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Sleep
        </T>
      </View>
      <SleepHistory />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
});

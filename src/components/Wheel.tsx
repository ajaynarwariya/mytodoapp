import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { T } from './ui';
import { radius } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export const ROW = 44;
const VISIBLE = 5; // rows shown; the middle one is the choice

/**
 * One scrolling column, like an alarm clock. Flick or drag it; the row in the middle band is chosen.
 * Tapping a row also selects it.
 */
export function Wheel({
  items,
  index,
  onChange,
  width = 72,
  label,
}: {
  items: string[];
  index: number;
  onChange: (i: number) => void;
  width?: number;
  label: string;
}) {
  const { c } = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [shown, setShown] = useState(index);
  const settled = useRef(index);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pick = (i: number, scroll: boolean) => {
    const n = Math.max(0, Math.min(items.length - 1, i));
    if (scroll) ref.current?.scrollTo({ y: n * ROW, animated: true });
    setShown(n);
    if (n !== settled.current) {
      settled.current = n;
      onChange(n);
    }
  };
  const fromEvent = (e: NativeSyntheticEvent<NativeScrollEvent>) => Math.round(e.nativeEvent.contentOffset.y / ROW);

  return (
    <View
      style={{ width, height: ROW * VISIBLE }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[shown] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => pick(shown + (e.nativeEvent.actionName === 'increment' ? 1 : -1), true)}
    >
      <View pointerEvents="none" style={[styles.band, { backgroundColor: c.brandTint }]} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: ROW * 2 }}
        onLayout={() => ref.current?.scrollTo({ y: index * ROW, animated: false })}
        onScroll={(e) => {
          const i = Math.max(0, Math.min(items.length - 1, fromEvent(e)));
          if (i !== shown) setShown(i);
          // Settle shortly after scrolling stops, whatever ended it (fling, slow drag, mouse wheel).
          if (idle.current) clearTimeout(idle.current);
          idle.current = setTimeout(() => pick(i, true), 180);
        }}
        onMomentumScrollEnd={(e) => pick(fromEvent(e), false)}
        onScrollEndDrag={(e) => {
          // Slow drags without a fling end here; snap and choose.
          const v = e.nativeEvent.velocity?.y ?? 0;
          if (Math.abs(v) < 0.05) pick(fromEvent(e), true);
        }}
      >
        {items.map((it, i) => {
          const d = Math.abs(i - shown);
          return (
            <Pressable key={`${it}-${i}`} onPress={() => pick(i, true)} style={styles.row} importantForAccessibility="no">
              <T
                v={d === 0 ? 'title' : 'task'}
                color={d === 0 ? c.brand : c.muted}
                style={{ opacity: d === 0 ? 1 : d === 1 ? 0.7 : 0.35, fontSize: d === 0 ? 24 : 18 }}
              >
                {it}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, top: ROW * 2, height: ROW, borderRadius: radius.md },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
});

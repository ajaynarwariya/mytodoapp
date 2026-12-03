import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from './ui';
import { periodBounds, shiftPeriod, type Period } from '../lib/money/money';
import { useTheme } from '../theme/useTheme';

const UNIT: Record<Period, string> = { day: 'day', week: 'week', month: 'month', year: 'year' };

/** "Today", "Yesterday", "Tue, 17 Nov", "1 Dec – 7 Dec", "December 2026" or "2026". */
export function periodLabel(period: Period, from: number, to: number): string {
  const f = new Date(from);
  if (period === 'day') {
    if (from === periodBounds('day', new Date()).from) return 'Today';
    if (from === shiftPeriod('day', new Date(), -1).getTime()) return 'Yesterday';
    return f.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }
  if (period === 'week') {
    const l = new Date(to - 1);
    return `${f.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${l.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  }
  if (period === 'month') return f.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return String(f.getFullYear());
}

/** ‹ period › : step back and forward through days, weeks, months or years. Forward stops at the current one. */
export function PeriodNav({ period, anchor, onChange }: { period: Period; anchor: Date; onChange: (d: Date) => void }) {
  const { c } = useTheme();
  const { from, to } = periodBounds(period, anchor);
  const isCurrent = to > new Date().getTime();
  const unit = UNIT[period];
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Previous ${unit}`} hitSlop={10} onPress={() => onChange(shiftPeriod(period, anchor, -1))} style={styles.arrow}>
        <ChevronLeft color={c.ink} size={22} strokeWidth={1.75} />
      </Pressable>
      <T v="task" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">
        {periodLabel(period, from, to)}
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Next ${unit}`}
        accessibilityState={{ disabled: isCurrent }}
        hitSlop={10}
        disabled={isCurrent}
        onPress={() => onChange(shiftPeriod(period, anchor, 1))}
        style={[styles.arrow, isCurrent && { opacity: 0.3 }]}
      >
        <ChevronRight color={c.ink} size={22} strokeWidth={1.75} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});

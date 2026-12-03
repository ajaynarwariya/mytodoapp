import { Children, useState, type ReactNode } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Appear } from './motion';
import { useReducedMotion } from '../lib/motion';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

type Variant = keyof typeof type;

const NBSP = '\u00A0';
function padEnd(children: ReactNode): ReactNode {
  if (typeof children === 'string' || typeof children === 'number') return `${children}${NBSP}`;
  // Mixed text ("{n} to do", a word then a value): pad when it ends in text.
  if (Array.isArray(children) && ['string', 'number'].includes(typeof children[children.length - 1])) return [...children, NBSP];
  return children;
}

export function T({
  v = 'body',
  color,
  style,
  ...rest
}: TextProps & { v?: Variant; color?: string }) {
  const { c } = useTheme();
  // Some Android phones (seen on OnePlus) measure our fonts a hair too narrow and drop the last letter
  // ("Toda" for "Today"). A trailing no-break space gives the line that little extra room.
  const children = Platform.OS === 'android' ? padEnd(rest.children) : rest.children;
  return (
    <Text textBreakStrategy="simple" {...rest} style={[type[v], { color: color ?? c.ink }, style]}>
      {children}
    </Text>
  );
}

/**
 * A screen. With `sticky`, the child at that index (e.g. the section tabs) stays pinned at the top
 * while the rest scrolls under it.
 */
export function Screen({ children, scroll = true, sticky }: { children: ReactNode; scroll?: boolean; sticky?: number }) {
  const { c } = useTheme();
  const items = Children.toArray(children);
  // Sections fade and rise in one after another when a screen opens.
  const appear = (child: ReactNode, i: number) => (
    <Appear key={(child as { key?: string }).key ?? i} delay={Math.min(i, 8) * 45} style={styles.block}>
      {child}
    </Appear>
  );
  if (scroll && sticky != null) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.surface }}>
        <ScrollView contentContainerStyle={styles.stickyContent} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[sticky]}>
          {items.map((child, i) =>
            i === sticky ? (
              <View key={`sticky${i}`} style={[styles.stickyBar, { backgroundColor: c.surface }]}>
                {child}
              </View>
            ) : (
              appear(child, i)
            ),
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }
  const body = <View style={styles.screenInner}>{!scroll ? children : items.map(appear)}</View>;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.surface }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: space[8] }} keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

/**
 * A clean segmented bar for a few sections: equal-width buttons with an icon over the name,
 * all visible at once. The chosen one is filled.
 */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: V; icon: (color: string) => ReactNode }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { c } = useTheme();
  // Five or more sections still fit in one bar, with slightly smaller names.
  const compact = options.length > 4;
  const tight = options.length > 5;
  return (
    <View style={[styles.segment, { backgroundColor: c.card, borderColor: c.line }]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        const color = on ? c.onBrand : c.muted;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [styles.segmentItem, { backgroundColor: on ? c.brand : pressed ? c.brandTint : 'transparent' }]}
          >
            {o.icon(color)}
            <T
              v="label"
              color={on ? c.onBrand : c.ink}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={compact ? { fontSize: tight ? 10 : 11, letterSpacing: 0 } : undefined}
            >
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }, style]}>{children}</View>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <T v="title">{children}</T>
      {right}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'text';
  icon?: ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const bg = kind === 'primary' ? c.brand : 'transparent';
  const fg = kind === 'primary' ? c.onBrand : c.brand;
  const springTo = (to: number) => {
    if (reduce) return;
    Animated.spring(scale, { toValue: to, friction: 5, tension: 300, useNativeDriver: true }).start();
  };
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => {
          setPressed(true);
          springTo(0.95);
        }}
        onPressOut={() => {
          setPressed(false);
          springTo(1);
        }}
        style={[
          styles.button,
          {
            backgroundColor: bg,
            borderColor: kind === 'outline' ? c.line : bg,
            opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
            paddingHorizontal: kind === 'text' ? space[2] : space[4],
          },
        ]}
      >
        {icon}
        <T v="label" color={fg} style={{ fontSize: 15, letterSpacing: 0 }}>
          {label}
        </T>
      </Pressable>
    </Animated.View>
  );
}

/**
 * A choice between a few options. Up to 4 short options sit in one even, segmented bar;
 * more than that become a single row of pills you can slide sideways. Never wraps onto a second line.
 */
export function Chips<V extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: V }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { c } = useTheme();
  const segmented = options.length <= 4 && options.every((o) => o.label.length <= 12);
  if (segmented) {
    return (
      <View style={[styles.segment, styles.segmentSlim, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(o.value)}
              style={({ pressed }) => [styles.segmentItem, styles.segmentItemSlim, { backgroundColor: on ? c.brand : pressed ? c.brandTint : 'transparent' }]}
            >
              <T v="label" color={on ? c.onBrand : c.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brand : pressed ? c.brandTint : c.surface },
            ]}
          >
            <T v="label" color={on ? c.onBrand : c.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Stepper({
  value,
  onMinus,
  onPlus,
  label,
  onPressValue,
}: {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
  label: string;
  /** Tap the value itself, e.g. to open a clock or calendar and pick it directly. */
  onPressValue?: () => void;
}) {
  const { c } = useTheme();
  const btn = (text: string, onPress: () => void, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={8}
      style={[styles.stepBtn, { borderColor: c.line }]}
    >
      <T v="title" color={c.brand}>
        {text}
      </T>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('−', onMinus, `Decrease ${label}`)}
      {onPressValue ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value}. Tap to choose`}
          onPress={onPressValue}
          hitSlop={6}
          style={({ pressed }) => [styles.stepValue, { backgroundColor: c.brandTint, opacity: pressed ? 0.7 : 1 }]}
        >
          <T v="task" color={c.brand} style={{ textAlign: 'center' }}>
            {value}
          </T>
        </Pressable>
      ) : (
        <T v="task" style={{ minWidth: 84, textAlign: 'center' }}>
          {value}
        </T>
      )}
      {btn('+', onPlus, `Increase ${label}`)}
    </View>
  );
}

export function Row({
  title,
  hint,
  right,
  last,
}: {
  title: string;
  hint?: string;
  right?: ReactNode;
  last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task">{title}</T>
        {hint ? (
          <T v="caption" color={c.muted}>
            {hint}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: c.line, true: c.brand }}
      thumbColor={c.card}
    />
  );
}

const styles = StyleSheet.create({
  stepValue: { minWidth: 92, paddingHorizontal: space[2], paddingVertical: space[2], borderRadius: radius.md },
  block: { gap: space[6] },
  stickyContent: { paddingHorizontal: space[4], paddingTop: space[6], paddingBottom: space[8], gap: space[6] },
  stickyBar: { marginHorizontal: -space[4], paddingHorizontal: space[4], paddingVertical: space[2], marginVertical: -space[2] },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.lg, padding: 4, gap: 4 },
  segmentItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.md, paddingVertical: space[2], paddingHorizontal: 2, minHeight: 56 },
  screenInner: { paddingHorizontal: space[4], paddingTop: space[6], gap: space[6] },
  card: { borderWidth: 1, borderRadius: radius.md, padding: space[4] },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -space[3] },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  chipRow: { flexDirection: 'row', gap: space[2] },
  segmentSlim: { borderRadius: radius.md },
  segmentItemSlim: { minHeight: 40, paddingVertical: space[1], paddingHorizontal: space[1], borderRadius: radius.sm },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[4], minHeight: 40, justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 56 },
});

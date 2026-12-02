import { Children, useState, type ReactNode } from 'react';
import {
  Animated,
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

export function T({
  v = 'body',
  color,
  style,
  ...rest
}: TextProps & { v?: Variant; color?: string }) {
  const { c } = useTheme();
  // 'simple' stops Android cutting off the last letter of a word with custom fonts (e.g. "Toda" for "Today").
  return <Text textBreakStrategy="simple" {...rest} style={[type[v], { color: color ?? c.ink }, style]} />;
}

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { c } = useTheme();
  // Sections fade and rise in one after another when a screen opens.
  const body = (
    <View style={styles.screenInner}>
      {!scroll
        ? children
        : Children.toArray(children).map((child, i) => (
        <Appear key={(child as { key?: string }).key ?? i} delay={Math.min(i, 8) * 45} style={styles.block}>
          {child}
        </Appear>
          ))}
    </View>
  );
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
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            hitSlop={6}
            style={[
              styles.chip,
              { borderColor: on ? c.brandTint : c.line, backgroundColor: on ? c.brandTint : 'transparent' },
            ]}
          >
            <T v="label" color={on ? c.brand : c.muted}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[2] },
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

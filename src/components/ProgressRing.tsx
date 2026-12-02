import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useReducedMotion } from '../lib/motion';
import { useTheme } from '../theme/useTheme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A ring that fills smoothly to `progress` (0..1). Turns amber when full. */
export function ProgressRing({
  size,
  stroke,
  progress,
  children,
}: {
  size: number;
  stroke: number;
  progress: number; // 0..1
  children?: ReactNode;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const done = p >= 1;
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) {
      v.setValue(p);
      return;
    }
    const a = Animated.timing(v, { toValue: p, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [v, p, reduce]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.brandTint} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={done ? c.sun : c.brand}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          opacity={p > 0 ? 1 : 0}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })}
        />
      </Svg>
      {children}
    </View>
  );
}

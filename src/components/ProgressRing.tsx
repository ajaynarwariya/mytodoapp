import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useReducedMotion } from '../lib/motion';
import { useTheme } from '../theme/useTheme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * A ring that sweeps smoothly to `progress` (0..1): a glowing gradient arc with a bright dot leading it,
 * fine tick marks on bigger rings, a little pop when the value goes up, and a soft pulse once it is full.
 */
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
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const done = p >= 1;
  const [v] = useState(() => new Animated.Value(0)); // sweep, for the arc (JS driver)
  const [spin] = useState(() => new Animated.Value(0)); // same sweep for the leading dot (native driver)
  const [pop] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(0));
  const last = useRef(p);

  // Sweep to the new value.
  useEffect(() => {
    if (reduce) {
      v.setValue(p);
      spin.setValue(p);
      return;
    }
    const cfg = { toValue: p, duration: 1000, easing: Easing.out(Easing.cubic) };
    const a = Animated.parallel([Animated.timing(v, { ...cfg, useNativeDriver: false }), Animated.timing(spin, { ...cfg, useNativeDriver: true })]);
    a.start();
    return () => a.stop();
  }, [v, spin, p, reduce]);

  // A little pop when it goes up (a glass added, steps counted).
  useEffect(() => {
    const went = p > last.current;
    last.current = p;
    if (reduce || !went) return;
    pop.setValue(1.06);
    const a = Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [p, pop, reduce]);

  // Soft pulse around the ring once the goal is reached.
  useEffect(() => {
    if (!done || reduce) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(0);
    };
  }, [done, reduce, pulse]);

  const from = done ? c.sun : c.brand;
  const ticks = size >= 100 ? 48 : 0;
  const dot = Math.max(4, stroke * 0.5);

  return (
    <Animated.View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
      {done ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: stroke / 2,
            borderColor: c.sun,
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.18] }) }],
          }}
        />
      ) : null}
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id={`ring${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} stopOpacity={0.55} />
            <Stop offset="1" stopColor={from} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.brandTint} strokeWidth={stroke} fill="none" />
        {ticks ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={c.muted}
            strokeOpacity={0.25}
            strokeWidth={stroke * 0.35}
            strokeDasharray={`1 ${circ / ticks - 1}`}
            fill="none"
          />
        ) : null}
        {/* Soft glow under the arc */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={from}
          strokeOpacity={0.22}
          strokeWidth={stroke * 1.7}
          strokeLinecap="round"
          fill="none"
          opacity={p > 0 ? 1 : 0}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })}
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#ring${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          opacity={p > 0 ? 1 : 0}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })}
        />
      </Svg>
      {/* The bright dot that leads the arc */}
      {p > 0 && p < 1 ? (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}
        >
          <View
            style={{
              position: 'absolute',
              top: stroke / 2 - dot / 2,
              left: size / 2 - dot / 2,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: '#ffffff',
              opacity: 0.95,
            }}
          />
        </Animated.View>
      ) : null}
      {children}
    </Animated.View>
  );
}

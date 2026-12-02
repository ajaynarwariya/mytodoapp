import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '../lib/motion';

/** Fades and rises into place once, after `delay` ms. */
export function Appear({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) {
      v.setValue(1);
      return;
    }
    const a = Animated.timing(v, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, reduce]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Gently floats up and down forever. */
export function Float({ children, distance = 5, duration = 1800 }: { children: ReactNode; distance?: number; duration?: number }) {
  const reduce = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, duration, reduce]);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) }] }}>{children}</Animated.View>;
}

/** Plays a little bounce every time `trigger` changes (e.g. a count going up). */
export function Bounce({ children, trigger }: { children: ReactNode; trigger: number | string }) {
  const reduce = useReducedMotion();
  const [v] = useState(() => new Animated.Value(1));
  const shown = useRef(trigger);
  useEffect(() => {
    // Not on first show, only when the value changes afterwards.
    if (reduce || trigger === shown.current) return;
    shown.current = trigger;
    v.setValue(1.28);
    const a = Animated.spring(v, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [trigger, reduce, v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

const CONFETTI_COLORS = ['#6b5cff', '#22c3ff', '#ff9d1c', '#ff6b9c', '#4be3a6', '#ffd84a'];

/** A burst of confetti over its parent each time `run` goes up. Draws nothing until then. */
export function Confetti({ run, count = 28 }: { run: number; count?: number }) {
  const reduce = useReducedMotion();
  if (!run || reduce) return null;
  return <ConfettiBurst key={run} count={count} />;
}

function ConfettiBurst({ count }: { count: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      v: new Animated.Value(0),
      x: (Math.random() - 0.5) * 320,
      lift: 80 + Math.random() * 120,
      fall: 160 + Math.random() * 160,
      spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      w: 6 + Math.random() * 6,
      round: Math.random() > 0.6,
      delay: Math.random() * 120,
    })),
  );
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const a = Animated.parallel(
      pieces.map((p) => Animated.timing(p.v, { toValue: 1, duration: 1500, delay: p.delay, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    );
    a.start(() => setGone(true));
    return () => a.stop();
  }, [pieces]);
  if (gone) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: '50%',
            top: '45%',
            width: p.w,
            height: p.round ? p.w : p.w * 1.8,
            borderRadius: p.round ? p.w : 2,
            backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] }) },
              { translateY: p.v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -p.lift, p.fall] }) },
              { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** A water drop that falls into place and splashes, each time `run` goes up. */
export function DropFall({ run, color }: { run: number; color: string }) {
  const reduce = useReducedMotion();
  if (!run || reduce) return null;
  return <Drop key={run} color={color} />;
}

function Drop({ color }: { color: string }) {
  const [v] = useState(() => new Animated.Value(0));
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 650, easing: Easing.in(Easing.quad), useNativeDriver: true });
    a.start(() => setGone(true));
    return () => a.stop();
  }, [v]);
  if (gone) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
      <Animated.View
        style={{
          width: 18,
          height: 18,
          marginTop: 4,
          backgroundColor: color,
          borderTopLeftRadius: 9,
          borderBottomLeftRadius: 9,
          borderBottomRightRadius: 9,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 40] }) },
            { rotate: '45deg' },
            { scale: v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0.2] }) },
          ],
          opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
        }}
      />
    </View>
  );
}

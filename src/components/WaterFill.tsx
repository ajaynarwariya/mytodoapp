import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useReducedMotion } from '../lib/motion';
import { useTheme } from '../theme/useTheme';

const WATER_LIGHT = '#7fd8ff';
const WATER_TOP = '#3cc0ff';
const WATER_DEEP = '#1565e8';

/** One wave band, twice as wide as the glass so it can slide sideways forever. */
function wavePath(w: number, h: number, amp: number) {
  const half = w / 2; // one full wave every `half`
  let d = `M0 ${amp}`;
  for (let x = 0; x < w * 2; x += half) {
    d += ` Q${x + half / 4} ${0} ${x + half / 2} ${amp} T${x + half} ${amp}`;
  }
  return `${d} V${h} H0 Z`;
}

/**
 * A round glass that fills with water up to `progress` (0..1): two waves slide in opposite directions,
 * the level rises smoothly (with a slosh) when a glass is added, and bubbles drift up.
 */
export function WaterFill({ size, progress, children }: { size: number; progress: number; children?: ReactNode }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const p = Math.max(0, Math.min(1, progress));
  const border = Math.max(3, size * 0.035);
  const inner = size - border * 2;
  const amp = Math.max(4, inner * 0.05);

  const [level] = useState(() => new Animated.Value(0));
  const [waveA] = useState(() => new Animated.Value(0));
  const [waveB] = useState(() => new Animated.Value(0));
  const [bubbles] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const prev = useRef(0);

  // Rise (or fall) to the new level; a springy slosh when water is added.
  useEffect(() => {
    const up = p > prev.current;
    prev.current = p;
    if (reduce) {
      level.setValue(p);
      return;
    }
    const a = up
      ? Animated.spring(level, { toValue: p, friction: 5, tension: 30, useNativeDriver: true })
      : Animated.timing(level, { toValue: p, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [p, level, reduce]);

  // Waves slide forever; bubbles rise one after another.
  useEffect(() => {
    if (reduce) return;
    const slide = (v: Animated.Value, ms: number) =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    const loops = [
      slide(waveA, 2600),
      slide(waveB, 4200),
      ...bubbles.map((b, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 900),
            Animated.timing(b, { toValue: 1, duration: 2600, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(b, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ),
      ),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduce, waveA, waveB, bubbles]);

  // Water surface: at 0 the wave crest sits just below the bottom, at 1 just above the top.
  const surfaceY = level.interpolate({ inputRange: [0, 1], outputRange: [inner + amp, -amp * 2] });
  const d = wavePath(inner, inner + amp * 4, amp);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={[
          styles.glass,
          { width: size, height: size, borderRadius: size / 2, borderWidth: border, borderColor: c.brandTint, backgroundColor: c.surface },
        ]}
      >
        {p > 0 ? (
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: surfaceY }] }]}>
            {/* Back wave, lighter, moving right */}
            <Animated.View
              style={{
                position: 'absolute',
                top: -amp * 0.6,
                left: 0,
                transform: [{ translateX: waveB.interpolate({ inputRange: [0, 1], outputRange: [-inner / 2, 0] }) }],
              }}
            >
              <Svg width={inner * 2} height={inner + amp * 4}>
                <Path d={d} fill={WATER_LIGHT} opacity={0.45} />
              </Svg>
            </Animated.View>
            {/* Front wave, moving left */}
            <Animated.View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                transform: [{ translateX: waveA.interpolate({ inputRange: [0, 1], outputRange: [0, -inner / 2] }) }],
              }}
            >
              <Svg width={inner * 2} height={inner + amp * 4}>
                <Defs>
                  <LinearGradient id={`water${gid}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={WATER_TOP} stopOpacity={0.95} />
                    <Stop offset="1" stopColor={WATER_DEEP} stopOpacity={0.95} />
                  </LinearGradient>
                </Defs>
                <Path d={d} fill={`url(#water${gid})`} />
              </Svg>
            </Animated.View>
            {/* Bubbles rising inside the water */}
            {!reduce
              ? bubbles.map((b, i) => {
                  const s = inner * (0.035 + i * 0.012);
                  return (
                    <Animated.View
                      key={i}
                      style={{
                        position: 'absolute',
                        left: inner * (0.3 + i * 0.2),
                        top: inner * 0.55,
                        width: s,
                        height: s,
                        borderRadius: s,
                        borderWidth: 1.5,
                        borderColor: 'rgba(255,255,255,0.7)',
                        opacity: b.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 0.9, 0.6, 0] }),
                        transform: [{ translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -inner * 0.45] }) }],
                      }}
                    />
                  );
                })
              : null}
          </Animated.View>
        ) : null}
        {/* Glass shine */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: inner * 0.1,
            left: inner * 0.16,
            width: inner * 0.12,
            height: inner * 0.3,
            borderRadius: inner,
            backgroundColor: 'rgba(255,255,255,0.1)',
            transform: [{ rotate: '25deg' }],
          }}
        />
      </View>
      {/* A soft backing keeps the number easy to read over the water */}
      <View style={[styles.label, { backgroundColor: c.card + 'cc' }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  glass: { position: 'absolute', overflow: 'hidden' },
  label: { alignItems: 'center', justifyContent: 'center', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
});

import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../lib/motion';
import type { SkyPhase } from '../lib/sky';
import { radius } from '../theme/tokens';

const SKIES: Record<SkyPhase, { top: string; bottom: string; hillBack: string; hillFront: string; light: boolean }> = {
  dawn: { top: '#ffc9a3', bottom: '#b8a9ff', hillBack: '#8f7cf0', hillFront: '#6b5cff', light: false },
  day: { top: '#8fd3ff', bottom: '#e4e0ff', hillBack: '#9d90ff', hillFront: '#6b5cff', light: false },
  dusk: { top: '#4b3be0', bottom: '#ff9d7a', hillBack: '#3a2aa8', hillFront: '#24186e', light: true },
  night: { top: '#0b1030', bottom: '#2a1c6e', hillBack: '#1d1650', hillFront: '#120d36', light: true },
};

/** True when text on this sky should be white. */
export function skyIsDark(phase: SkyPhase) {
  return SKIES[phase].light;
}

/**
 * The Today header: a sky that follows your day. The sun travels from wake-up (left) to bedtime (right);
 * at night the moon does the same and stars twinkle. Clouds drift slowly.
 */
export function DaySky({ phase, progress, height = 250, children }: { phase: SkyPhase; progress: number; height?: number; children?: ReactNode }) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const sky = SKIES[phase];
  const night = phase === 'night';
  // Sun/moon path: a gentle arc across the card.
  const x0 = 28;
  const x1 = width - 28;
  // The arc stays below the greeting so text never sits on the sun or moon.
  const yBase = height - 40;
  const cy = height - 150;
  const t = Math.min(1, Math.max(0, progress));
  const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (width / 2) + t * t * x1;
  const by = (1 - t) * (1 - t) * yBase + 2 * (1 - t) * t * cy + t * t * yBase;

  return (
    <View style={[styles.wrap, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="skyBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={sky.top} />
                <Stop offset="1" stopColor={sky.bottom} />
              </LinearGradient>
            </Defs>
            <Path d={`M0 0H${width}V${height}H0Z`} fill="url(#skyBg)" />
            <Path
              d={`M${x0} ${yBase} Q${width / 2} ${cy} ${x1} ${yBase}`}
              fill="none"
              stroke={sky.light ? '#ffffff' : '#16163a'}
              strokeOpacity={0.18}
              strokeWidth={2}
              strokeDasharray="4 7"
            />
          </Svg>
          {night ? <Stars width={width} height={height} animate={!reduce} /> : null}
          <Glow x={bx} y={by} night={night} animate={!reduce} />
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {/* The gradient lives in this Svg: Android can't use one defined in another Svg (the sun showed black). */}
            <Defs>
              <RadialGradient id="sunBody" cx="35%" cy="35%" r="70%">
                <Stop offset="0" stopColor={night ? '#ffffff' : '#fff6c2'} />
                <Stop offset="1" stopColor={night ? '#d9dcf5' : '#ffb21f'} />
              </RadialGradient>
              {night ? (
                <Mask id="moonCut">
                  <Rect x={bx - 20} y={by - 20} width={40} height={40} fill="#fff" />
                  <Circle cx={bx + 7} cy={by - 5} r={13} fill="#000" />
                </Mask>
              ) : null}
            </Defs>
            {night ? (
              <>
                <Circle cx={bx} cy={by} r={15} fill="url(#sunBody)" mask="url(#moonCut)" />
              </>
            ) : (
              <Circle cx={bx} cy={by} r={16} fill="url(#sunBody)" />
            )}
            <Path
              d={`M0 ${height - 34} C${width * 0.2} ${height - 70} ${width * 0.42} ${height - 40} ${width * 0.6} ${height - 58} S${width * 0.9} ${height - 60} ${width} ${height - 44} V${height} H0Z`}
              fill={sky.hillBack}
            />
            <Path
              d={`M0 ${height - 18} C${width * 0.25} ${height - 40} ${width * 0.5} ${height - 10} ${width * 0.72} ${height - 30} S${width * 0.95} ${height - 28} ${width} ${height - 20} V${height} H0Z`}
              fill={sky.hillFront}
            />
          </Svg>
          {!night ? <Clouds width={width} height={height} animate={!reduce} dark={sky.light} /> : null}
        </>
      ) : null}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

function Glow({ x, y, night, animate }: { x: number; y: number; night: boolean; animate: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!animate) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, animate]);
  const size = night ? 70 : 92;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.12] }) }],
      }}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="skyGlowG" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={night ? '#fff7d6' : '#fff1a8'} stopOpacity="0.75" />
            <Stop offset="1" stopColor={night ? '#fff7d6' : '#ffd36b'} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#skyGlowG)" />
      </Svg>
    </Animated.View>
  );
}

function Cloud({ w, color }: { w: number; color: string }) {
  const h = w * 0.5;
  return (
    <Svg width={w} height={h} viewBox="0 0 100 50">
      <Path d="M18 46C8 46 2 40 2 33C2 25 9 20 17 21C19 11 28 5 38 7C45 1 58 1 65 9C75 7 85 14 85 24C93 25 98 30 98 37C98 43 93 46 86 46Z" fill={color} />
    </Svg>
  );
}

function Clouds({ width, height, animate, dark }: { width: number; height: number; animate: boolean; dark: boolean }) {
  const [a] = useState(() => new Animated.Value(0));
  const [b] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!animate) return;
    const run = (v: Animated.Value, d: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      );
    const la = run(a, 9000);
    const lb = run(b, 12000);
    la.start();
    lb.start();
    return () => {
      la.stop();
      lb.stop();
    };
  }, [a, b, animate]);
  const color = dark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.85)';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={{ position: 'absolute', top: height - 120, left: width * 0.56, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, 34] }) }] }}>
        <Cloud w={64} color={color} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', top: height - 92, left: width * 0.1, transform: [{ translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) }] }}>
        <Cloud w={46} color={color} />
      </Animated.View>
    </View>
  );
}

const STAR_SPOTS = [
  [0.08, 0.2], [0.2, 0.42], [0.33, 0.12], [0.45, 0.3], [0.58, 0.16], [0.7, 0.38], [0.82, 0.1], [0.92, 0.3], [0.26, 0.6], [0.64, 0.58],
];

function Stars({ width, height, animate }: { width: number; height: number; animate: boolean }) {
  const [vals] = useState(() => STAR_SPOTS.map(() => new Animated.Value(Math.random())));
  useEffect(() => {
    if (!animate) return;
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 900 + i * 170, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.2, duration: 900 + i * 170, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals, animate]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STAR_SPOTS.map(([x, y], i) => (
        <Animated.View
          key={i}
          style={{ position: 'absolute', left: x * width, top: y * height, width: i % 3 ? 3 : 4, height: i % 3 ? 3 : 4, borderRadius: 2, backgroundColor: '#fff', opacity: vals[i] }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  content: { flex: 1, padding: 16 },
});

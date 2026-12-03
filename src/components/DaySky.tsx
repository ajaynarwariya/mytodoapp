import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useReducedMotion } from '../lib/motion';
import type { SkyPhase } from '../lib/sky';
import { radius } from '../theme/tokens';

interface Look {
  /** Sky from the top of the card down to the horizon. */
  sky: [string, string, string];
  /** Warm light low on the horizon behind the sun. */
  haze: string;
  hazeOpacity: number;
  sun: [string, string];
  glow: string;
  /** Mountains far to near: the far ones fade into the sky like real air does. */
  far: string;
  mid: string;
  near: string;
  trees: string;
  cloudTop: string;
  cloudBottom: string;
  cloudOpacity: number;
  /** White text on this sky. */
  light: boolean;
}

const LOOKS: Record<SkyPhase, Look> = {
  dawn: {
    sky: ['#7d8fd8', '#e7b3c4', '#ffd29a'],
    haze: '#ffb36b',
    hazeOpacity: 0.75,
    sun: ['#fff4d6', '#ff9f43'],
    glow: '#ffc27a',
    far: '#b7a2c8',
    mid: '#7f6f9e',
    near: '#4c4874',
    trees: '#34345a',
    cloudTop: '#fff1e6',
    cloudBottom: '#e9a7a8',
    cloudOpacity: 0.85,
    light: false,
  },
  day: {
    sky: ['#5aa9ec', '#9fd0f6', '#e3f2fc'],
    haze: '#ffffff',
    hazeOpacity: 0.45,
    sun: ['#fffdf2', '#ffd75e'],
    glow: '#fff3b8',
    far: '#a9c3dc',
    mid: '#7aa48e',
    near: '#467f55',
    trees: '#2e6140',
    cloudTop: '#ffffff',
    cloudBottom: '#d4e2f1',
    cloudOpacity: 0.95,
    light: false,
  },
  dusk: {
    sky: ['#26286b', '#8b4c95', '#ff9a58'],
    haze: '#ff7a3d',
    hazeOpacity: 0.8,
    sun: ['#ffe9b8', '#ff6a2b'],
    glow: '#ff9a52',
    far: '#6d4a87',
    mid: '#45326c',
    near: '#2a204c',
    trees: '#1b1537',
    cloudTop: '#ffc6a0',
    cloudBottom: '#8a4f86',
    cloudOpacity: 0.8,
    light: true,
  },
  night: {
    sky: ['#040920', '#0d1a42', '#1f2d5c'],
    haze: '#3a4f8f',
    hazeOpacity: 0.35,
    sun: ['#ffffff', '#d6dbf2'],
    glow: '#dfe6ff',
    far: '#1f2b54',
    mid: '#151f42',
    near: '#0d1531',
    trees: '#070d22',
    cloudTop: '#3b4877',
    cloudBottom: '#1a2348',
    cloudOpacity: 0.3,
    light: true,
  },
};

/** True when text on this sky should be white. */
export function skyIsDark(phase: SkyPhase) {
  return LOOKS[phase].light;
}

/** A natural-looking ridge line: a few sine waves of different sizes added together. */
function ridge(width: number, height: number, base: number, amp: number, seed: number, steps = 28) {
  let d = `M0 ${height}`;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const u = i / steps;
    const y =
      base -
      amp *
        (0.55 * Math.sin(u * 5.1 + seed) +
          0.3 * Math.sin(u * 11.7 + seed * 2.3) +
          0.15 * Math.sin(u * 23.3 + seed * 4.1));
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L${width} ${height} Z`;
}

function ridgeY(width: number, x: number, base: number, amp: number, seed: number) {
  const u = x / width;
  return base - amp * (0.55 * Math.sin(u * 5.1 + seed) + 0.3 * Math.sin(u * 11.7 + seed * 2.3) + 0.15 * Math.sin(u * 23.3 + seed * 4.1));
}

/** Pine trees standing on the nearest hill. */
function pines(width: number, base: number, amp: number, seed: number) {
  let d = '';
  const count = Math.round(width / 9);
  for (let i = 0; i < count; i++) {
    // Clumps of trees with gaps, like a real tree line.
    if (Math.sin(i * 0.9 + seed) + 0.6 * Math.sin(i * 2.7) < -0.5) continue;
    const x = (i + 0.5 * Math.sin(i * 3.1)) * (width / count);
    const h = 7 + 8 * Math.abs(Math.sin(i * 2.3 + 1));
    const w = h * 0.5;
    const y = ridgeY(width, x, base, amp, seed) + 2;
    d += `M${x.toFixed(1)} ${(y - h).toFixed(1)} L${(x + w / 2).toFixed(1)} ${y.toFixed(1)} L${(x - w / 2).toFixed(1)} ${y.toFixed(1)} Z `;
  }
  return d;
}

/**
 * The Today header: a sky that follows your day. The sun rises over the mountains at wake-up (left)
 * and sets behind them at bedtime (right); at night the moon does the same and the stars come out.
 */
export function DaySky({ phase, progress, height = 250, children }: { phase: SkyPhase; progress: number; height?: number; children?: ReactNode }) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const look = LOOKS[phase];
  const night = phase === 'night';
  const x0 = 20;
  const x1 = width - 20;
  // Low points sit behind the mountains, so the sun really rises and sets.
  const yBase = height - 46;
  const cy = height - 150;
  const t = Math.min(1, Math.max(0, progress));
  const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (width / 2) + t * t * x1;
  const by = (1 - t) * (1 - t) * yBase + 2 * (1 - t) * t * cy + t * t * yBase;
  const horizon = height - 62;

  return (
    <View style={[styles.wrap, { height }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="skyBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={look.sky[0]} />
                <Stop offset="0.55" stopColor={look.sky[1]} />
                <Stop offset="1" stopColor={look.sky[2]} />
              </LinearGradient>
              <RadialGradient id="skyHaze" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={look.haze} stopOpacity={look.hazeOpacity} />
                <Stop offset="1" stopColor={look.haze} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={width} height={height} fill="url(#skyBg)" />
            {/* Light scattered low in the sky around the sun. */}
            <Ellipse cx={night ? width / 2 : bx} cy={horizon} rx={width * 0.75} ry={70} fill="url(#skyHaze)" />
          </Svg>
          {night ? <Stars width={width} height={horizon} animate={!reduce} /> : null}
          <Glow x={bx} y={by} color={look.glow} night={night} animate={!reduce} />
          <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {/* Gradients live in the Svg that uses them: Android can't use one defined in another Svg. */}
            <Defs>
              <RadialGradient id="sunBody" cx="40%" cy="40%" r="65%">
                <Stop offset="0" stopColor={look.sun[0]} />
                <Stop offset="1" stopColor={look.sun[1]} />
              </RadialGradient>
              <LinearGradient id="mistFar" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={look.far} />
                <Stop offset="1" stopColor={look.sky[2]} stopOpacity="0.9" />
              </LinearGradient>
              <LinearGradient id="mistMid" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={look.mid} />
                <Stop offset="1" stopColor={look.far} />
              </LinearGradient>
              {night ? (
                <Mask id="moonCut">
                  <Rect x={bx - 20} y={by - 20} width={40} height={40} fill="#fff" />
                  <Circle cx={bx + 7} cy={by - 5} r={13} fill="#000" />
                </Mask>
              ) : null}
            </Defs>
            {night ? (
              <G mask="url(#moonCut)">
                <Circle cx={bx} cy={by} r={15} fill="url(#sunBody)" />
                <Circle cx={bx - 6} cy={by + 4} r={2.6} fill="#c3c9e6" opacity={0.7} />
                <Circle cx={bx - 2} cy={by - 6} r={1.8} fill="#c3c9e6" opacity={0.6} />
              </G>
            ) : (
              <Circle cx={bx} cy={by} r={14} fill="url(#sunBody)" />
            )}
            <Path d={ridge(width, height, height - 70, 16, 0.6)} fill="url(#mistFar)" />
            <Path d={ridge(width, height, height - 46, 12, 2.4)} fill="url(#mistMid)" />
            <Path d={ridge(width, height, height - 22, 8, 4.2)} fill={look.near} />
            <Path d={pines(width, height - 22, 8, 4.2)} fill={look.trees} />
          </Svg>
          {!night && !reduce ? <Birds width={width} height={height} color={look.light ? '#2a1d4a' : '#33415c'} /> : null}
          <Clouds width={width} height={height} animate={!reduce} look={look} />
        </>
      ) : null}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

function Glow({ x, y, color, night, animate }: { x: number; y: number; color: string; night: boolean; animate: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!animate) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, animate]);
  const size = night ? 90 : 150;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] }) }],
      }}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="skyGlowG" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity="0.9" />
            <Stop offset="0.25" stopColor={color} stopOpacity="0.45" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#skyGlowG)" />
      </Svg>
    </Animated.View>
  );
}

/** A puffy cumulus cloud: lit from above, shaded underneath, with a flat base. */
function Cloud({ w, id, look }: { w: number; id: string; look: Look }) {
  const h = w * 0.55;
  return (
    <Svg width={w} height={h} viewBox="0 0 120 66">
      <Defs>
        <LinearGradient id={id} x1="0" y1="8" x2="0" y2="62" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={look.cloudTop} />
          <Stop offset="0.6" stopColor={look.cloudTop} />
          <Stop offset="1" stopColor={look.cloudBottom} />
        </LinearGradient>
      </Defs>
      <G fill={`url(#${id})`} opacity={look.cloudOpacity}>
        <Circle cx={34} cy={42} r={16} />
        <Circle cx={56} cy={30} r={22} />
        <Circle cx={80} cy={36} r={18} />
        <Circle cx={98} cy={46} r={12} />
        <Circle cx={18} cy={50} r={10} />
        <Rect x={16} y={46} width={90} height={16} rx={8} />
      </G>
    </Svg>
  );
}

const CLOUDS = [
  { w: 78, top: 0.56, start: 0.62, secs: 150 },
  { w: 50, top: 0.64, start: 0.1, secs: 200 },
  { w: 36, top: 0.6, start: 0.38, secs: 260 },
];

/** Clouds drift slowly across the sky from left to right and come round again. */
function Clouds({ width, height, animate, look }: { width: number; height: number; animate: boolean; look: Look }) {
  const [vals] = useState(() => CLOUDS.map((c) => new Animated.Value(c.start)));
  useEffect(() => {
    if (!animate) return;
    const loops = vals.map((v, i) => {
      const d = CLOUDS[i].secs * 1000;
      return Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: d * (1 - CLOUDS[i].start), easing: Easing.linear, useNativeDriver: true }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
            Animated.timing(v, { toValue: 1, duration: d, easing: Easing.linear, useNativeDriver: true }),
          ]),
        ),
      ]);
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals, animate]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {CLOUDS.map((c, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: c.top * height,
            left: 0,
            transform: [{ translateX: vals[i].interpolate({ inputRange: [0, 1], outputRange: [-c.w, width] }) }],
          }}
        >
          <Cloud w={c.w} id={`cloudShade${i}`} look={look} />
        </Animated.View>
      ))}
    </View>
  );
}

/** A small flock far away, gliding across now and then with slow wing beats. */
function Birds({ width, height, color }: { width: number; height: number; color: string }) {
  const [x] = useState(() => new Animated.Value(0));
  const [flap] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const across = Animated.loop(
      Animated.sequence([
        Animated.timing(x, { toValue: 1, duration: 26000, easing: Easing.linear, useNativeDriver: true }),
        Animated.delay(14000),
        Animated.timing(x, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    const wings = Animated.loop(
      Animated.sequence([
        Animated.timing(flap, { toValue: 1, duration: 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(flap, { toValue: 0, duration: 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    across.start();
    wings.start();
    return () => {
      across.stop();
      wings.stop();
    };
  }, [x, flap]);
  const bird = 'M0 4 Q3 0 6 4 Q9 0 12 4';
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: height * 0.42,
        left: 0,
        transform: [
          { translateX: x.interpolate({ inputRange: [0, 1], outputRange: [width + 10, -60] }) },
          { translateY: x.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -10, 4] }) },
        ],
      }}
    >
      <Animated.View style={{ transform: [{ scaleY: flap.interpolate({ inputRange: [0, 1], outputRange: [1, -0.4] }) }] }}>
        <Svg width={44} height={22} viewBox="0 0 44 22">
          <G stroke={color} strokeWidth={1.3} fill="none" strokeLinecap="round" opacity={0.7}>
            <Path d={bird} transform="translate(0 6)" />
            <Path d={bird} transform="translate(16 0) scale(0.8)" />
            <Path d={bird} transform="translate(30 10) scale(0.7)" />
          </G>
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

// Fixed star map (x, y as a share of the sky, size), so the sky looks the same every night.
const STARS: [number, number, number][] = Array.from({ length: 46 }, (_, i) => {
  const r = (n: number) => {
    const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  return [r(1), r(2) * 0.95, r(3) < 0.15 ? 2.4 : r(3) < 0.5 ? 1.6 : 1.1];
});

function Stars({ width, height, animate }: { width: number; height: number; animate: boolean }) {
  const twinkle = STARS.map((_, i) => i).filter((i) => i % 4 === 0);
  const [vals] = useState(() => twinkle.map(() => new Animated.Value(Math.random())));
  useEffect(() => {
    if (!animate) return;
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 1100 + i * 230, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.25, duration: 1100 + i * 230, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals, animate]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {STARS.map(([x, y, s], i) =>
          i % 4 === 0 ? null : <Circle key={i} cx={x * width} cy={y * height} r={s / 2} fill="#ffffff" opacity={0.35 + (s / 2.4) * 0.5} />,
        )}
      </Svg>
      {twinkle.map((i, k) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: STARS[i][0] * width,
            top: STARS[i][1] * height,
            width: 3,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: '#fff',
            opacity: vals[k],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  content: { flex: 1, padding: 16 },
});

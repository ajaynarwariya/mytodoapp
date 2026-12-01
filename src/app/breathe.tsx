import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { Button, Screen, T } from '../components/ui';
import { useTheme } from '../theme/useTheme';

// Box breathing: in 4, hold 4, out 4, hold 4. Four rounds ≈ 1 minute.
const STEPS = [
  { label: 'Breathe in', scale: 1 },
  { label: 'Hold', scale: 1 },
  { label: 'Breathe out', scale: 0.55 },
  { label: 'Hold', scale: 0.55 },
] as const;
const STEP_MS = 4000;
const ROUNDS = 4;

export default function Breathe() {
  const { c } = useTheme();
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [size] = useState(() => new Animated.Value(0.55));
  const reduceMotion = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduceMotion.current = v));
  }, []);

  useEffect(() => {
    if (!running) return;
    const total = STEPS.length * ROUNDS;
    let i = 0;
    const tick = () => {
      if (i >= total) {
        setRunning(false);
        setDone(true);
        return;
      }
      const s = STEPS[i % STEPS.length];
      setStep(i % STEPS.length);
      if (reduceMotion.current) size.setValue(s.scale);
      else Animated.timing(size, { toValue: s.scale, duration: STEP_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
      i++;
    };
    tick();
    const id = setInterval(tick, STEP_MS);
    return () => clearInterval(id);
  }, [running, size]);

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Breathe
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <View style={styles.center}>
        <Animated.View style={[styles.circle, { backgroundColor: c.brandTint, borderColor: c.brand, transform: [{ scale: size }] }]} />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.labelWrap}>
            <T v="title" accessibilityLiveRegion="polite">
              {running ? STEPS[step].label : done ? 'Well done 🌿' : 'Ready'}
            </T>
          </View>
        </View>
      </View>
      <T v="body" color={c.muted} style={{ textAlign: 'center' }}>
        {running ? 'Follow the circle. 4 seconds each.' : 'Sit comfortably. In through the nose, out through the mouth. About one minute.'}
      </T>
      <Button
        label={running ? 'Stop' : done ? 'Again' : 'Start'}
        kind={running ? 'outline' : 'primary'}
        onPress={() => {
          setDone(false);
          setRunning(!running);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { height: 300, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 260, height: 260, borderRadius: 130, borderWidth: 2 },
  labelWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

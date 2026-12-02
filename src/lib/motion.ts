import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// "Remove animations" / "Reduce motion" in the phone's accessibility settings.
// When it is on, Aysa shows everything without movement.
let reduced = false;
const listeners = new Set<() => void>();
let started = false;

function start() {
  if (started) return;
  started = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((v) => {
      reduced = v;
      listeners.forEach((l) => l());
    })
    .catch(() => {});
  AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
    reduced = v;
    listeners.forEach((l) => l());
  });
}

function subscribe(l: () => void) {
  start();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => reduced, () => false);
}

/** Same as the hook, for code outside components. */
export function isReducedMotion(): boolean {
  start();
  return reduced;
}

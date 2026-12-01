import * as LocalAuthentication from 'expo-local-authentication';
import { Lock } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Button, T } from './ui';
import { useAysa } from '../store/useAysa';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Lock again if Aysa was in the background longer than this. */
const RELOCK_AFTER_MS = 60_000;

/** True if the phone has a fingerprint, face or screen lock that can protect Aysa. */
export async function canUseAppLock(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

export async function confirmIdentity(reason: string): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Cancel' });
  return r.success;
}

/** Covers the whole app until the user unlocks with fingerprint, face or phone PIN. */
export function AppLock() {
  const { c } = useTheme();
  const enabled = useAysa((s) => s.settings.appLock);
  const [locked, setLocked] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (await confirmIdentity('Unlock Aysa')) setLocked(false);
    } finally {
      setBusy(false);
    }
  }, [busy]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') leftAt.current = Date.now();
      if (s === 'active' && enabled && leftAt.current && Date.now() - leftAt.current > RELOCK_AFTER_MS) {
        setLocked(true);
      }
    });
    return () => sub.remove();
  }, [enabled]);

  // Ask for the fingerprint straight away when locked (after the screen has drawn).
  useEffect(() => {
    if (!locked || !enabled) return;
    const id = setTimeout(unlock, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, enabled]);

  if (!enabled || !locked) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: c.surface }]} accessibilityViewIsModal>
      <Lock color={c.brand} size={40} strokeWidth={1.75} />
      <T v="display">Aysa is locked</T>
      <T v="body" color={c.muted} style={{ textAlign: 'center' }}>
        Use your fingerprint or phone PIN to open it.
      </T>
      <View style={{ alignSelf: 'stretch' }}>
        <Button label={busy ? 'Waiting…' : 'Unlock'} onPress={unlock} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: space[4], padding: space[8], zIndex: 100 },
});

import { router } from 'expo-router';
import { Circle, CircleCheck, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Screen, T } from '../components/ui';
import { AysaUsage } from '../../modules/aysa-usage';
import { AysaSms } from '../../modules/aysa-usage/sms';
import { askPermission } from '../lib/notifications';
import { phoneBrand, usePhoneStatus, type Brand } from '../lib/usePhone';
import { useAysa } from '../store/useAysa';
import { useMoney } from '../store/useMoney';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const brandName: Record<Brand, string> = {
  xiaomi: 'Xiaomi / Redmi / Poco',
  oneplus: 'OnePlus',
  samsung: 'Samsung',
  oppo: 'Oppo',
  realme: 'Realme',
  vivo: 'Vivo / iQOO',
  other: 'your phone',
};

/** Steps that Aysa cannot check by itself, per phone maker. */
const brandSteps: Record<Brand, string[]> = {
  xiaomi: [
    'Tap "Open autostart settings" below, find Aysa and turn Autostart ON.',
    'Open recent apps, long-press the Aysa card and tap the lock icon.',
  ],
  oneplus: [
    'Tap "Open autostart settings" below. Under Battery usage turn ON "Allow background activity" and "Allow auto launch".',
    'Open recent apps, tap the menu on the Aysa card and choose Lock.',
  ],
  samsung: [
    'Settings → Battery → Background usage limits: make sure Aysa is not in "Sleeping apps" or "Deep sleeping apps".',
  ],
  oppo: ['Tap "Open autostart settings" below and turn Auto launch ON for Aysa.', 'Lock Aysa in recent apps.'],
  realme: ['Tap "Open autostart settings" below and turn Auto launch ON for Aysa.', 'Lock Aysa in recent apps.'],
  vivo: ['Tap "Open autostart settings" below and allow Aysa to run in the background.', 'Lock Aysa in recent apps.'],
  other: ['Most phones need nothing more. If reminders stop, check the battery settings for Aysa.'],
};

export default function Setup() {
  const { c } = useTheme();
  const { status, refresh } = usePhoneStatus();
  const autostartDone = useAysa((s) => s.autostartDone);
  const setAutostartDone = useAysa((s) => s.setAutostartDone);
  const smsAutoAdd = useMoney((s) => s.smsAutoAdd);
  const smsOk = AysaSms.hasPermission();
  const brand = phoneBrand();
  const needsAutostart = brand !== 'other' && brand !== 'samsung';

  const turnOnNotifications = async () => {
    const ok = await askPermission();
    if (!ok) Linking.openSettings();
    refresh();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Is everything working?
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <T v="body" color={c.muted}>
        Android phones can stop apps in the background to save battery. These settings keep Aysa&apos;s reminders and
        tracking working. Detected phone: {brandName[brand]}.
      </T>

      <Card style={{ paddingVertical: 0 }}>
        <Step
          done={status?.notifications === 'granted'}
          title="Notifications"
          hint="So Aysa can remind you"
          action={<Button kind="outline" label="Turn on" onPress={turnOnNotifications} />}
        />
        <Step
          done={!!status?.usageAccess}
          title="Usage access"
          hint="For screen time, sleep tracking and eye rest"
          action={<Button kind="outline" label="Open" onPress={() => AysaUsage.openUsageAccessSettings()} />}
        />
        {smsAutoAdd && status?.native ? (
          <Step
            done={smsOk}
            title="Read bank SMS"
            hint="To add expenses automatically"
            action={
              <Button
                kind="outline"
                label="Allow"
                onPress={async () => {
                  await AysaSms.requestPermission();
                  refresh();
                }}
              />
            }
          />
        ) : null}
        <Step
          done={!!status?.batteryUnrestricted}
          title="No battery restriction"
          hint="So Android does not stop Aysa"
          action={<Button kind="outline" label="Allow" onPress={() => AysaUsage.openBatteryOptimization()} />}
          last={!needsAutostart}
        />
        {needsAutostart ? (
          <Step
            done={autostartDone}
            title="Autostart"
            hint="Phone can't report this. Tick it when done."
            action={
              <View style={{ gap: space[2] }}>
                <Button kind="outline" label="Open autostart settings" onPress={() => AysaUsage.openAutostartSettings()} />
                <Button kind="text" label={autostartDone ? 'Mark as not done' : 'I turned it on'} onPress={() => setAutostartDone(!autostartDone)} />
              </View>
            }
            last
          />
        ) : null}
      </Card>

      <Card style={{ gap: space[2] }}>
        <T v="title">Extra steps for {brandName[brand]}</T>
        {brandSteps[brand].map((s, i) => (
          <T key={i} v="body">
            {i + 1}. {s}
          </T>
        ))}
      </Card>

      <Button label="Done" onPress={() => router.back()} />
    </Screen>
  );
}

function Step({ done, title, hint, action, last }: { done: boolean; title: string; hint: string; action: ReactNode; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.step, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      {done ? <CircleCheck color={c.brand} size={24} strokeWidth={1.75} /> : <Circle color={c.muted} size={24} strokeWidth={1.75} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task">{title}</T>
        <T v="caption" color={done ? c.brand : c.muted}>
          {done ? 'Done' : hint}
        </T>
      </View>
      {done ? null : <View style={{ maxWidth: 190 }}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
});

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

/** Phones where the autostart switches live in Aysa's own app settings → Battery usage. */
const OPENS_APP_INFO: Brand[] = ['oneplus', 'oppo', 'realme'];

/** What to switch on, shown inside the Autostart step. */
const autostartHow: Record<Brand, string> = {
  xiaomi: 'Opens the Autostart list. Find Aysa and turn it ON.',
  oneplus: 'Opens Aysa’s settings. Tap Battery usage and choose “Allow background activity”. If you also see “Allow auto launch”, turn it ON (newer phones don’t have it).',
  oppo: 'Opens Aysa’s settings. Tap Battery usage and choose “Allow background activity”. If you also see “Allow auto launch”, turn it ON (newer phones don’t have it).',
  realme: 'Opens Aysa’s settings. Tap Battery usage and choose “Allow background activity”. If you also see “Allow auto launch”, turn it ON (newer phones don’t have it).',
  vivo: 'Opens the background app list. Allow Aysa to run in the background.',
  samsung: '',
  other: '',
};

/** Extra steps Aysa cannot check by itself, per phone maker. Menu names can differ a little between versions. */
const brandSteps: Record<Brand, string[]> = {
  xiaomi: [
    'Open recent apps, long-press the Aysa card and tap the lock icon.',
    'If reminders still stop: Settings → Apps → Aysa → Battery saver → No restrictions.',
  ],
  oneplus: [
    'Can’t find Battery usage? Open Settings, search “background activity”, open Aysa and choose “Allow background activity”.',
    'Open recent apps, tap the ⋮ menu on the Aysa card and choose Lock.',
    'If reminders still stop: Settings → Battery → Battery optimization → ⋮ → Advanced optimization → turn OFF “Deep optimization”.',
    'OnePlus software updates can switch these back off. Check this screen again after an update.',
  ],
  samsung: [
    'Settings → Battery → Background usage limits: make sure Aysa is not in “Sleeping apps” or “Deep sleeping apps”.',
  ],
  oppo: ['Open recent apps, tap the ⋮ menu on the Aysa card and choose Lock.'],
  realme: ['Open recent apps, tap the ⋮ menu on the Aysa card and choose Lock.'],
  vivo: ['Open recent apps and lock the Aysa card.'],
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
            title={OPENS_APP_INFO.includes(brand) ? 'Background activity' : 'Autostart'}
            hint={autostartHow[brand]}
            below
            action={
              <View style={{ gap: space[2] }}>
                {!autostartDone ? (
                  <Button
                    kind="outline"
                    label={OPENS_APP_INFO.includes(brand) ? 'Open Aysa’s settings' : 'Open autostart settings'}
                    onPress={() => (OPENS_APP_INFO.includes(brand) ? AysaUsage.openAppInfo() : AysaUsage.openAutostartSettings())}
                  />
                ) : null}
                <Button kind="text" label={autostartDone ? 'Mark as not done' : 'I turned them on'} onPress={() => setAutostartDone(!autostartDone)} />
                {!autostartDone ? (
                  <T v="caption" color={c.muted}>
                    Android doesn’t let apps check this setting, so tap “I turned them on” when you’re done.
                  </T>
                ) : null}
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

function Step({
  done,
  title,
  hint,
  action,
  last,
  below,
}: {
  done: boolean;
  title: string;
  hint: string;
  action: ReactNode;
  last?: boolean;
  /** Put the buttons under the text, full width (for steps with longer instructions). */
  below?: boolean;
}) {
  const { c } = useTheme();
  const icon = done ? <CircleCheck color={c.brand} size={24} strokeWidth={1.75} /> : <Circle color={c.muted} size={24} strokeWidth={1.75} />;
  const text = (
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <T v="task">{title}</T>
      <T v="caption" color={done ? c.brand : c.muted}>
        {done ? 'Done' : hint}
      </T>
    </View>
  );
  if (below) {
    return (
      <View style={[{ paddingVertical: space[3], gap: space[3] }, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
        <View style={styles.stepTop}>
          {icon}
          {text}
        </View>
        <View style={{ paddingLeft: 24 + space[3] }}>{action}</View>
      </View>
    );
  }
  return (
    <View style={[styles.step, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      {icon}
      {text}
      {done ? null : <View style={{ maxWidth: 190 }}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  stepTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
});

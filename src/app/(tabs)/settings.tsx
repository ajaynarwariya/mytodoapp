import { router, useFocusEffect } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, Platform, Pressable, TextInput, View } from 'react-native';

import { GlassSizeChips, IntervalChips, RoutineFields } from '../../components/RoutineFields';
import { Button, Card, Chips, Row, Screen, SectionTitle, T, Toggle } from '../../components/ui';
import { askPermission, getPermission, sendTestReminder } from '../../lib/notifications';
import { useAysa, type ThemeChoice } from '../../store/useAysa';
import { radius, space, type } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function SettingsScreen() {
  const { c } = useTheme();
  const s = useAysa((st) => st.settings);
  const update = useAysa((st) => st.updateSettings);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');

  useFocusEffect(
    useCallback(() => {
      getPermission().then(setPerm);
    }, []),
  );

  const enableNotifications = async () => {
    const ok = await askPermission();
    if (!ok && Platform.OS !== 'web') Linking.openSettings();
    setPerm(await getPermission());
  };

  return (
    <Screen>
      <T v="display" accessibilityRole="header">
        Settings
      </T>

      <SectionTitle>You</SectionTitle>
      <Card>
        <T v="label" color={c.muted} nativeID="nameLabel">
          YOUR NAME
        </T>
        <TextInput
          accessibilityLabelledBy="nameLabel"
          value={s.name}
          onChangeText={(name) => update({ name: name.slice(0, 30) })}
          placeholder="What should Aysa call you?"
          placeholderTextColor={c.muted}
          style={[type.task, { color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3], marginTop: space[2] }]}
        />
      </Card>

      <SectionTitle>Daily routine</SectionTitle>
      <RoutineFields />

      <SectionTitle>Water reminders</SectionTitle>
      <Card style={{ gap: space[4] }}>
        <Row
          title="Remind me to drink"
          hint="Only if I haven't logged a glass for a while"
          right={<Toggle label="Water reminders" value={s.waterReminders} onChange={(waterReminders) => update({ waterReminders })} />}
          last
        />
        <View style={{ gap: space[2], opacity: s.waterReminders ? 1 : 0.5 }}>
          <T v="label" color={c.muted}>
            REMIND ME AFTER NO WATER FOR
          </T>
          <IntervalChips />
        </View>
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            MY GLASS SIZE
          </T>
          <GlassSizeChips />
        </View>
        {perm !== 'granted' ? (
          <View style={{ gap: space[2] }}>
            <T v="body" color={c.danger}>
              Notifications are off, so Aysa can’t remind you.
            </T>
            <Button label="Turn on notifications" onPress={enableNotifications} />
          </View>
        ) : (
          <Button kind="outline" label="Send a test reminder in 5 seconds" onPress={() => sendTestReminder()} />
        )}
      </Card>

      <SectionTitle>Sleep and eyes</SectionTitle>
      <Card style={{ gap: space[4] }}>
        <Row
          title="Bedtime reminder"
          hint="30 minutes before your bedtime"
          right={<Toggle label="Bedtime reminder" value={s.bedtimeReminder} onChange={(bedtimeReminder) => update({ bedtimeReminder })} />}
        />
        <Row
          title="Eye rest"
          hint="A nudge after long phone use (needs usage access)"
          right={<Toggle label="Eye rest" value={s.eyeRest} onChange={(eyeRest) => update({ eyeRest })} />}
          last
        />
        <View style={{ gap: space[2], opacity: s.eyeRest ? 1 : 0.5 }}>
          <T v="label" color={c.muted}>
            REMIND ME AFTER CONTINUOUS USE OF
          </T>
          <Chips
            options={[20, 30, 45, 60].map((m) => ({ label: `${m} min`, value: m }))}
            value={s.eyeRestMin}
            onChange={(eyeRestMin) => update({ eyeRestMin })}
          />
          <T v="caption" color={c.muted}>
            Android checks about every 15 minutes, so the nudge can come a little later.
          </T>
        </View>
      </Card>

      <Pressable accessibilityRole="button" onPress={() => router.push('/setup')}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <T v="task">Phone setup</T>
            <T v="caption" color={c.muted}>
              Permissions and battery settings that keep Aysa working
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      <SectionTitle>Appearance</SectionTitle>
      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted}>
          THEME
        </T>
        <Chips<ThemeChoice>
          options={[
            { label: 'Same as phone', value: 'system' },
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
          ]}
          value={s.theme}
          onChange={(theme) => update({ theme })}
        />
      </Card>

      <T v="caption" color={c.muted} style={{ textAlign: 'center' }}>
        Aysa · version 0.2 (phase 2) · Your data stays on this phone
      </T>
    </Screen>
  );
}

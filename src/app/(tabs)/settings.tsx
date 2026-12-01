import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Platform, TextInput, View } from 'react-native';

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
        Aysa · version 0.1 (phase 1) · Your data stays on this phone
      </T>
    </Screen>
  );
}

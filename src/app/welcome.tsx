import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Nova } from '../components/Nova';
import { GlassSizeChips, RoutineFields } from '../components/RoutineFields';
import { Button, Card, Screen, T } from '../components/ui';
import { askPermission } from '../lib/notifications';
import { useAysa } from '../store/useAysa';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export default function Welcome() {
  const { c } = useTheme();
  const name = useAysa((s) => s.settings.name);
  const update = useAysa((s) => s.updateSettings);
  const setOnboarded = useAysa((s) => s.setOnboarded);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setBusy(true);
    await askPermission().catch(() => false);
    setOnboarded();
  };

  return (
    <Screen>
      <View style={{ gap: space[2], alignItems: 'center' }}>
        <Nova size={148} mood="cheer" />
        <T v="display" accessibilityRole="header" style={{ fontSize: 44, lineHeight: 48 }}>
          Hi, I’m Nova
        </T>
        <T v="body" color={c.muted} style={{ textAlign: 'center' }}>
          Your Aysa buddy. I’ll remind you to drink water, sleep on time and put the phone down, and keep an eye on your
          money. Let’s set up your day.
        </T>
      </View>

      <Card>
        <T v="label" color={c.muted} nativeID="welcomeName">
          YOUR NAME
        </T>
        <TextInput
          accessibilityLabelledBy="welcomeName"
          value={name}
          onChangeText={(n) => update({ name: n.slice(0, 30) })}
          placeholder="e.g. Ajay"
          placeholderTextColor={c.muted}
          style={[type.task, { color: c.ink, borderColor: c.line, borderWidth: 1, borderRadius: radius.md, padding: space[3], marginTop: space[2] }]}
        />
      </Card>

      <RoutineFields />

      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted}>
          MY GLASS SIZE
        </T>
        <GlassSizeChips />
      </Card>

      <View style={{ gap: space[2] }}>
        <Button label={busy ? 'Starting…' : 'Start Aysa'} onPress={start} disabled={busy} />
        <T v="caption" color={c.muted} style={{ textAlign: 'center' }}>
          Next, your phone will ask to allow notifications. Tap Allow so Aysa can remind you.
        </T>
      </View>
    </Screen>
  );
}

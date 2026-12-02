import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Bounce, Confetti, DropFall } from './motion';

import { ProgressRing } from './ProgressRing';
import { Button, Card, T } from './ui';
import { formatTime } from '../lib/schedule';
import { useNextReminder } from '../lib/useReminderSync';
import { glassesToday } from '../lib/water';
import { useAysa } from '../store/useAysa';
import { space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Today's water: ring, count, +1 glass, next reminder. Used on Today and Water. */
export function WaterCard({ big = false }: { big?: boolean }) {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const addGlass = useAysa((s) => s.addGlass);
  const next = useNextReminder((s) => s.next);
  const [drops, setDrops] = useState(0);
  const [burst, setBurst] = useState(0);

  const count = glassesToday(water, settings).length;
  const goal = settings.waterGoal;
  const ml = count * settings.glassMl;
  const done = count >= goal;

  const status = done
    ? 'Goal reached. Well done! 🎉'
    : !settings.waterReminders
      ? 'Reminders are off'
      : next
        ? `Next reminder at ${formatTime(next)}`
        : 'Turn on notifications to get reminders';

  return (
    <Card style={big ? styles.bigCard : styles.card}>
      <View>
        <ProgressRing size={big ? 200 : 112} stroke={big ? 16 : 10} progress={count / goal}>
          <Bounce trigger={count}>
            <T v={big ? 'display' : 'stat'} style={{ textAlign: 'center' }}>
              {count}
            </T>
          </Bounce>
          <T v="caption" color={c.muted}>
            of {goal} glasses
          </T>
        </ProgressRing>
        <DropFall run={drops} color="#22c3ff" />
      </View>
      <View style={[styles.info, big && { alignItems: 'center' }]}>
        {!big ? <T v="title">Water</T> : null}
        <T v="body" color={c.muted} style={big ? { textAlign: 'center' } : undefined}>
          {ml >= 1000 ? `${(ml / 1000).toFixed(1)} L` : `${ml} ml`} today · {status}
        </T>
        <View style={big ? { alignSelf: 'stretch' } : undefined}>
          <Button
            label={big ? `Add a glass (${settings.glassMl} ml)` : 'Add a glass'}
            accessibilityLabel="Add a glass of water"
            icon={<Plus color={c.onBrand} size={20} strokeWidth={2} />}
            onPress={() => {
              addGlass();
              setDrops((n) => n + 1);
              if (count + 1 === goal) setBurst((n) => n + 1);
            }}
          />
        </View>
      </View>
      <Confetti run={burst} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space[4], flexWrap: 'wrap' },
  bigCard: { alignItems: 'center', gap: space[4], paddingVertical: space[6] },
  info: { flex: 1, minWidth: 160, gap: space[2] },
});

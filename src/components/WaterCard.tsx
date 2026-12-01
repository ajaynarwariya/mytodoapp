import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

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
      <ProgressRing size={big ? 200 : 112} stroke={big ? 16 : 10} progress={count / goal}>
        <T v={big ? 'display' : 'stat'}>{count}</T>
        <T v="caption" color={c.muted}>
          of {goal} glasses
        </T>
      </ProgressRing>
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
            onPress={() => addGlass()}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space[4], flexWrap: 'wrap' },
  bigCard: { alignItems: 'center', gap: space[4], paddingVertical: space[6] },
  info: { flex: 1, minWidth: 160, gap: space[2] },
});

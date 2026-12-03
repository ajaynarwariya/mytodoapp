import { BellOff, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Bounce, Confetti, DropFall } from './motion';

import { WaterFill } from './WaterFill';
import { Button, Card, T } from './ui';
import { snoozeWater } from '../lib/notifications';
import { formatTime } from '../lib/schedule';
import { useNextReminder } from '../lib/useReminderSync';
import { glassesToday } from '../lib/water';
import { useAysa } from '../store/useAysa';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Today's water: ring, count, +1 glass, next reminder. Used on Today and Water. */
export function WaterCard({ big = false }: { big?: boolean }) {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const addGlass = useAysa((s) => s.addGlass);
  const snoozeUntil = useAysa((s) => s.waterSnoozeUntil);
  const next = useNextReminder((s) => s.next);
  const [drops, setDrops] = useState(0);
  const [burst, setBurst] = useState(0);

  const count = glassesToday(water, settings).length;
  const goal = settings.waterGoal;
  const ml = count * settings.glassMl;
  const done = count >= goal;
  const snoozed = snoozeUntil > 0;

  // The snooze ends by itself: clear it at that moment so the card and reminders go back to normal.
  useEffect(() => {
    if (!snoozeUntil) return;
    const id = setTimeout(() => useAysa.getState().setWaterSnooze(0), Math.max(0, snoozeUntil - Date.now()));
    return () => clearTimeout(id);
  }, [snoozeUntil]);

  const status = done
    ? 'Goal reached. Well done! 🎉'
    : !settings.waterReminders
      ? 'Reminders are off'
      : snoozed
        ? `Reminders snoozed until ${formatTime(new Date(snoozeUntil))}`
        : next
        ? `Next reminder at ${formatTime(next)}`
        : 'Turn on notifications to get reminders';

  return (
    <Card style={big ? styles.bigCard : styles.card}>
      <View>
        <WaterFill size={big ? 200 : 116} progress={count / goal}>
          <Bounce trigger={count}>
            <T v={big ? 'display' : 'stat'} style={{ textAlign: 'center' }}>
              {count}
            </T>
          </Bounce>
          <T v="caption" color={c.muted}>
            of {goal} glasses
          </T>
        </WaterFill>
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
        {big && settings.waterReminders && !done ? (
          <View style={styles.snooze}>
            {snoozed ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Resume water reminders now"
                onPress={() => snoozeWater(0)}
                style={({ pressed }) => [styles.pill, { borderColor: c.line, opacity: pressed ? 0.6 : 1 }]}
              >
                <T v="label" color={c.brand}>
                  Resume reminders
                </T>
              </Pressable>
            ) : (
              <>
                <View style={styles.snoozeLabel}>
                  <BellOff color={c.muted} size={16} strokeWidth={1.75} />
                  <T v="caption" color={c.muted}>
                    Snooze
                  </T>
                </View>
                {[
                  [15, '15 min'],
                  [30, '30 min'],
                  [60, '1 hour'],
                ].map(([mins, label]) => (
                  <Pressable
                    key={mins}
                    accessibilityRole="button"
                    accessibilityLabel={`Snooze water reminders for ${label}`}
                    onPress={() => snoozeWater(mins as number)}
                    style={({ pressed }) => [styles.pill, { borderColor: c.line, backgroundColor: pressed ? c.brandTint : 'transparent' }]}
                  >
                    <T v="label" color={c.ink}>
                      {label}
                    </T>
                  </Pressable>
                ))}
              </>
            )}
          </View>
        ) : null}
      </View>
      <Confetti run={burst} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space[4], flexWrap: 'wrap' },
  bigCard: { alignItems: 'center', gap: space[4], paddingVertical: space[6] },
  info: { flex: 1, minWidth: 160, gap: space[2] },
  snooze: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], flexWrap: 'nowrap' },
  snoozeLabel: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 2 },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[3], minHeight: 40, justifyContent: 'center' },
});

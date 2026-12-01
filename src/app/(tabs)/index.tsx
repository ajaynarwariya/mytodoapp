import { Footprints, Moon, Pill, Smartphone, Sparkles } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, SectionTitle, T } from '../../components/ui';
import { WaterCard } from '../../components/WaterCard';
import { formatClock, greeting } from '../../lib/schedule';
import { tipFor } from '../../lib/tips';
import { glassesToday } from '../../lib/water';
import { useAysa } from '../../store/useAysa';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Today() {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const now = new Date();
  const count = glassesToday(water, settings, now).length;

  return (
    <Screen>
      <View>
        <T v="caption" color={c.muted}>
          {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </T>
        <T v="display" accessibilityRole="header">
          {greeting(now)}
          {settings.name ? `, ${settings.name}` : ''}
        </T>
      </View>

      <Card style={[styles.tip, { backgroundColor: c.brandTint, borderColor: c.brandTint }]}>
        <Sparkles color={c.brand} size={20} strokeWidth={1.75} />
        <T v="body" style={{ flex: 1 }}>
          {tipFor(now, { glasses: count, goal: settings.waterGoal, sleepTime: settings.sleepTime })}
        </T>
      </Card>

      <WaterCard />

      <SectionTitle>Coming next</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        <Soon
          icon={<Moon color={c.muted} size={22} strokeWidth={1.75} />}
          title="Sleep"
          hint={`Bedtime ${formatClock(settings.sleepTime)} · auto sleep tracking in phase 2`}
        />
        <Soon
          icon={<Smartphone color={c.muted} size={22} strokeWidth={1.75} />}
          title="Screen time & app limits"
          hint="Which apps you use, and strict blocking · phase 2–3"
        />
        <Soon
          icon={<Pill color={c.muted} size={22} strokeWidth={1.75} />}
          title="Medicine & meals"
          hint="Reminders with a Taken button · phase 4"
        />
        <Soon
          icon={<Footprints color={c.muted} size={22} strokeWidth={1.75} />}
          title="Steps"
          hint="Daily steps and stand-up nudges · phase 4"
          last
        />
      </Card>
    </Screen>
  );
}

function Soon({ icon, title, hint, last }: { icon: ReactNode; title: string; hint: string; last?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.soon, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <View style={[styles.soonIcon, { backgroundColor: c.surface }]}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task">{title}</T>
        <T v="caption" color={c.muted}>
          {hint}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  soon: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  soonIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});

import { router, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AysaUsage } from '../../../modules/aysa-usage';
import { DoctorSection, MealsSection, MedicineSection, StepsSection, WeightSection } from '../../components/HealthSections';
import { HEALTH_TAB_INFO } from '../../components/healthTabInfo';
import { MoodSection } from '../../components/PlanSections';
import { SleepCard } from '../../components/SleepCard';
import { SleepHistory } from '../../components/SleepHistory';
import { Card, Screen, SectionTitle, Segmented, T } from '../../components/ui';
import { RichChart } from '../../components/RichChart';
import { WaterCard } from '../../components/WaterCard';
import { cleanTabs, type HealthTab } from '../../lib/healthTabs';
import { formatTime } from '../../lib/schedule';
import { glassesToday, waterHistory } from '../../lib/water';
import { useAysa } from '../../store/useAysa';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Health() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ section?: HealthTab }>();
  const saved = useAysa((s) => s.settings.healthTabs);
  const tabs = cleanTabs(saved);
  const [picked, setPicked] = useState<HealthTab | undefined>(params.section);
  // A reminder tap opens the right section (adjust state while rendering, as React recommends).
  const [lastParam, setLastParam] = useState(params.section);
  if (params.section !== lastParam) {
    setLastParam(params.section);
    if (params.section) setPicked(params.section);
  }
  // A reminder can open a hidden section (e.g. Medicine); otherwise fall back to the first one shown.
  const section: HealthTab = picked && (tabs.includes(picked) || picked === params.section) ? picked : tabs[0];

  return (
    <Screen sticky={1}>
      <View style={styles.head}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Health
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Customise Health sections"
          hitSlop={8}
          onPress={() => router.push('/health-sections')}
          style={({ pressed }) => [styles.custom, { borderColor: c.line, backgroundColor: pressed ? c.brandTint : c.card }]}
        >
          <SlidersHorizontal color={c.ink} size={20} strokeWidth={1.75} />
        </Pressable>
      </View>
      <Segmented<HealthTab>
        options={tabs.map((t) => {
          const { label, Icon } = HEALTH_TAB_INFO[t];
          return { label, value: t, icon: (k: string) => <Icon color={k} size={20} strokeWidth={1.75} /> };
        })}
        value={section}
        onChange={setPicked}
      />
      {section === 'water' ? <WaterSection /> : null}
      {section === 'medicine' ? <MedicineSection /> : null}
      {section === 'meals' ? <MealsSection /> : null}
      {section === 'steps' ? <StepsSection /> : null}
      {section === 'weight' ? <WeightSection /> : null}
      {section === 'doctor' ? <DoctorSection /> : null}
      {section === 'sleep' ? (
        <>
          <SleepCard usageAccess={AysaUsage.hasUsageAccess()} history={false} />
          <SleepHistory />
        </>
      ) : null}
      {section === 'mood' ? <MoodSection /> : null}
    </Screen>
  );
}

function WaterSection() {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const removeGlass = useAysa((s) => s.removeGlass);
  const today = glassesToday(water, settings).slice().reverse();
  const history = waterHistory(water, settings, 60);

  return (
    <>
      <WaterCard big />

      <SectionTitle>Your water</SectionTitle>
      <RichChart
        data={history.map((d) => ({ key: d.key, day: d.day, value: d.count }))}
        goal={settings.waterGoal}
        unit="glasses"
      />

      <SectionTitle>Today’s glasses</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        {today.length === 0 ? (
          <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
            No glasses yet today. Tap “Add a glass” after you drink.
          </T>
        ) : (
          today.map((t, i) => (
            <View
              key={`${t}-${i}`}
              style={[styles.logRow, i < today.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}
            >
              <T v="task" style={{ flex: 1 }}>
                {formatTime(new Date(t))}
              </T>
              <T v="caption" color={c.muted}>
                {settings.glassMl} ml
              </T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove glass at ${formatTime(new Date(t))}`}
                onPress={() => removeGlass(t)}
                hitSlop={12}
                style={styles.del}
              >
                <Trash2 color={c.muted} size={18} strokeWidth={1.75} />
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  custom: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  track: { width: 20, height: 120, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52 },
  del: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});

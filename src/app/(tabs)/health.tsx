import { useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DoctorSection, MealsSection, MedicineSection, StepsSection, WeightSection } from '../../components/HealthSections';

import { Card, Screen, SectionTitle, T, Tabs } from '../../components/ui';
import { WaterCard } from '../../components/WaterCard';
import { formatTime } from '../../lib/schedule';
import { glassesToday, waterHistory } from '../../lib/water';
import { useAysa } from '../../store/useAysa';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

type Section = 'water' | 'medicine' | 'meals' | 'steps' | 'weight' | 'doctor';

export default function Health() {
  const params = useLocalSearchParams<{ section?: Section }>();
  const [section, setSection] = useState<Section>(params.section ?? 'water');
  // A reminder tap opens the right section (adjust state while rendering, as React recommends).
  const [lastParam, setLastParam] = useState(params.section);
  if (params.section !== lastParam) {
    setLastParam(params.section);
    if (params.section) setSection(params.section);
  }

  return (
    <Screen sticky={1}>
      <T v="display" accessibilityRole="header">
        Health
      </T>
      <Tabs<Section>
        options={[
          { label: 'Water', value: 'water' },
          { label: 'Medicine', value: 'medicine' },
          { label: 'Meals', value: 'meals' },
          { label: 'Steps', value: 'steps' },
          { label: 'Weight', value: 'weight' },
          { label: 'Doctor', value: 'doctor' },
        ]}
        value={section}
        onChange={setSection}
      />
      {section === 'water' ? <WaterSection /> : null}
      {section === 'medicine' ? <MedicineSection /> : null}
      {section === 'meals' ? <MealsSection /> : null}
      {section === 'steps' ? <StepsSection /> : null}
      {section === 'weight' ? <WeightSection /> : null}
      {section === 'doctor' ? <DoctorSection /> : null}
    </Screen>
  );
}

function WaterSection() {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const water = useAysa((s) => s.water);
  const removeGlass = useAysa((s) => s.removeGlass);
  const today = glassesToday(water, settings).slice().reverse();
  const week = waterHistory(water, settings, 7);
  const max = Math.max(settings.waterGoal, ...week.map((d) => d.count));

  return (
    <>
      <WaterCard big />

      <SectionTitle>Last 7 days</SectionTitle>
      <Card>
        <View style={styles.chart}>
          {week.map((d, i) => {
            const isToday = i === week.length - 1;
            const h = Math.max(4, (d.count / max) * 120);
            const hit = d.count >= settings.waterGoal;
            return (
              <View key={d.key} style={styles.barCol} accessibilityLabel={`${d.day.toLocaleDateString(undefined, { weekday: 'long' })}: ${d.count} glasses`}>
                <T v="caption" color={c.muted}>
                  {d.count}
                </T>
                <View style={[styles.track, { backgroundColor: c.brandTint }]}>
                  <View style={{ height: h, backgroundColor: hit ? c.brand : c.muted, borderRadius: radius.sm, opacity: hit ? 1 : 0.55 }} />
                </View>
                <T v="label" color={isToday ? c.brand : c.muted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {isToday ? 'Today' : d.day.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
                </T>
              </View>
            );
          })}
        </View>
        <T v="caption" color={c.muted} style={{ marginTop: space[3] }}>
          Dark bars reached your goal of {settings.waterGoal} glasses.
        </T>
      </Card>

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
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  track: { width: 20, height: 120, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52 },
  del: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});

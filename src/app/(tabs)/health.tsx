import { useLocalSearchParams } from 'expo-router';
import { Droplet, Footprints, Pill, Scale, Stethoscope, Trash2, Utensils } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DoctorSection, MealsSection, MedicineSection, StepsSection, WeightSection } from '../../components/HealthSections';

import { Card, Screen, SectionTitle, Segmented, T } from '../../components/ui';
import { RichChart } from '../../components/RichChart';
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
      <Segmented<Section>
        options={[
          { label: 'Water', value: 'water', icon: (k) => <Droplet color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Medicine', value: 'medicine', icon: (k) => <Pill color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Meals', value: 'meals', icon: (k) => <Utensils color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Steps', value: 'steps', icon: (k) => <Footprints color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Weight', value: 'weight', icon: (k) => <Scale color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Doctor', value: 'doctor', icon: (k) => <Stethoscope color={k} size={20} strokeWidth={1.75} /> },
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
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  track: { width: 20, height: 120, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52 },
  del: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});

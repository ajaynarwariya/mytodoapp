import { router } from 'expo-router';
import { ChevronDown, ChevronUp, MinusCircle, PlusCircle, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { HEALTH_TAB_INFO } from '../components/healthTabInfo';
import { Button, Card, Screen, SectionTitle, T } from '../components/ui';
import { DEFAULT_HEALTH_TABS, MAX_HEALTH_TABS, cleanTabs, hiddenTabs, moveTab, toggleTab, type HealthTab } from '../lib/healthTabs';
import { useAysa } from '../store/useAysa';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Choose which sections the Health screen shows, and their order. */
export default function HealthSections() {
  const { c } = useTheme();
  const shown = cleanTabs(useAysa((s) => s.settings.healthTabs));
  const update = useAysa((s) => s.updateSettings);
  const save = (healthTabs: HealthTab[]) => update({ healthTabs });
  const more = hiddenTabs(shown);
  const full = shown.length >= MAX_HEALTH_TABS;
  const isDefault = shown.join() === DEFAULT_HEALTH_TABS.join();

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Health sections
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => router.back()} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <T v="body" color={c.muted}>
        Keep the sections you use and add new ones. Hiding a section only removes its tab: your data and reminders stay.
      </T>

      <SectionTitle right={<T v="label" color={c.muted}>{`${shown.length} of ${MAX_HEALTH_TABS}`}</T>}>Shown</SectionTitle>
      <Card style={styles.list}>
        {shown.map((t, i) => {
          const { label, Icon, about } = HEALTH_TAB_INFO[t];
          const only = shown.length === 1;
          return (
            <View key={t} style={[styles.row, i < shown.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
              <View style={[styles.icon, { backgroundColor: c.brandTint }]}>
                <Icon color={c.brand} size={20} strokeWidth={1.75} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="task" numberOfLines={1}>
                  {label}
                </T>
                <T v="caption" color={c.muted} numberOfLines={2}>
                  {about}
                </T>
              </View>
              <IconButton label={`Move ${label} up`} disabled={i === 0} onPress={() => save(moveTab(shown, t, -1))}>
                <ChevronUp color={i === 0 ? c.line : c.ink} size={20} strokeWidth={2} />
              </IconButton>
              <IconButton label={`Move ${label} down`} disabled={i === shown.length - 1} onPress={() => save(moveTab(shown, t, 1))}>
                <ChevronDown color={i === shown.length - 1 ? c.line : c.ink} size={20} strokeWidth={2} />
              </IconButton>
              <IconButton label={`Hide ${label}`} disabled={only} onPress={() => save(toggleTab(shown, t))}>
                <MinusCircle color={only ? c.line : c.danger} size={22} strokeWidth={1.75} />
              </IconButton>
            </View>
          );
        })}
      </Card>

      {more.length ? (
        <>
          <SectionTitle>More sections</SectionTitle>
          {full ? (
            <T v="caption" color={c.muted}>
              Up to {MAX_HEALTH_TABS} sections fit across the screen. Hide one to add another.
            </T>
          ) : null}
          <Card style={styles.list}>
            {more.map((t, i) => {
              const { label, Icon, about } = HEALTH_TAB_INFO[t];
              return (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${label}: ${about}`}
                  accessibilityState={{ disabled: full }}
                  disabled={full}
                  onPress={() => save(toggleTab(shown, t))}
                  style={({ pressed }) => [
                    styles.row,
                    i < more.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line },
                    { opacity: full ? 0.5 : pressed ? 0.7 : 1 },
                  ]}
                >
                  <View style={[styles.icon, { backgroundColor: c.surface }]}>
                    <Icon color={c.muted} size={20} strokeWidth={1.75} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="task" numberOfLines={1}>
                      {label}
                    </T>
                    <T v="caption" color={c.muted} numberOfLines={2}>
                      {about}
                    </T>
                  </View>
                  <View style={styles.btn}>
                    <PlusCircle color={full ? c.line : c.brand} size={22} strokeWidth={1.75} />
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : null}

      {!isDefault ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button kind="text" label="Reset to the usual sections" onPress={() => save([...DEFAULT_HEALTH_TABS])} />
        </View>
      ) : null}
    </Screen>
  );
}

function IconButton({ label, disabled, onPress, children }: { label: string; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { opacity: pressed ? 0.5 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  list: { paddingVertical: 0, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[3], minHeight: 64 },
  icon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginRight: space[1] },
  btn: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
});

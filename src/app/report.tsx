import { router, useFocusEffect } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, Medal, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Bar } from '../components/money';
import { ProgressRing } from '../components/ProgressRing';
import { Button, Card, Chips, Screen, SectionTitle, T } from '../components/ui';
import { collectDay, collectDays } from '../lib/daily';
import {
  BADGES,
  WEEKLY_GOAL_LABEL,
  biggestGap,
  healthScore,
  tipFor,
  weekStart,
  weeklyProgress,
  type DayData,
  type WeeklyGoalKind,
} from '../lib/insights';
import { aysaDayKey } from '../lib/schedule';
import { useAysa } from '../store/useAysa';
import { useLife } from '../store/useLife';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export default function Report() {
  const { c } = useTheme();
  const settings = useAysa((s) => s.settings);
  const journal = useLife((s) => s.journal);
  const setJournal = useLife((s) => s.setJournal);
  const weeklyGoals = useLife((s) => s.weeklyGoals);
  const setWeeklyGoals = useLife((s) => s.setWeeklyGoals);
  const badges = useLife((s) => s.badges);
  const [today] = useState(() => aysaDayKey(new Date(), settings.wakeTime, settings.sleepTime));
  const [day, setDay] = useState<DayData | null>(null);
  const [week, setWeek] = useState<DayData[]>([]);
  const [text, setText] = useState(journal[today] ?? '');
  const [adding, setAdding] = useState(false);

  useFocusEffect(
    useCallback(() => {
      collectDay(today).then(setDay).catch(() => setDay({ day: today }));
      const monday = weekStart(new Date(`${today}T12:00:00`));
      const n = Math.round((new Date(`${today}T12:00:00`).getTime() - monday.getTime()) / 86400000) + 1;
      collectDays(today, n).then(setWeek).catch(() => setWeek([]));
    }, [today]),
  );

  const s = day ? healthScore(day) : null;
  const gap = s ? biggestGap(s.parts) : null;
  const unused = (Object.keys(WEEKLY_GOAL_LABEL) as WeeklyGoalKind[]).filter((k) => !weeklyGoals.some((g) => g.kind === k));

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Your day
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Calendar" hitSlop={8} onPress={() => router.push('/calendar')} style={styles.back}>
          <CalendarDays color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>

      <Card style={{ alignItems: 'center', gap: space[3] }}>
        {!day ? (
          <ActivityIndicator color={c.brand} />
        ) : (
          <>
            <ProgressRing size={170} stroke={14} progress={(s?.score ?? 0) / 100}>
              <T v="display" style={{ fontSize: 44, lineHeight: 50 }}>
                {s?.score ?? '–'}
              </T>
              <T v="caption" color={c.muted}>
                health score
              </T>
            </ProgressRing>
            {s?.score == null ? (
              <T v="body" color={c.muted} style={{ textAlign: 'center' }}>
                Log water, sleep or steps and the score appears.
              </T>
            ) : (
              <View style={{ alignSelf: 'stretch', gap: space[3] }}>
                {s.parts.map((p) => (
                  <View key={p.key} style={{ gap: space[1] }}>
                    <View style={styles.inline}>
                      <T v="task" style={{ flex: 1 }}>
                        {p.label}
                      </T>
                      <T v="label" color={c.muted}>
                        {Math.round(p.points)}/{p.weight}
                      </T>
                    </View>
                    <Bar value={p.points} max={p.weight} />
                  </View>
                ))}
                <Card style={{ backgroundColor: c.brandTint, borderColor: c.brandTint }}>
                  <T v="body">{tipFor(gap)}</T>
                </Card>
              </View>
            )}
          </>
        )}
      </Card>

      <SectionTitle>How was today?</SectionTitle>
      <Card style={{ gap: space[2] }}>
        <TextInput
          accessibilityLabel="Journal for today"
          value={text}
          onChangeText={setText}
          onBlur={() => setJournal(today, text)}
          onEndEditing={() => setJournal(today, text)}
          multiline
          placeholder="One line about your day…"
          placeholderTextColor={c.muted}
          style={[type.body, styles.input, { color: c.ink, borderColor: c.line, minHeight: 72, textAlignVertical: 'top' }]}
        />
        <View style={{ alignSelf: 'flex-end' }}>
          <Button kind="text" label="Save" onPress={() => setJournal(today, text)} />
        </View>
      </Card>

      <SectionTitle>This week’s goals</SectionTitle>
      <Card style={{ gap: space[4] }}>
        {weeklyGoals.length === 0 ? (
          <T v="body" color={c.muted}>
            No weekly goals. Add one below.
          </T>
        ) : (
          weeklyGoals.map((g) => {
            const p = weeklyProgress(g, week);
            return (
              <View key={g.kind} style={{ gap: space[1] }}>
                <View style={styles.inline}>
                  <T v="task" style={{ flex: 1 }}>
                    {WEEKLY_GOAL_LABEL[g.kind](g)}
                  </T>
                  <T v="label" color={p.done ? c.brand : c.muted}>
                    {p.done ? 'Done ✓' : `${p.met}/${p.target}`}
                  </T>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove goal" hitSlop={10} onPress={() => setWeeklyGoals(weeklyGoals.filter((x) => x.kind !== g.kind))}>
                    <Trash2 color={c.muted} size={16} strokeWidth={1.75} />
                  </Pressable>
                </View>
                <Bar value={p.met} max={p.target} />
              </View>
            );
          })
        )}
        {adding ? (
          <Chips<WeeklyGoalKind>
            options={unused.map((k) => ({ label: WEEKLY_GOAL_LABEL[k]({ kind: k, days: 5, value: 3 }), value: k }))}
            value={'' as WeeklyGoalKind}
            onChange={(k) => {
              setWeeklyGoals([...weeklyGoals, { kind: k, days: 5, value: k === 'screen' ? 3 : undefined }]);
              setAdding(false);
            }}
          />
        ) : unused.length ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button kind="text" label="Add a weekly goal" onPress={() => setAdding(true)} />
          </View>
        ) : null}
        <T v="caption" color={c.muted}>
          Weeks run Monday to Sunday.
        </T>
      </Card>

      <SectionTitle>Badges</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        {BADGES.map((b, i) => {
          const at = badges[b.id];
          return (
            <View key={b.id} style={[styles.badge, i < BADGES.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }, !at && { opacity: 0.5 }]}>
              <Medal color={at ? c.sun : c.muted} size={22} strokeWidth={1.75} />
              <View style={{ flex: 1 }}>
                <T v="task">{b.title}</T>
                <T v="caption" color={c.muted}>
                  {b.detail}
                  {at ? ` · earned ${new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
                </T>
              </View>
            </View>
          );
        })}
      </Card>

      <Pressable accessibilityRole="button" onPress={() => router.push('/calendar')}>
        <Card style={styles.inline}>
          <CalendarDays color={c.brand} size={22} strokeWidth={1.75} />
          <T v="task" style={{ flex: 1 }}>
            Look back at any day
          </T>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  back: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
});

import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Card, Screen, T } from '../components/ui';
import { collectDay, collectDays } from '../lib/daily';
import { healthScore, type DayData } from '../lib/insights';
import { formatINR } from '../lib/money/money';
import { formatDuration } from '../lib/phone';
import { dayKey } from '../lib/schedule';
import { useLife } from '../store/useLife';
import { usePlan } from '../store/usePlan';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MOOD_FACE = ['', '😣', '🙁', '😐', '🙂', '😄'];

export default function Calendar() {
  const { c } = useTheme();
  const journal = useLife((s) => s.journal);
  const tasks = usePlan((s) => s.tasks);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [days, setDays] = useState<Record<string, DayData>>({});
  const [selected, setSelected] = useState(() => dayKey(new Date()));
  const [detail, setDetail] = useState<DayData | null>(null);
  const todayKey = dayKey(new Date());

  useEffect(() => {
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    // Scores without screen time for the grid (fast); the selected day loads screen time too.
    collectDays(dayKey(last), last.getDate(), false)
      .then((list) => setDays(Object.fromEntries(list.map((d) => [d.day, d]))))
      .catch(() => setDays({}));
  }, [month]);

  useEffect(() => {
    let alive = true;
    collectDay(selected)
      .then((d) => alive && setDetail(d))
      .catch(() => alive && setDetail(null));
    return () => {
      alive = false;
    };
  }, [selected]);

  const first = (month.getDay() + 6) % 7; // Monday = 0
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const keyOf = (n: number) => dayKey(new Date(month.getFullYear(), month.getMonth(), n));
  const isCurrentMonth = month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth();

  const scoreColor = (d?: DayData) => {
    const s = d ? healthScore(d).score : null;
    if (s == null) return 'transparent';
    return s >= 75 ? c.brand : s >= 50 ? c.sun : c.priorityHigh;
  };

  const s = detail ? healthScore(detail) : null;
  const doneTasks = tasks.filter((t) => t.done && t.doneAt && dayKey(new Date(t.doneAt)) === selected);

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={styles.icon}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Calendar
        </T>
      </View>

      <Card style={{ gap: space[2] }}>
        <View style={styles.monthRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} style={styles.icon}>
            <ChevronLeft color={c.ink} size={22} strokeWidth={1.75} />
          </Pressable>
          <T v="task" style={{ flex: 1, textAlign: 'center' }}>
            {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            hitSlop={8}
            disabled={isCurrentMonth}
            onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            style={[styles.icon, isCurrentMonth && { opacity: 0.3 }]}
          >
            <ChevronRight color={c.ink} size={22} strokeWidth={1.75} />
          </Pressable>
        </View>
        <View style={styles.grid}>
          {WEEKDAYS.map((w) => (
            <T key={w} v="label" color={c.muted} style={styles.cellHead}>
              {w}
            </T>
          ))}
          {cells.map((n, i) => {
            if (!n) return <View key={`e${i}`} style={styles.cell} />;
            const k = keyOf(n);
            const future = k > todayKey;
            const on = k === selected;
            return (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={`${n}`}
                accessibilityState={{ selected: on }}
                disabled={future}
                onPress={() => setSelected(k)}
                style={[styles.cell, on && { backgroundColor: c.brandTint, borderRadius: radius.md }]}
              >
                <T v="task" color={future ? c.line : k === todayKey ? c.brand : c.ink}>
                  {n}
                </T>
                <View style={[styles.dot, { backgroundColor: scoreColor(days[k]) }]} />
              </Pressable>
            );
          })}
        </View>
        <T v="caption" color={c.muted}>
          Dot colour shows the health score: green 75+, yellow 50–74, red below 50.
        </T>
      </Card>

      <Card style={{ gap: space[2] }}>
        <T v="title">{new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</T>
        {!detail ? (
          <ActivityIndicator color={c.brand} />
        ) : (
          <>
            <Line label="Health score" value={s?.score != null ? String(s.score) : '–'} />
            <Line label="Sleep" value={detail.sleepMs ? formatDuration(detail.sleepMs) : '–'} />
            <Line label="Water" value={`${detail.glasses ?? 0} of ${detail.waterGoal} glasses`} />
            <Line label="Steps" value={detail.steps != null ? detail.steps.toLocaleString('en-IN') : '–'} />
            <Line label="Screen time" value={detail.screenMs != null ? formatDuration(detail.screenMs) : '–'} />
            <Line label="Mood" value={detail.mood ? MOOD_FACE[detail.mood] : '–'} />
            <Line label="Medicine" value={detail.medsTotal ? `${detail.medsTaken ?? 0} of ${detail.medsTotal} doses` : '–'} />
            <Line label="Spent" value={detail.spent != null ? formatINR(detail.spent) : '–'} />
            <Line label="Focus" value={detail.focusMin ? `${detail.focusMin} min` : '–'} />
            <Line label="Habits" value={detail.habitsTotal ? `${detail.habitsDone} of ${detail.habitsTotal}` : '–'} />
            {doneTasks.length ? <Line label="Tasks done" value={doneTasks.map((t) => t.title).join(', ')} /> : null}
            {journal[selected] ? (
              <View style={{ gap: space[1], marginTop: space[2] }}>
                <T v="label" color={c.muted}>
                  JOURNAL
                </T>
                <T v="body">{journal[selected]}</T>
              </View>
            ) : null}
          </>
        )}
      </Card>
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.line}>
      <T v="body" color={c.muted} style={{ width: 110 }}>
        {label}
      </T>
      <T v="task" style={{ flex: 1, textAlign: 'right' }}>
        {value}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  icon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  monthRow: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellHead: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: space[1] },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  line: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
});

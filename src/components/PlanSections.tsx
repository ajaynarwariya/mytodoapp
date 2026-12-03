import { router } from 'expo-router';
import { Check, ChevronRight, Flame, Trash2, Wind } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { askNumber } from './NumberPrompt';
import { EmptyState } from './EmptyState';
import { Confetti } from './motion';
import { ProgressRing } from './ProgressRing';
import { TaskIcon } from './TaskIcon';
import { Button, Card, Chips, Row, SectionTitle, Stepper, T, Toggle } from './ui';
import { AysaUsage } from '../../modules/aysa-usage';
import {
  CHALLENGES,
  bestStreak,
  currentStreak,
  focusMinutesOn,
  isOverdue,
  tasksForToday,
  upcomingTasks,
  type Area,
  type ChallengeId,
  type Task,
  habitIcon,
  taskIcon,
} from '../lib/plan';
import { finishTimerIfDone, startTimer, stopTimer } from '../lib/planSync';
import { addDays, aysaDayKey, dayKey, formatClock } from '../lib/schedule';
import { useAysa } from '../store/useAysa';
import { newId } from '../store/useMoney';
import { usePlan } from '../store/usePlan';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

function useToday() {
  const s = useAysa((st) => st.settings);
  return aysaDayKey(new Date(), s.wakeTime, s.sleepTime);
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// ---------- Tasks ----------

function quickTask(title: string, area: Area, due: string): Task {
  return { id: newId(), title, notes: '', priority: 'medium', area, due, done: false, doneAt: null, createdAt: Date.now() };
}

export function TasksSection() {
  const { c } = useTheme();
  const tasks = usePlan((s) => s.tasks);
  const toggleTask = usePlan((s) => s.toggleTask);
  const saveTask = usePlan((s) => s.saveTask);
  const [area, setArea] = useState<Area | 'all'>('all');
  const [quick, setQuick] = useState('');
  const today = dayKey(new Date());
  const [todayStart] = useState(startOfToday);
  const filtered = tasks.filter((t) => area === 'all' || t.area === area);
  const list = tasksForToday(filtered, today, todayStart);
  const later = upcomingTasks(filtered, today);
  const open = list.filter((t) => !t.done).length;
  const [burst, setBurst] = useState(0);

  const addQuick = () => {
    const title = quick.trim();
    if (!title) return;
    saveTask(quickTask(title, area === 'personal' ? 'personal' : 'work', today));
    setQuick('');
  };

  return (
    <>
      <Chips<Area | 'all'>
        options={[
          { label: 'All', value: 'all' },
          { label: 'Work', value: 'work' },
          { label: 'Personal', value: 'personal' },
        ]}
        value={area}
        onChange={setArea}
      />
      <View style={styles.inline}>
        <TextInput
          accessibilityLabel="New task"
          value={quick}
          onChangeText={setQuick}
          onSubmitEditing={addQuick}
          returnKeyType="done"
          placeholder="Add a task for today…"
          placeholderTextColor={c.muted}
          style={[type.task, styles.input, { flex: 1, minWidth: 0, color: c.ink, borderColor: c.line, backgroundColor: c.card }]}
        />
        <Button label="Add" onPress={addQuick} disabled={!quick.trim()} />
      </View>
      <View style={{ alignSelf: 'flex-start', marginTop: -space[4] }}>
        <Button kind="text" label="Add with date, priority and notes" onPress={() => router.push('/task-edit')} />
      </View>

      <SectionTitle right={<T v="label" color={c.muted}>{open ? `${open} to do` : ''}</T>}>Today</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        {list.length === 0 ? (
          <EmptyState text="Nothing planned yet. Add a task above and I’ll keep track of it." />
        ) : (
          list.map((t, i) => (
            <TaskRow
              key={t.id}
              t={t}
              today={today}
              last={i === list.length - 1}
              onToggle={() => {
                // Last open task ticked off: celebrate.
                if (!t.done && open === 1) setBurst((n) => n + 1);
                toggleTask(t.id);
              }}
            />
          ))
        )}
        <Confetti run={burst} />
      </Card>
      {list.length > 0 && open === 0 ? (
        <T v="body" color={c.brand} style={{ textAlign: 'center' }}>
          All done for today 🎉
        </T>
      ) : null}

      {later.length ? (
        <>
          <SectionTitle>Coming up</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {later.slice(0, 10).map((t, i, a) => (
              <TaskRow key={t.id} t={t} today={today} last={i === a.length - 1} onToggle={() => toggleTask(t.id)} />
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

function TaskRow({ t, today, last, onToggle }: { t: Task; today: string; last: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const priColor = t.priority === 'high' ? c.priorityHigh : t.priority === 'medium' ? c.priorityMedium : c.priorityLow;
  const due =
    !t.due || t.due === today
      ? ''
      : isOverdue(t, today)
        ? ' · overdue'
        : ` · ${new Date(`${t.due}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`;
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: t.done }}
        accessibilityLabel={t.title}
        onPress={onToggle}
        hitSlop={10}
        style={[styles.check, { borderColor: t.done ? c.brand : c.muted, backgroundColor: t.done ? c.brand : 'transparent' }]}
      >
        {t.done ? <Check color={c.onBrand} size={16} strokeWidth={3} /> : null}
      </Pressable>
      <TaskIcon {...taskIcon(t)} faded={t.done} />
      <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => router.push({ pathname: '/task-edit', params: { id: t.id } })}>
        <T v="task" color={t.done ? c.muted : c.ink} style={t.done ? { textDecorationLine: 'line-through' } : undefined}>
          {t.title}
        </T>
        <T v="caption" color={isOverdue(t, today) ? c.priorityHigh : c.muted} numberOfLines={1}>
          {t.area === 'work' ? 'Work' : 'Personal'}
          {due}
          {t.remindAt && !t.done ? ` · ${t.remindHow === 'alarm' ? '⏰' : '🔔'} ${formatClock(t.remindAt)}` : ''}
          {t.notes ? ` · ${t.notes}` : ''}
        </T>
      </Pressable>
      <View style={styles.priority} accessibilityLabel={`${t.priority} priority`}>
        <View style={[styles.dot, { backgroundColor: priColor }]} />
        <T v="label" color={priColor}>
          {t.priority === 'high' ? 'High' : t.priority === 'medium' ? 'Medium' : 'Low'}
        </T>
      </View>
    </View>
  );
}

// ---------- Habits and challenges ----------

export function HabitsSection() {
  const { c } = useTheme();
  const habits = usePlan((s) => s.habits);
  const saveHabit = usePlan((s) => s.saveHabit);
  const toggleHabit = usePlan((s) => s.toggleHabit);
  const deleteHabit = usePlan((s) => s.deleteHabit);
  const challenges = usePlan((s) => s.challenges);
  const setChallenges = usePlan((s) => s.setChallenges);
  const challengeLog = usePlan((s) => s.challengeLog);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const today = useToday();
  const week = Array.from({ length: 7 }, (_, i) => dayKey(addDays(new Date(`${today}T12:00:00`), i - 6)));

  const add = () => {
    if (!name.trim()) return;
    saveHabit({ id: newId(), name: name.trim(), createdAt: Date.now(), done: [] });
    setName('');
  };

  const toggleChallenge = (id: ChallengeId, on: boolean) => setChallenges(on ? [...challenges, id] : challenges.filter((x) => x !== id));
  const challengeStreak = (id: ChallengeId) => currentStreak(Object.entries(challengeLog).filter(([, r]) => r[id]).map(([d]) => d), today);

  return (
    <>
      <View style={styles.inline}>
        <TextInput
          accessibilityLabel="New habit"
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          placeholder="New daily habit, e.g. Read 10 pages"
          placeholderTextColor={c.muted}
          style={[type.task, styles.input, { flex: 1, minWidth: 0, color: c.ink, borderColor: c.line, backgroundColor: c.card }]}
        />
        <Button label="Add" onPress={add} disabled={!name.trim()} />
      </View>

      {habits.length === 0 ? (
        <Card>
          <EmptyState text="Habits repeat every day. Tick them off to build a 🔥 streak. Missing a day just starts a new streak." />
        </Card>
      ) : (
        <Card style={{ gap: space[4] }}>
          {habits.map((h) => {
            const doneToday = h.done.includes(today);
            const streak = currentStreak(h.done, today);
            return (
              <View key={h.id} style={{ gap: space[2] }}>
                <View style={styles.inline}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: doneToday }}
                    accessibilityLabel={h.name}
                    onPress={() => toggleHabit(h.id, today)}
                    hitSlop={10}
                    style={[styles.check, { borderColor: doneToday ? c.brand : c.muted, backgroundColor: doneToday ? c.brand : 'transparent' }]}
                  >
                    {doneToday ? <Check color={c.onBrand} size={16} strokeWidth={3} /> : null}
                  </Pressable>
                  <TaskIcon {...habitIcon(h.name)} />
                  <T v="task" style={{ flex: 1 }}>
                    {h.name}
                  </T>
                  {streak > 0 ? (
                    <View style={styles.streak}>
                      <Flame color={c.sun} size={16} strokeWidth={2} />
                      <T v="label">{streak}</T>
                    </View>
                  ) : null}
                  {editing ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${h.name}`} hitSlop={10} onPress={() => deleteHabit(h.id)}>
                      <Trash2 color={c.danger} size={18} strokeWidth={1.75} />
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.week}>
                  {week.map((d) => (
                    <View
                      key={d}
                      accessibilityLabel={`${d}: ${h.done.includes(d) ? 'done' : 'not done'}`}
                      style={[styles.weekDot, { backgroundColor: h.done.includes(d) ? c.brand : c.brandTint }]}
                    />
                  ))}
                  <T v="caption" color={c.muted} style={{ marginLeft: space[2] }}>
                    best {bestStreak(h.done)}
                  </T>
                </View>
              </View>
            );
          })}
        </Card>
      )}
      {habits.length ? (
        <View style={{ alignSelf: 'flex-start', marginTop: -space[4] }}>
          <Button kind="text" label={editing ? 'Done editing' : 'Edit habits'} onPress={() => setEditing(!editing)} />
        </View>
      ) : null}

      <SectionTitle>Phone-down challenges</SectionTitle>
      <Card style={{ gap: space[1] }}>
        {(Object.keys(CHALLENGES) as ChallengeId[]).map((id, i, arr) => {
          const on = challenges.includes(id);
          const s = challengeStreak(id);
          const yesterday = challengeLog[dayKey(addDays(new Date(), -1))]?.[id];
          return (
            <Row
              key={id}
              title={CHALLENGES[id].title}
              hint={
                on
                  ? `${CHALLENGES[id].detail}${s ? ` · 🔥 ${s} days` : ''}${yesterday === false ? ' · missed yesterday' : yesterday ? ' · kept yesterday' : ''}`
                  : CHALLENGES[id].detail
              }
              right={<Toggle label={CHALLENGES[id].title} value={on} onChange={(v) => toggleChallenge(id, v)} />}
              last={i === arr.length - 1}
            />
          );
        })}
        <T v="caption" color={c.muted}>
          {AysaUsage.hasUsageAccess()
            ? 'Aysa checks these from your screen-time data. Quick glances under 2 minutes are fine.'
            : 'Needs usage access (Phone tab) to check automatically.'}
        </T>
      </Card>
    </>
  );
}

// ---------- Focus ----------

export function FocusSection() {
  const { c } = useTheme();
  const focus = usePlan((s) => s.focus);
  const focusMinutes = usePlan((s) => s.focusMinutes);
  const breakMinutes = usePlan((s) => s.breakMinutes);
  const setFocusLengths = usePlan((s) => s.setFocusLengths);
  const sessions = usePlan((s) => s.sessions);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
      finishTimerIfDone();
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const left = focus ? Math.max(0, focus.endsAt - now) : 0;
  const total = focus ? focus.minutes * 60_000 : 1;
  const mm = String(Math.floor(left / 60_000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0');
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayMin = focusMinutesOn(sessions, todayStart.getTime(), todayStart.getTime() + 86400000);
  const todayCount = sessions.filter((s) => s.start >= todayStart.getTime()).length;

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space[4], paddingVertical: space[6] }}>
        <ProgressRing size={220} stroke={14} progress={focus ? 1 - left / total : 0}>
          <T v="display" style={{ fontSize: 44, lineHeight: 50, fontVariant: ['tabular-nums'] }}>
            {focus ? `${mm}:${ss}` : `${focusMinutes}:00`}
          </T>
          <T v="caption" color={c.muted}>
            {focus ? (focus.mode === 'focus' ? 'Focus' : 'Break') : 'Ready'}
          </T>
        </ProgressRing>
        <View style={{ alignSelf: 'stretch', gap: space[2] }}>
          {focus ? (
            <Button kind="outline" label="Stop" onPress={() => stopTimer()} />
          ) : (
            <>
              <Button label={`Start ${focusMinutes}-minute focus`} onPress={() => startTimer('focus', focusMinutes)} />
              <Button kind="outline" label={`Take a ${breakMinutes}-minute break`} onPress={() => startTimer('break', breakMinutes)} />
            </>
          )}
        </View>
        <T v="body" color={c.muted} style={{ textAlign: 'center' }}>
          {todayCount ? `Today: ${todayCount} ${todayCount === 1 ? 'session' : 'sessions'}, ${todayMin} minutes of focus` : 'Put the phone face down and work on one thing until the timer ends.'}
        </T>
      </Card>
      <Card>
        <Row title="Focus length" right={<Stepper label="focus minutes" value={`${focusMinutes} min`} onMinus={() => setFocusLengths(Math.max(10, focusMinutes - 5), breakMinutes)} onPlus={() => setFocusLengths(Math.min(90, focusMinutes + 5), breakMinutes)} onPressValue={() => askNumber({ title: 'Focus length', value: focusMinutes, min: 10, max: 90, unit: 'minutes' }).then((n) => n != null && setFocusLengths(n, breakMinutes))} />} />
        <Row title="Break length" right={<Stepper label="break minutes" value={`${breakMinutes} min`} onMinus={() => setFocusLengths(focusMinutes, Math.max(1, breakMinutes - 1))} onPlus={() => setFocusLengths(focusMinutes, Math.min(30, breakMinutes + 1))} onPressValue={() => askNumber({ title: 'Break length', value: breakMinutes, min: 1, max: 30, unit: 'minutes' }).then((n) => n != null && setFocusLengths(focusMinutes, n))} />} last />
      </Card>
    </>
  );
}

// ---------- Mood ----------

const MOODS: { v: 1 | 2 | 3 | 4 | 5; face: string; label: string }[] = [
  { v: 1, face: '😣', label: 'Awful' },
  { v: 2, face: '🙁', label: 'Low' },
  { v: 3, face: '😐', label: 'Okay' },
  { v: 4, face: '🙂', label: 'Good' },
  { v: 5, face: '😄', label: 'Great' },
];

export function MoodSection() {
  const { c } = useTheme();
  const moods = usePlan((s) => s.moods);
  const setMood = usePlan((s) => s.setMood);
  const today = useToday();
  // The day being filled in: today, or a day this week you forgot (tap it below).
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const entry = moods[day];
  const [draft, setDraft] = useState<{ day: string; text: string } | null>(null);
  const note = draft?.day === day ? draft.text : (entry?.note ?? '');
  const setNote = (text: string) => setDraft({ day, text });
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(`${today}T12:00:00`), i - 6);
    return { d, key: dayKey(d), m: moods[dayKey(d)]?.mood };
  });
  const dayWord = day === today ? 'today' : day === week[5].key ? 'yesterday' : `on ${new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}`;
  const lowDays = week.filter((w) => w.m && w.m <= 2).length;

  return (
    <>
      <Card style={{ gap: space[3] }}>
        <T v="title">{day === today ? 'How are you feeling today?' : `How did you feel ${dayWord}?`}</T>
        <View style={styles.faces}>
          {MOODS.map((m) => {
            const on = entry?.mood === m.v;
            return (
              <Pressable
                key={m.v}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={m.label}
                onPress={() => setMood(day, { mood: m.v, note, at: Date.now() })}
                style={[styles.face, { borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandTint : 'transparent' }]}
              >
                <T v="display" style={{ fontSize: 28, lineHeight: 34 }}>
                  {m.face}
                </T>
                <T v="caption" color={on ? c.brand : c.muted}>
                  {m.label}
                </T>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          accessibilityLabel="Mood note"
          value={note}
          onChangeText={setNote}
          onEndEditing={() => entry && setMood(day, { ...entry, note })}
          onBlur={() => entry && setMood(day, { ...entry, note })}
          placeholder={`What made ${day === today ? 'today' : 'that day'} good or hard? (optional)`}
          placeholderTextColor={c.muted}
          style={[type.body, styles.input, { color: c.ink, borderColor: c.line }]}
        />
      </Card>

      <SectionTitle>This week</SectionTitle>
      <T v="caption" color={c.muted}>
        Forgot a day? Tap it to fill it in.
      </T>
      <Card style={styles.weekMoods}>
        {week.map((w, i) => {
          const on = w.key === day;
          const name = i === 6 ? 'Today' : w.d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
          return (
            <Pressable
              key={w.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${i === 6 ? 'Today' : w.d.toLocaleDateString(undefined, { weekday: 'long' })}: ${w.m ? MOODS[w.m - 1].label : 'not filled in'}`}
              onPress={() => setPicked(i === 6 ? null : w.key)}
              style={[styles.weekDay, on && { backgroundColor: c.brandTint }]}
            >
              <T v="stat">{w.m ? MOODS[w.m - 1].face : '·'}</T>
              <T v="label" color={on ? c.brand : c.muted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {name}
              </T>
            </Pressable>
          );
        })}
      </Card>
      {lowDays >= 3 ? (
        <Card style={{ backgroundColor: c.brandTint, borderColor: c.brandTint }}>
          <T v="body">
            Several low days this week. Try to sleep on time, get outside for a walk, and talk to someone you trust. If it keeps up, speaking to a doctor or counsellor really helps.
          </T>
        </Card>
      ) : null}

      <Pressable accessibilityRole="button" onPress={() => router.push('/breathe')}>
        <Card style={styles.inline}>
          <Wind color={c.brand} size={24} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <T v="task">1-minute breathing</T>
            <T v="caption" color={c.muted}>
              Calm down when stressed: breathe in, hold, out, hold
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 56 },
  check: { width: 24, height: 24, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  priority: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  week: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingLeft: 36 },
  weekDot: { width: 14, height: 14, borderRadius: 7 },
  faces: { flexDirection: 'row', gap: space[2], justifyContent: 'space-between' },
  face: { flex: 1, alignItems: 'center', paddingVertical: space[2], borderWidth: 1, borderRadius: radius.md },
  weekMoods: { flexDirection: 'row', paddingHorizontal: space[2] },
  weekDay: { alignItems: 'center', gap: space[1], flex: 1, paddingVertical: space[2], borderRadius: radius.md },
});

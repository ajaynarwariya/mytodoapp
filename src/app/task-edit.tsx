import { router, useLocalSearchParams } from 'expo-router';
import { AlarmClock, Bell, BellOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chips, Screen, Stepper, T } from '../components/ui';
import { TASK_EMOJIS, guessEmoji, type Area, type Priority } from '../lib/plan';
import { addDays, clockToMinutes, dayKey, formatClock, minutesToClock, type ClockTime } from '../lib/schedule';
import { newId } from '../store/useMoney';
import { usePlan } from '../store/usePlan';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickClock, pickDayOf } from '../lib/pickers';
import { AysaAlarm, alarmAvailable } from '../../modules/aysa-usage/alarm';

export default function TaskEdit() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = usePlan((s) => s.tasks.find((t) => t.id === id));
  const { saveTask, deleteTask } = usePlan.getState();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [priority, setPriority] = useState<Priority>(existing?.priority ?? 'medium');
  const [area, setArea] = useState<Area>(existing?.area ?? 'work');
  const [due, setDue] = useState<string | null>(existing ? existing.due : dayKey(new Date()));
  const [sure, setSure] = useState(false);
  // null = Auto: picked from the words in the title.
  const [emoji, setEmoji] = useState<string | null>(existing?.emoji ?? null);
  const auto = guessEmoji(title) ?? (area === 'work' ? '💼' : '📝');
  // Reminder: off, a notification, or an alarm that rings like a call. Default time: next full hour.
  const [how, setHow] = useState<'off' | 'notify' | 'alarm'>(existing?.remindAt ? (existing.remindHow ?? 'notify') : 'off');
  const [at, setAt] = useState<ClockTime>(existing?.remindAt ?? minutesToClock(Math.min(23 * 60, (new Date().getHours() + 1) * 60)));
  const [fullScreenOk] = useState(() => !alarmAvailable || AysaAlarm.canFullScreen());
  const today = dayKey(new Date());

  const dueLabel = !due
    ? 'No date'
    : due === today
      ? 'Today'
      : due === dayKey(addDays(new Date(), 1))
        ? 'Tomorrow'
        : new Date(`${due}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const shift = (by: number) => {
    const base = due ? new Date(`${due}T12:00:00`) : new Date();
    const next = dayKey(addDays(base, by));
    setDue(next < today ? null : next);
  };

  // "today", "tomorrow" or "on Fri, 5 Dec"; undated tasks remind today.
  const whenWords = !due || due === today ? 'today' : dueLabel === 'Tomorrow' ? 'tomorrow' : `on ${dueLabel}`;
  const passed = how !== 'off' && (!due || due === today) && clockToMinutes(at) <= new Date().getHours() * 60 + new Date().getMinutes();

  const save = () => {
    if (!title.trim()) return;
    saveTask({
      id: existing?.id ?? newId(),
      title: title.trim(),
      notes: notes.trim(),
      priority,
      area,
      due,
      done: existing?.done ?? false,
      doneAt: existing?.doneAt ?? null,
      createdAt: existing?.createdAt ?? Date.now(),
      emoji,
      remindAt: how === 'off' ? null : at,
      remindHow: how === 'off' ? undefined : how,
    });
    router.back();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          {existing ? 'Edit task' : 'New task'}
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <Card style={{ gap: space[3] }}>
        <TextInput
          accessibilityLabel="Task"
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          placeholderTextColor={c.muted}
          autoFocus={!existing}
          style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
        />
        <TextInput
          accessibilityLabel="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Notes (optional)"
          placeholderTextColor={c.muted}
          multiline
          style={[type.body, styles.input, { color: c.ink, borderColor: c.line, minHeight: 80, textAlignVertical: 'top' }]}
        />
      </Card>
      <Card style={{ gap: space[3] }}>
        <View style={styles.inline}>
          <View style={[styles.bigEmoji, { backgroundColor: c.brandTint }]}>
            <T style={{ fontSize: 30, lineHeight: 38 }}>{emoji ?? auto}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label" color={c.muted}>
              ICON
            </T>
            <T v="caption" color={c.muted}>
              {emoji ? 'Your pick. Tap Auto to let Aysa choose.' : 'Auto: picked from what you type.'}
            </T>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: !emoji }}
            accessibilityLabel="Automatic icon"
            onPress={() => setEmoji(null)}
            style={[styles.emojiOpt, styles.autoOpt, { borderColor: !emoji ? c.brand : c.line, backgroundColor: !emoji ? c.brandTint : c.surface }]}
          >
            <T v="label" color={!emoji ? c.brand : c.ink}>
              Auto
            </T>
          </Pressable>
          {TASK_EMOJIS.map((e) => {
            const on = emoji === e;
            return (
              <Pressable
                key={e}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Icon ${e}`}
                onPress={() => setEmoji(e)}
                style={[styles.emojiOpt, { borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandTint : c.surface }]}
              >
                <T style={{ fontSize: 22, lineHeight: 28 }}>{e}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </Card>
      <Card style={{ gap: space[3] }}>
        <T v="label" color={c.muted}>
          PRIORITY
        </T>
        <Chips<Priority>
          options={[
            { label: 'High', value: 'high' },
            { label: 'Medium', value: 'medium' },
            { label: 'Low', value: 'low' },
          ]}
          value={priority}
          onChange={setPriority}
        />
        <T v="label" color={c.muted}>
          AREA
        </T>
        <Chips<Area>
          options={[
            { label: 'Work', value: 'work' },
            { label: 'Personal', value: 'personal' },
          ]}
          value={area}
          onChange={setArea}
        />
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            When
          </T>
          <Stepper
            label="due date"
            value={dueLabel}
            onMinus={() => shift(-1)}
            onPlus={() => shift(1)}
            onPressValue={
              canPick
                ? () => pickDayOf(due ? new Date(`${due}T12:00:00`) : new Date(), { min: new Date(), title: 'Due date' }).then((d) => d && setDue(dayKey(d)))
                : undefined
            }
          />
        </View>
      </Card>
      <Card style={{ gap: space[3] }}>
        <T v="label" color={c.muted}>
          REMIND ME
        </T>
        <View style={styles.remindRow}>
          {(
            [
              { v: 'off', label: 'Off', Icon: BellOff },
              { v: 'notify', label: 'Notification', Icon: Bell },
              { v: 'alarm', label: 'Alarm', Icon: AlarmClock },
            ] as const
          ).map(({ v, label, Icon }) => {
            const on = how === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label}
                onPress={() => setHow(v)}
                style={[styles.remindOpt, { borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandTint : c.surface }]}
              >
                <View style={[styles.check, { borderColor: on ? c.brand : c.muted, backgroundColor: on ? c.brand : 'transparent' }]}>
                  {on ? <T v="caption" color={c.onBrand}>✓</T> : null}
                </View>
                <Icon color={on ? c.brand : c.muted} size={22} strokeWidth={1.75} />
                <T v="label" color={on ? c.brand : c.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
        {how !== 'off' ? (
          <>
            <View style={styles.inline}>
              <T v="task" style={{ flex: 1 }}>
                At
              </T>
              <Stepper
                label="reminder time"
                value={formatClock(at)}
                onMinus={() => setAt(minutesToClock(clockToMinutes(at) - 15))}
                onPlus={() => setAt(minutesToClock(clockToMinutes(at) + 15))}
                onPressValue={() => pickClock(at, 'Remind me at').then((t) => t && setAt(t))}
              />
            </View>
            <T v="caption" color={c.muted}>
              {how === 'alarm'
                ? `Rings like a call ${whenWords} at ${formatClock(at)}, even when the phone is locked. Snooze for 10 minutes or open the task.`
                : `A notification ${whenWords} at ${formatClock(at)}. Tap it to open your tasks.`}
            </T>
            {passed ? (
              <T v="caption" color={c.danger}>
                That time has already passed today. Pick a later time or another day.
              </T>
            ) : null}
            {how === 'alarm' && !alarmAvailable ? (
              <T v="caption" color={c.danger}>
                Alarms ring only in the installed Android app; here you’ll get a notification.
              </T>
            ) : null}
            {how === 'alarm' && !fullScreenOk ? (
              <Button kind="text" label="Allow full-screen alerts so it can ring on the lock screen" onPress={() => AysaAlarm.openFullScreenSettings()} />
            ) : null}
          </>
        ) : null}
      </Card>
      <Button label="Save" onPress={save} disabled={!title.trim()} />
      {existing ? (
        sure ? (
          <Card style={{ gap: space[3] }}>
            <T v="body">Delete this task? This can’t be undone.</T>
            <View style={{ flexDirection: 'row', gap: space[3] }}>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="Keep" onPress={() => setSure(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  kind="outline"
                  label="Delete"
                  onPress={() => {
                    deleteTask(existing.id);
                    router.back();
                  }}
                />
              </View>
            </View>
          </Card>
        ) : (
          <Button kind="text" label="Delete task" onPress={() => setSure(true)} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  bigEmoji: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  emojiOpt: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  autoOpt: { width: 64 },
  remindRow: { flexDirection: 'row', gap: space[2] },
  remindOpt: { flex: 1, minWidth: 0, alignItems: 'center', gap: space[1], borderWidth: 1.5, borderRadius: radius.md, paddingVertical: space[3], paddingHorizontal: space[1] },
  check: { position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});

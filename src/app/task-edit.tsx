import { router, useLocalSearchParams } from 'expo-router';
import { AlarmClock, Bell, BellOff, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chips, Screen, Stepper, T } from '../components/ui';
import { TASK_COLORS, TASK_ICONS, taskIcon, type Area, type Priority, type TaskColor, type TaskIconKey } from '../lib/plan';
import { ICONS, TaskIcon, useTaskColor } from '../components/TaskIcon';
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
  const [icon, setIcon] = useState<TaskIconKey | null>(existing?.icon ?? null);
  const [color, setColor] = useState<TaskColor | null>(existing?.color ?? null);
  const shown = taskIcon({ title, area, icon, color });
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
      icon,
      color,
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
          <TaskIcon {...shown} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label" color={c.muted}>
              ICON
            </T>
            <T v="caption" color={c.muted}>
              {icon || color ? 'Your pick. Tap Auto to let Aysa choose from the title.' : 'Auto: picked from what you type.'}
            </T>
          </View>
          {icon || color ? (
            <Button
              kind="text"
              label="Auto"
              onPress={() => {
                setIcon(null);
                setColor(null);
              }}
            />
          ) : null}
        </View>
        <View style={styles.iconGrid}>
          {TASK_ICONS.map((k) => (
            <IconChoice key={k} k={k} color={shown.color} on={shown.icon === k} onPress={() => setIcon(k)} />
          ))}
        </View>
        <T v="label" color={c.muted}>
          COLOUR
        </T>
        <View style={styles.colorRow}>
          {TASK_COLORS.map((k) => (
            <ColorChoice key={k} k={k} on={shown.color === k} onPress={() => setColor(k)} />
          ))}
        </View>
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

function IconChoice({ k, color, on, onPress }: { k: TaskIconKey; color: TaskColor; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tint = useTaskColor(color);
  const Icon = ICONS[k];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`Icon: ${k}`}
      onPress={onPress}
      style={({ pressed }) => [styles.iconOpt, { backgroundColor: on ? `${tint}22` : pressed ? c.brandTint : 'transparent', borderColor: on ? tint : 'transparent' }]}
    >
      <Icon color={on ? tint : c.muted} size={22} strokeWidth={1.8} />
    </Pressable>
  );
}

function ColorChoice({ k, on, onPress }: { k: TaskColor; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const tint = useTaskColor(k);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`Colour: ${k}`}
      onPress={onPress}
      hitSlop={4}
      style={[styles.colorOpt, { backgroundColor: tint, borderColor: on ? c.ink : 'transparent' }]}
    />
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
  iconOpt: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  colorRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  colorOpt: { flex: 1, maxWidth: 28, aspectRatio: 1, borderRadius: 14, borderWidth: 2.5 },
  remindRow: { flexDirection: 'row', gap: space[2] },
  remindOpt: { flex: 1, minWidth: 0, alignItems: 'center', gap: space[1], borderWidth: 1.5, borderRadius: radius.md, paddingVertical: space[3], paddingHorizontal: space[1] },
  check: { position: 'absolute', top: 6, right: 6, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});

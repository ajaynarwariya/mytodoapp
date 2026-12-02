import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chips, Screen, Stepper, T } from '../components/ui';
import type { Area, Priority } from '../lib/plan';
import { addDays, dayKey } from '../lib/schedule';
import { newId } from '../store/useMoney';
import { usePlan } from '../store/usePlan';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickDayOf } from '../lib/pickers';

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
});

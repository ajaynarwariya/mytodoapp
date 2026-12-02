import { router, useLocalSearchParams } from 'expo-router';
import { Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chips, Screen, Stepper, T } from '../components/ui';
import type { Medicine } from '../lib/health';
import { addDays, clockToMinutes, dayKey, formatClock, minutesToClock } from '../lib/schedule';
import { newId } from '../store/useMoney';
import { useHealth } from '../store/useHealth';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickClock, pickDayOf, pickTimeOf } from '../lib/pickers';

export default function HealthEdit() {
  const { kind = 'medicine', id } = useLocalSearchParams<{ kind?: 'medicine' | 'appointment'; id?: string }>();
  const { c } = useTheme();
  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          {kind === 'appointment' ? 'Doctor visit' : 'Medicine'}
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      {kind === 'appointment' ? <AppointmentForm id={id} /> : <MedicineForm id={id} />}
    </Screen>
  );
}

function Input({ label, value, onChange, placeholder, numeric }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean }) {
  const { c } = useTheme();
  const nid = `h-${label.replace(/\W/g, '')}`;
  return (
    <View style={{ gap: space[1] }}>
      <T v="label" color={c.muted} nativeID={nid}>
        {label.toUpperCase()}
      </T>
      <TextInput
        accessibilityLabelledBy={nid}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={numeric ? 'number-pad' : 'default'}
        style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
      />
    </View>
  );
}

function ConfirmDelete({ what, onDelete }: { what: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <Button kind="text" label={`Delete ${what}`} onPress={() => setSure(true)} />;
  return (
    <Card style={{ gap: space[3] }}>
      <T v="body">Delete this {what}? This can’t be undone.</T>
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <Button kind="outline" label="Keep" onPress={() => setSure(false)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="outline" label="Delete" onPress={onDelete} />
        </View>
      </View>
    </Card>
  );
}

function MedicineForm({ id }: { id?: string }) {
  const { c } = useTheme();
  const existing = useHealth((s) => s.medicines.find((m) => m.id === id));
  const { saveMedicine, deleteMedicine } = useHealth.getState();
  const [name, setName] = useState(existing?.name ?? '');
  const [dose, setDose] = useState(existing?.dose ?? '1 tablet');
  const [times, setTimes] = useState<string[]>(existing?.times ?? ['09:00']);
  const [food, setFood] = useState<Medicine['food']>(existing?.food ?? 'after');
  const [left, setLeft] = useState(existing?.left != null ? String(existing.left) : '');
  const [perDose, setPerDose] = useState(existing?.perDose ?? 1);
  const valid = name.trim().length > 0 && times.length > 0;

  const shift = (i: number, by: number) => setTimes(times.map((t, j) => (j === i ? minutesToClock(clockToMinutes(t) + by) : t)));

  const save = () => {
    saveMedicine({
      id: existing?.id ?? newId(),
      name: name.trim(),
      dose: dose.trim() || '1 dose',
      times: [...new Set(times)].sort(),
      food,
      left: left.trim() ? Math.max(0, Number(left) || 0) : null,
      perDose,
      active: true,
    });
    router.back();
  };

  return (
    <>
      <Card style={{ gap: space[3] }}>
        <Input label="Medicine name" value={name} onChange={setName} placeholder="e.g. Vitamin D3, Metformin" />
        <Input label="Dose" value={dose} onChange={setDose} placeholder="e.g. 1 tablet, 5 ml" />
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            TAKE IT
          </T>
          <Chips<Medicine['food']>
            options={[
              { label: 'After food', value: 'after' },
              { label: 'Before food', value: 'before' },
              { label: 'Any time', value: 'any' },
            ]}
            value={food}
            onChange={setFood}
          />
        </View>
      </Card>

      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted}>
          TIMES EACH DAY
        </T>
        {times.map((t, i) => (
          <View key={i} style={styles.inline}>
            <T v="task" style={{ flex: 1 }}>
              Dose {i + 1}
            </T>
            <Stepper
              label={`dose ${i + 1} time`}
              value={formatClock(t)}
              onMinus={() => shift(i, -15)}
              onPlus={() => shift(i, 15)}
              onPressValue={canPick ? () => pickClock(t, `Dose ${i + 1} time`).then((n) => n && setTimes(times.map((x, j) => (j === i ? n : x)))) : undefined}
            />
            {times.length > 1 ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove dose ${i + 1}`} hitSlop={10} onPress={() => setTimes(times.filter((_, j) => j !== i))}>
                <Trash2 color={c.muted} size={18} strokeWidth={1.75} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {times.length < 6 ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button kind="text" label="Add another time" onPress={() => setTimes([...times, times.length ? minutesToClock(clockToMinutes(times[times.length - 1]) + 360) : '09:00'])} />
          </View>
        ) : null}
      </Card>

      <Card style={{ gap: space[3] }}>
        <Input label="Tablets or doses left (optional)" value={left} onChange={setLeft} placeholder="e.g. 30" numeric />
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            Per dose
          </T>
          <Stepper label="tablets per dose" value={`${perDose}`} onMinus={() => setPerDose(Math.max(1, perDose - 1))} onPlus={() => setPerDose(Math.min(10, perDose + 1))} />
        </View>
        <T v="caption" color={c.muted}>
          Aysa counts down when you tick a dose and warns 3 days before it runs out.
        </T>
      </Card>

      <Button label="Save" onPress={save} disabled={!valid} />
      {existing ? (
        <ConfirmDelete
          what="medicine"
          onDelete={() => {
            deleteMedicine(existing.id);
            router.back();
          }}
        />
      ) : null}
    </>
  );
}

function AppointmentForm({ id }: { id?: string }) {
  const existing = useHealth((s) => s.appointments.find((a) => a.id === id));
  const { saveAppointment, deleteAppointment } = useHealth.getState();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => {
    if (existing) return new Date(existing.date);
    const d = addDays(new Date(), 1);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const valid = title.trim().length > 0;
  const today = dayKey(new Date());
  const dayLabel =
    dayKey(date) === today
      ? 'Today'
      : dayKey(date) === dayKey(addDays(new Date(), 1))
        ? 'Tomorrow'
        : date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  const save = () => {
    saveAppointment({ id: existing?.id ?? newId(), title: title.trim(), note: note.trim(), date: date.getTime() });
    router.back();
  };

  return (
    <>
      <Card style={{ gap: space[3] }}>
        <Input label="What" value={title} onChange={setTitle} placeholder="e.g. Dr. Sharma – dentist, Blood test" />
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            Day
          </T>
          <Stepper
            label="day"
            value={dayLabel}
            onMinus={() => setDate(addDays(date, -1))}
            onPlus={() => setDate(addDays(date, 1))}
            onPressValue={canPick ? () => pickDayOf(date, { title: 'Visit day' }).then((d) => d && setDate(d)) : undefined}
          />
        </View>
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            Time
          </T>
          <Stepper
            label="time"
            value={date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            onMinus={() => setDate(new Date(date.getTime() - 15 * 60_000))}
            onPlus={() => setDate(new Date(date.getTime() + 15 * 60_000))}
            onPressValue={canPick ? () => pickTimeOf(date, 'Visit time').then((d) => d && setDate(d)) : undefined}
          />
        </View>
        <Input label="Note" value={note} onChange={setNote} placeholder="Optional, e.g. go fasting, bring reports" />
      </Card>
      <Button label="Save" onPress={save} disabled={!valid} />
      {existing ? (
        <ConfirmDelete
          what="visit"
          onDelete={() => {
            deleteAppointment(existing.id);
            router.back();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});

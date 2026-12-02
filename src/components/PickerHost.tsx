import { CalendarDays, Clock3 } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Chips, T } from './ui';
import { addDays } from '../lib/schedule';
import { hasNativeDialogs, nativeDialog, parseTyped, parseTypedDate, sameOrAfterDay, usePickRequest, type PickRequest } from '../lib/pickers';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

/** Shows the "type a time / date" box whenever a screen asks for one. Mounted once in the root layout. */
export function PickerHost() {
  const req = usePickRequest((s) => s.req);
  if (!req) return null;
  // A fresh box for every request (key), so the fields start from the current value.
  return <PickerSheet key={`${req.mode}${req.value.getTime()}${req.title}`} req={req} />;
}

const pad = (n: number) => String(n).padStart(2, '0');

function PickerSheet({ req }: { req: PickRequest }) {
  const { c } = useTheme();
  const close = (d: Date | null) => {
    usePickRequest.getState().set(null);
    req.resolve(d);
  };
  const v = req.value;
  // Time fields
  const [hour, setHour] = useState(String(v.getHours() % 12 || 12));
  const [minute, setMinute] = useState(pad(v.getMinutes()));
  const [pm, setPm] = useState(v.getHours() >= 12);
  // Date fields
  const [day, setDay] = useState(String(v.getDate()));
  const [month, setMonth] = useState(String(v.getMonth() + 1));
  const [year, setYear] = useState(String(v.getFullYear()));
  const [error, setError] = useState('');

  const save = () => {
    if (req.mode === 'time') {
      const t = parseTyped(hour, minute, pm);
      if (!t) return setError('Enter a time like 7 : 30. Hour 1–12, minutes 0–59.');
      const d = new Date(v);
      d.setHours(t.h, t.m, 0, 0);
      return close(d);
    }
    const d = parseTypedDate(day, month, year);
    if (!d) return setError('Enter a real date, like 15 / 12 / 2026.');
    if (req.min && !sameOrAfterDay(d, req.min)) return setError(`Pick ${req.min.toLocaleDateString()} or later.`);
    if (req.max && !sameOrAfterDay(req.max, d)) return setError(`Pick ${req.max.toLocaleDateString()} or earlier.`);
    return close(d);
  };

  const openDialog = async () => {
    const d = await nativeDialog(req.mode, v, { min: req.min, max: req.max });
    if (d) close(d);
  };

  const field = (value: string, onChange: (s: string) => void, label: string, width: number, max: number) => (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={(t) => {
        setError('');
        onChange(t.replace(/\D/g, '').slice(0, max));
      }}
      keyboardType="number-pad"
      selectTextOnFocus
      maxLength={max}
      style={[type.display, styles.field, { width, color: c.ink, borderColor: c.line, backgroundColor: c.surface }]}
    />
  );
  const sep = (s: string) => (
    <T v="display" color={c.muted}>
      {s}
    </T>
  );
  const quick = (label: string, d: Date) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      onPress={() => {
        setDay(String(d.getDate()));
        setMonth(String(d.getMonth() + 1));
        setYear(String(d.getFullYear()));
        setError('');
      }}
      style={[styles.quick, { borderColor: c.line }]}
    >
      <T v="label" color={c.brand}>
        {label}
      </T>
    </Pressable>
  );
  const today = new Date();
  const quicks = [
    { label: 'Yesterday', d: addDays(today, -1) },
    { label: 'Today', d: today },
    { label: 'Tomorrow', d: addDays(today, 1) },
  ].filter((q) => (!req.min || sameOrAfterDay(q.d, req.min)) && (!req.max || sameOrAfterDay(req.max, q.d)));

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => close(null)} statusBarTranslucent>
      <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={() => close(null)} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.center} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: c.card, borderColor: c.line }]} accessibilityViewIsModal>
          <T v="title" accessibilityRole="header">
            {req.title}
          </T>
          {req.mode === 'time' ? (
            <>
              <View style={styles.row}>
                {field(hour, setHour, 'Hour', 76, 2)}
                {sep(':')}
                {field(minute, setMinute, 'Minutes', 76, 2)}
              </View>
              <Chips<'am' | 'pm'>
                options={[
                  { label: 'AM', value: 'am' },
                  { label: 'PM', value: 'pm' },
                ]}
                value={pm ? 'pm' : 'am'}
                onChange={(x) => setPm(x === 'pm')}
              />
            </>
          ) : (
            <>
              <View style={styles.row}>
                {field(day, setDay, 'Day', 64, 2)}
                {sep('/')}
                {field(month, setMonth, 'Month', 64, 2)}
                {sep('/')}
                {field(year, setYear, 'Year', 104, 4)}
              </View>
              <T v="caption" color={c.muted} style={{ textAlign: 'center', marginTop: -space[2] }}>
                Day / month / year
              </T>
              {quicks.length ? <View style={styles.quickRow}>{quicks.map((q) => quick(q.label, q.d))}</View> : null}
            </>
          )}
          {error ? (
            <T v="body" color={c.danger} accessibilityLiveRegion="polite">
              {error}
            </T>
          ) : null}
          {hasNativeDialogs ? (
            <View style={{ alignSelf: 'center' }}>
              <Button
                kind="text"
                label={req.mode === 'time' ? 'Pick on the clock instead' : 'Pick on the calendar instead'}
                icon={req.mode === 'time' ? <Clock3 color={c.brand} size={18} strokeWidth={1.75} /> : <CalendarDays color={c.brand} size={18} strokeWidth={1.75} />}
                onPress={openDialog}
              />
            </View>
          ) : null}
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label="Cancel" onPress={() => close(null)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Save" onPress={save} />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(8,8,24,0.55)' },
  center: { flex: 1, justifyContent: 'center', padding: space[4] },
  sheet: { borderRadius: radius.lg, borderWidth: 1, padding: space[4], gap: space[4], maxWidth: 420, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  field: { borderWidth: 1, borderRadius: radius.md, textAlign: 'center', paddingVertical: space[2] },
  quickRow: { flexDirection: 'row', justifyContent: 'center', gap: space[2], flexWrap: 'wrap' },
  quick: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[2] },
});

import { BedDouble, CalendarDays, Clock3, Moon, Plus, Sunrise } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Dropdown } from './Dropdown';
import { RichChart } from './RichChart';
import { Button, Card, Chips, SectionTitle, Stepper, T } from './ui';
import { canPick, pickTimeOf } from '../lib/pickers';
import { nightWindow } from '../lib/sleep';
import { missingMornings, nightProblem, nudge, usualNight } from '../lib/sleepEdit';
import { formatClock, formatTime } from '../lib/schedule';
import { formatHours, monthlyHours, nightlyHours, plannedHours, recentNights, sleepRhythm } from '../lib/sleepStats';
import { useAysa } from '../store/useAysa';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const PAGE = 15;

/** Sleep over weeks and months: hours per night, usual bedtime and wake-up, and every night recorded. */
export function SleepHistory() {
  const { c } = useTheme();
  const sleep = useAysa((s) => s.sleep);
  const settings = useAysa((s) => s.settings);
  const [rhythmDays, setRhythmDays] = useState(7);
  const [shown, setShown] = useState(PAGE);
  // The night being added or fixed (filed under the morning you woke up).
  const [edit, setEdit] = useState<{ key: string; start: number; end: number; isNew: boolean } | null>(null);
  const setSleep = useAysa((s) => s.setSleep);
  const deleteSleep = useAysa((s) => s.deleteSleep);
  const [lastKey] = useState(() => nightWindow(settings, new Date()).morningKey);
  const missing = edit?.isNew ? missingMornings(sleep, new Date(`${lastKey}T12:00:00`), 30) : [];
  const startAdd = () => {
    const key = missingMornings(sleep, new Date(`${lastKey}T12:00:00`), 30)[0];
    if (key) setEdit({ key, ...usualNight(key, settings.sleepTime, settings.wakeTime), isNew: true });
  };
  const saveEdit = () => {
    if (!edit || nightProblem(edit.start, edit.end)) return;
    setSleep(edit.key, { start: edit.start, end: edit.end, confirmed: true, source: 'manual' });
    setEdit(null);
  };
  const editor = edit ? (
    <NightEditor
      edit={edit}
      missing={missing}
      canDelete={!edit.isNew && edit.key !== lastKey}
      onChange={setEdit}
      onPickDay={(key) => setEdit({ key, ...usualNight(key, settings.sleepTime, settings.wakeTime), isNew: true })}
      onSave={saveEdit}
      onDelete={() => {
        deleteSleep(edit.key);
        setEdit(null);
      }}
      onCancel={() => setEdit(null)}
    />
  ) : null;
  const addButton =
    !edit && missingMornings(sleep, new Date(`${lastKey}T12:00:00`), 30).length ? (
      <Button kind="outline" label="Add a missed night" icon={<Plus color={c.brand} size={18} strokeWidth={2} />} onPress={startAdd} />
    ) : null;

  const goal = plannedHours(settings.sleepTime, settings.wakeTime);
  const nights = useMemo(() => nightlyHours(sleep, 60), [sleep]);
  const months = useMemo(() => monthlyHours(sleep, 12), [sleep]);
  const all = useMemo(() => recentNights(sleep, 366), [sleep]);
  const rhythm = useMemo(() => sleepRhythm(recentNights(sleep, rhythmDays)), [sleep, rhythmDays]);
  const anyMonths = months.some((m) => m.nights > 0);

  return (
    <>
      {!all.length ? (
        <Card style={{ gap: space[2], alignItems: 'flex-start' }}>
          <Moon color={c.brand} size={28} strokeWidth={1.75} />
          <T v="title">No nights yet</T>
          <T v="body" color={c.muted}>
            Aysa reads your sleep from when you stop and start using your phone, or you can add a night yourself with “Add it myself”
            under Last night. Your weeks and months will show up here.
          </T>
        </Card>
      ) : null}
      {!all.length ? (
        edit?.isNew ? editor : addButton
      ) : (
        <>
          <SectionTitle>Hours slept</SectionTitle>
          <RichChart
            data={nights}
            unit=""
            goal={goal}
            goalLabel="Your target"
            perLabel="Per night"
            recordedOnly
            short={(n) => (n ? n.toFixed(1).replace(/\.0$/, '') : '')}
            long={formatHours}
          />

          <SectionTitle>Your rhythm</SectionTitle>
          <Card style={{ gap: space[4] }}>
            <Chips<number>
              options={[
                { label: '7 days', value: 7 },
                { label: '30 days', value: 30 },
                { label: '90 days', value: 90 },
              ]}
              value={rhythmDays}
              onChange={setRhythmDays}
            />
            {rhythm ? (
              <>
                <View style={styles.grid}>
                  <Tile icon={<BedDouble color={c.brand} size={20} strokeWidth={1.75} />} label="Usual bedtime" value={formatClock(rhythm.bedtime)} />
                  <Tile icon={<Sunrise color={c.sun} size={20} strokeWidth={1.75} />} label="Usual wake-up" value={formatClock(rhythm.wake)} />
                  <Tile icon={<Moon color={c.brand} size={20} strokeWidth={1.75} />} label="Per night" value={formatHours(rhythm.hours)} />
                  <Tile
                    icon={<Clock3 color={c.muted} size={20} strokeWidth={1.75} />}
                    label="Bedtime varies"
                    value={rhythm.nights > 1 ? `± ${formatHours(rhythm.spreadMin / 60)}` : '—'}
                  />
                </View>
                <T v="body" color={c.muted}>
                  {rhythm.nights} {rhythm.nights === 1 ? 'night' : 'nights'} recorded.{' '}
                  {rhythm.nights < 2
                    ? ''
                    : rhythm.spreadMin <= 30
                      ? 'Your bedtime is steady. Keep it up.'
                      : rhythm.spreadMin <= 60
                        ? 'Fairly regular. Going to bed at the same time helps you fall asleep faster.'
                        : 'Your bedtime moves a lot. Try to keep it within half an hour each night.'}
                  {rhythm.hours < goal - 0.5 ? ` You sleep about ${formatHours(goal - rhythm.hours)} less than your target.` : ''}
                </T>
              </>
            ) : (
              <T v="body" color={c.muted}>
                No nights recorded in the last {rhythmDays} days.
              </T>
            )}
          </Card>

          {anyMonths ? (
            <>
              <SectionTitle>Month by month</SectionTitle>
              <RichChart
                data={months}
                unit=""
                step="month"
                goal={goal}
                goalLabel="Your target"
                perLabel="Per night"
                recordedOnly
                short={(n) => (n ? n.toFixed(1).replace(/\.0$/, '') : '')}
                long={formatHours}
              />
            </>
          ) : null}

          <SectionTitle right={<T v="label" color={c.muted}>{`${all.length} nights`}</T>}>Every night</SectionTitle>
          <T v="caption" color={c.muted}>
            Tap a night to fix its times or delete it.
          </T>
          {edit?.isNew ? editor : addButton}
          <Card style={{ gap: 0, paddingVertical: space[1] }}>
            {all.slice(0, shown).map((n, i) => {
              const hours = (n.end - n.start) / 3_600_000;
              const short = hours < goal - 1;
              return (
                <View key={n.key} style={i < Math.min(shown, all.length) - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
                <Pressable
                  style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${dayName(n.key)}: ${formatHours(hours)}, ${formatTime(new Date(n.start))} to ${formatTime(new Date(n.end))}${n.confirmed ? '' : ', guessed'}. Tap to change`}
                  onPress={() => setEdit(edit?.key === n.key ? null : { key: n.key, start: n.start, end: n.end, isNew: false })}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="task" numberOfLines={1}>
                      {dayName(n.key)}
                    </T>
                    <T v="caption" color={c.muted} numberOfLines={1}>
                      {formatTime(new Date(n.start))} → {formatTime(new Date(n.end))}
                      {n.confirmed || n.source === 'manual' ? '' : ' · guessed'}
                    </T>
                  </View>
                  <View style={[styles.pill, { backgroundColor: short ? `${c.sun}26` : c.brandTint }]}>
                    <T v="label" color={short ? c.sun : c.brand}>
                      {formatHours(hours)}
                    </T>
                  </View>
                </Pressable>
                {edit && !edit.isNew && edit.key === n.key ? <View style={{ paddingBottom: space[3] }}>{editor}</View> : null}
                </View>
              );
            })}
          </Card>
          {shown < all.length ? (
            <View style={{ flexDirection: 'row', gap: space[3] }}>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label={`Show ${Math.min(PAGE, all.length - shown)} more`} onPress={() => setShown(shown + PAGE)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button kind="text" label={`Show all ${all.length}`} onPress={() => setShown(all.length)} />
              </View>
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

/** Bedtime and wake-up for one night, with Save, Delete and Cancel. For a new night, also which night. */
function NightEditor({
  edit,
  missing,
  canDelete,
  onChange,
  onPickDay,
  onSave,
  onDelete,
  onCancel,
}: {
  edit: { key: string; start: number; end: number; isNew: boolean };
  missing: string[];
  canDelete: boolean;
  onChange: (e: { key: string; start: number; end: number; isNew: boolean }) => void;
  onPickDay: (key: string) => void;
  onSave: () => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const { c } = useTheme();
  const problem = nightProblem(edit.start, edit.end);
  const time = (which: 'start' | 'end', label: string) => (
    <View style={styles.editRow}>
      <T v="body" style={{ flex: 1 }}>
        {label}
      </T>
      <Stepper
        label={label.toLowerCase()}
        value={formatTime(new Date(edit[which]))}
        onMinus={() => onChange({ ...edit, [which]: nudge(edit[which], -15) })}
        onPlus={() => onChange({ ...edit, [which]: nudge(edit[which], 15) })}
        onPressValue={
          canPick ? () => pickTimeOf(new Date(edit[which]), label).then((d) => d && onChange({ ...edit, [which]: d.getTime() })) : undefined
        }
      />
    </View>
  );
  return (
    <Card style={{ gap: space[3], backgroundColor: c.surface }}>
      <T v="task">{edit.isNew ? 'Add a missed night' : `Night before ${dayName(edit.key)}`}</T>
      {edit.isNew ? (
        <Dropdown<string>
          label="Woke up on"
          value={edit.key}
          icon={<CalendarDays color={c.brand} size={18} strokeWidth={1.75} />}
          options={missing.map((k) => ({ value: k, label: dayName(k) }))}
          onChange={onPickDay}
        />
      ) : null}
      {time('start', 'Bedtime')}
      {time('end', 'Woke up')}
      <T v="caption" color={problem ? c.danger : c.muted}>
        {problem ?? `${formatHours((edit.end - edit.start) / 3_600_000)} of sleep`}
      </T>
      <View style={styles.editRow}>
        {canDelete ? (
          <View style={{ flex: 1 }}>
            <Button kind="text" label="Delete" onPress={onDelete} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Button kind="outline" label="Cancel" onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Save" onPress={onSave} disabled={!!problem} />
        </View>
      </View>
    </Card>
  );
}

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.surface }]}>
      {icon}
      <T v="caption" color={c.muted} numberOfLines={1}>
        {label}
      </T>
      <T v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </T>
    </View>
  );
}

/** The morning a night belongs to, e.g. "Wed, 2 Dec". */
function dayName(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  editRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  tile: { flexBasis: '46%', flexGrow: 1, gap: 4, padding: space[3], borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  pill: { borderRadius: 999, paddingHorizontal: space[3], paddingVertical: 4 },
});

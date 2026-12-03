import { router } from 'expo-router';
import { BedDouble, ChevronLeft, Clock3, Moon, Sunrise } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RichChart } from '../components/RichChart';
import { Button, Card, Chips, Screen, SectionTitle, T } from '../components/ui';
import { formatClock, formatTime } from '../lib/schedule';
import { formatHours, monthlyHours, nightlyHours, plannedHours, recentNights, sleepRhythm } from '../lib/sleepStats';
import { useAysa } from '../store/useAysa';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const PAGE = 15;

/** Sleep over weeks and months: hours per night, usual bedtime and wake-up, and every night recorded. */
export default function SleepPage() {
  const { c } = useTheme();
  const sleep = useAysa((s) => s.sleep);
  const settings = useAysa((s) => s.settings);
  const [rhythmDays, setRhythmDays] = useState(7);
  const [shown, setShown] = useState(PAGE);

  const goal = plannedHours(settings.sleepTime, settings.wakeTime);
  const nights = useMemo(() => nightlyHours(sleep, 60), [sleep]);
  const months = useMemo(() => monthlyHours(sleep, 12), [sleep]);
  const all = useMemo(() => recentNights(sleep, 366), [sleep]);
  const rhythm = useMemo(() => sleepRhythm(recentNights(sleep, rhythmDays)), [sleep, rhythmDays]);
  const anyMonths = months.some((m) => m.nights > 0);

  return (
    <Screen>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => router.back()} style={styles.back}>
          <ChevronLeft color={c.ink} size={26} strokeWidth={1.75} />
        </Pressable>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Sleep
        </T>
      </View>

      {!all.length ? (
        <Card style={{ gap: space[2], alignItems: 'flex-start' }}>
          <Moon color={c.brand} size={28} strokeWidth={1.75} />
          <T v="title">No nights yet</T>
          <T v="body" color={c.muted}>
            Aysa reads your sleep from when you stop and start using your phone, or you can add a night yourself from “Last night” on
            the Today screen. Your weeks and months will show up here.
          </T>
        </Card>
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
          <Card style={{ gap: 0, paddingVertical: space[1] }}>
            {all.slice(0, shown).map((n, i) => {
              const hours = (n.end - n.start) / 3_600_000;
              const short = hours < goal - 1;
              return (
                <View
                  key={n.key}
                  style={[styles.row, i < Math.min(shown, all.length) - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}
                  accessible
                  accessibilityLabel={`${dayName(n.key)}: ${formatHours(hours)}, ${formatTime(new Date(n.start))} to ${formatTime(new Date(n.end))}${n.confirmed ? '' : ', guessed'}`}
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
    </Screen>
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
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  tile: { flexBasis: '46%', flexGrow: 1, gap: 4, padding: space[3], borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  pill: { borderRadius: 999, paddingHorizontal: space[3], paddingVertical: 4 },
});

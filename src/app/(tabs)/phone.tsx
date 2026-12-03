import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { Dropdown } from '../../components/Dropdown';
import { LimitsSection } from '../../components/LimitsSection';
import { PeriodNav } from '../../components/PeriodNav';
import { RichChart } from '../../components/RichChart';
import { Card, Chips, Screen, SectionTitle, T } from '../../components/ui';
import { AysaBlocker } from '../../../modules/aysa-usage/blocker';
import { UsageAccessCard } from '../../components/UsageAccessCard';
import type { AppUsage } from '../../../modules/aysa-usage';
import { countUnlocks, formatDuration } from '../../lib/phone';
import { periodBounds, shiftPeriod } from '../../lib/money/money';
import { useAppIcon, useDayUsage, usePhoneStatus, useRangeUsage, useWeekTotals } from '../../lib/usePhone';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Phone() {
  const { c } = useTheme();
  const { status } = usePhoneStatus();
  const allowed = !!status?.usageAccess;
  const [period, setPeriod] = useState<'day' | 'week'>('day');
  const [anchor, setAnchor] = useState(() => new Date());
  const { from, to } = periodBounds(period, anchor);
  const prev = periodBounds(period, shiftPeriod(period, anchor, -1));
  const running = isRunning(to);
  const { data, loading } = useRangeUsage(from, to, allowed);
  // While today (or this week) is still going, compare with the same stretch of the one before.
  const { data: other } = useRangeUsage(prev.from, prev.to, allowed, running ? from : undefined);
  const week = useWeekTotals(allowed, 14);
  const [tab, setTab] = useState<'usage' | 'limits'>('usage');
  const [serviceOn, setServiceOn] = useState(() => AysaBlocker.isServiceEnabled());
  const { data: todayData } = useDayUsage(0, allowed && tab === 'limits');

  if (!status) return <Screen>{null}</Screen>;

  const before =
    period === 'day' ? (running ? 'yesterday by this time' : 'the day before') : running ? 'last week by this time' : 'the week before';
  // Android keeps detailed app use for about a week, so older days come back empty.
  const tooOld = to < periodBounds('day', new Date()).from - 7 * 86_400_000;
  const unlocks = data ? countUnlocks(data.events, from, to) : 0;
  const diff = data && other ? data.totalMs - other.totalMs : 0;
  const empty = !!data && data.totalMs === 0;
  const max = data?.apps[0]?.totalMs ?? 1;

  return (
    <Screen>
      <T v="display" accessibilityRole="header">
        Phone
      </T>

      <Chips<'usage' | 'limits'>
        options={[
          { label: 'Screen time', value: 'usage' },
          { label: 'Limits', value: 'limits' },
        ]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setServiceOn(AysaBlocker.isServiceEnabled());
        }}
      />

      {!allowed ? (
        <UsageAccessCard native={status.native} why="To show your screen time and which apps you use," />
      ) : tab === 'limits' ? (
        <LimitsSection apps={todayData?.apps ?? []} serviceOn={serviceOn} onRefresh={() => setServiceOn(AysaBlocker.isServiceEnabled())} />
      ) : (
        <>
          <Dropdown<'day' | 'week'>
            label="Show"
            value={period}
            icon={<CalendarDays color={c.brand} size={18} strokeWidth={1.75} />}
            options={[
              { label: 'Day', value: 'day' },
              { label: 'Week', value: 'week' },
            ]}
            onChange={(p) => {
              setPeriod(p);
              setAnchor(new Date());
            }}
          />
          <View style={{ marginTop: -space[3] }}>
            <PeriodNav period={period} anchor={anchor} onChange={setAnchor} />
          </View>

          <Card style={styles.summary}>
            {loading && !data ? (
              <ActivityIndicator color={c.brand} />
            ) : empty && tooOld ? (
              <T v="body" color={c.muted} style={{ flex: 1 }}>
                Nothing to show for this {period}. Android keeps app use for about a week, so older days are cleared.
              </T>
            ) : (
              <>
                <View style={styles.stat}>
                  <T v="caption" color={c.muted}>
                    SCREEN TIME
                  </T>
                  <T v="display">{formatDuration(data?.totalMs ?? 0)}</T>
                  {other && !empty && other.totalMs > 0 ? (
                    <T v="caption" color={c.muted}>
                      {Math.abs(diff) < 5 * 60_000
                        ? `About the same as ${before}`
                        : `${formatDuration(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${before}`}
                    </T>
                  ) : null}
                </View>
                <View style={styles.stat}>
                  <T v="caption" color={c.muted}>
                    UNLOCKS
                  </T>
                  <T v="display">{unlocks}</T>
                  <T v="caption" color={c.muted}>
                    times you opened the phone
                  </T>
                </View>
              </>
            )}
          </Card>

          {week.length ? (
            <>
              <SectionTitle>Screen time</SectionTitle>
              <RichChart
                data={week.map((d) => ({ key: d.day.toISOString(), day: d.day, value: d.ms / 3_600_000 }))}
                unit=""
                lowerIsBetter
                ranges={[7, 14]}
                short={(h) => `${Math.round(h * 10) / 10}h`}
                long={(h) => (h >= 10 ? `${Math.round(h)}h` : formatDuration(h * 3_600_000).replace(/ min$/, 'm'))}
              />
            </>
          ) : null}

          <SectionTitle>Apps</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {data && data.apps.length === 0 ? (
              <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
                {tooOld ? 'Too far back: Android keeps about a week.' : 'No app use recorded yet.'}
              </T>
            ) : (
              (data?.apps ?? []).slice(0, 15).map((a, i, arr) => (
                <AppRow key={a.packageName} app={a} max={max} last={i === arr.length - 1} />
              ))
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

function isRunning(end: number) {
  return Date.now() < end;
}

function AppRow({ app, max, last }: { app: AppUsage; max: number; last: boolean }) {
  const { c } = useTheme();
  const icon = useAppIcon(app.packageName);
  return (
    <View style={[styles.appRow, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
      {icon ? (
        <Image source={{ uri: icon }} style={styles.icon} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[styles.icon, { backgroundColor: c.brandTint }]} />
      )}
      <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
          <T v="task" numberOfLines={1} style={{ flex: 1 }}>
            {app.label}
          </T>
          <T v="label" color={c.ink}>
            {formatDuration(app.totalMs)}
          </T>
        </View>
        <View style={[styles.track, { backgroundColor: c.brandTint }]}>
          <View style={{ width: `${Math.max(2, (app.totalMs / max) * 100)}%`, height: '100%', backgroundColor: c.brand, borderRadius: radius.pill }} />
        </View>
        <T v="caption" color={c.muted}>
          Opened {app.opens} {app.opens === 1 ? 'time' : 'times'}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', gap: space[4], flexWrap: 'wrap' },
  stat: { flex: 1, minWidth: 130, gap: space[1] },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  icon: { width: 36, height: 36, borderRadius: radius.md },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  barTrack: { width: 20, height: 120, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
});

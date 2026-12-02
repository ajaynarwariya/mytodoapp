import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { LimitsSection } from '../../components/LimitsSection';
import { Card, Chips, Screen, SectionTitle, T } from '../../components/ui';
import { AysaBlocker } from '../../../modules/aysa-usage/blocker';
import { UsageAccessCard } from '../../components/UsageAccessCard';
import type { AppUsage } from '../../../modules/aysa-usage';
import { countUnlocks, formatDuration } from '../../lib/phone';
import { dayRange, useAppIcon, useDayUsage, usePhoneStatus, useWeekTotals } from '../../lib/usePhone';
import { radius, space } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Phone() {
  const { c } = useTheme();
  const { status } = usePhoneStatus();
  const allowed = !!status?.usageAccess;
  const [offset, setOffset] = useState<0 | -1>(0);
  const { data, loading } = useDayUsage(offset, allowed);
  const { data: other } = useDayUsage(offset === 0 ? -1 : -2, allowed);
  const week = useWeekTotals(allowed);
  const [tab, setTab] = useState<'usage' | 'limits'>('usage');
  const [serviceOn, setServiceOn] = useState(() => AysaBlocker.isServiceEnabled());
  const { data: todayData } = useDayUsage(0, allowed && tab === 'limits');

  if (!status) return <Screen>{null}</Screen>;

  const { from, to } = dayRange(offset);
  const unlocks = data ? countUnlocks(data.events, from, to) : 0;
  const diff = data && other ? data.totalMs - other.totalMs : 0;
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
          <Chips<0 | -1>
            options={[
              { label: 'Today', value: 0 },
              { label: 'Yesterday', value: -1 },
            ]}
            value={offset}
            onChange={setOffset}
          />

          <Card style={styles.summary}>
            {loading && !data ? (
              <ActivityIndicator color={c.brand} />
            ) : (
              <>
                <View style={styles.stat}>
                  <T v="caption" color={c.muted}>
                    SCREEN TIME
                  </T>
                  <T v="display">{formatDuration(data?.totalMs ?? 0)}</T>
                  {other ? (
                    <T v="caption" color={c.muted}>
                      {Math.abs(diff) < 5 * 60_000
                        ? `About the same as ${offset === 0 ? 'yesterday' : 'the day before'}`
                        : `${formatDuration(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${offset === 0 ? 'yesterday' : 'the day before'}`}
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
              <SectionTitle>Last 7 days</SectionTitle>
              <Card>
                <WeekChart week={week} />
              </Card>
            </>
          ) : null}

          <SectionTitle>Apps</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {data && data.apps.length === 0 ? (
              <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
                No app use recorded yet.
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

function WeekChart({ week }: { week: { day: Date; ms: number }[] }) {
  const { c } = useTheme();
  const max = Math.max(60 * 60_000, ...week.map((d) => d.ms));
  return (
    <View style={styles.chart}>
      {week.map((d, i) => {
        const isToday = i === week.length - 1;
        return (
          <View key={d.day.toISOString()} style={styles.barCol} accessibilityLabel={`${d.day.toLocaleDateString(undefined, { weekday: 'long' })}: ${formatDuration(d.ms)}`}>
            <T v="caption" color={c.muted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {Math.round(d.ms / 360_000) / 10}h
            </T>
            <View style={[styles.barTrack, { backgroundColor: c.brandTint }]}>
              <View style={{ height: Math.max(4, (d.ms / max) * 120), backgroundColor: isToday ? c.brand : c.muted, opacity: isToday ? 1 : 0.55, borderRadius: radius.sm }} />
            </View>
            <T v="label" color={isToday ? c.brand : c.muted} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {isToday ? 'Today' : d.day.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
            </T>
          </View>
        );
      })}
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

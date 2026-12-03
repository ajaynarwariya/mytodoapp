import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Card, Chips, T } from './ui';
import { fonts, radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export interface ChartDay {
  key: string;
  day: Date;
  value: number;
}

const H = 170; // drawing height
const TOP = 22; // room for value labels

/**
 * A daily chart you can explore: 7 or 30 days, goal line, average line, tap a bar for that day,
 * and a summary (average, best day, days the goal was met, change against the period before).
 * `data` is oldest first and ends with today; pass twice the longest range to compare periods.
 */
export function RichChart({
  data,
  goal,
  unit,
  short = (n) => String(n),
  long = (n) => n.toLocaleString('en-IN'),
}: {
  data: ChartDay[];
  goal: number;
  unit: string;
  /** Compact number for bar labels, e.g. 6.2k. */
  short?: (n: number) => string;
  /** Full number for the summary. */
  long?: (n: number) => string;
}) {
  const { c } = useTheme();
  const [range, setRange] = useState<7 | 30>(7);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const days = data.slice(-range);
  const before = data.slice(-range * 2, -range);
  const total = days.reduce((n, d) => n + d.value, 0);
  const avg = total / days.length;
  const best = days.reduce((b, d) => (d.value > b.value ? d : b), days[0]);
  const met = days.filter((d) => d.value >= goal).length;
  const prevAvg = before.length === range ? before.reduce((n, d) => n + d.value, 0) / range : null;
  const change = prevAvg && prevAvg > 0 ? Math.round(((avg - prevAvg) / prevAvg) * 100) : null;
  const max = Math.max(goal * 1.15, ...days.map((d) => d.value), 1);

  const sel = days.find((d) => d.key === picked) ?? days[days.length - 1];
  const selIndex = days.indexOf(sel);
  const isToday = (i: number) => i === days.length - 1;
  const dayName = (d: ChartDay, i: number) =>
    isToday(i) ? 'Today' : d.day.toLocaleDateString(undefined, range === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' });

  // Bars use the width minus a right gutter that holds the Goal / Avg labels, so labels never sit on bars.
  const GUTTER = 46;
  const plotW = Math.max(0, width - GUTTER);
  const slot = plotW / days.length;
  const barW = Math.max(4, Math.min(30, slot * (range === 7 ? 0.56 : 0.62)));
  const y = (v: number) => TOP + (H - TOP) * (1 - v / max);
  const goalY = y(goal);
  const avgY = y(avg);

  const stat = (label: string, value: string, sub?: string) => (
    <View style={[styles.stat, { backgroundColor: c.surface }]}>
      <T v="caption" color={c.muted} numberOfLines={1}>
        {label}
      </T>
      <T v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </T>
      {sub ? (
        <T v="caption" color={c.muted} numberOfLines={1}>
          {sub}
        </T>
      ) : null}
    </View>
  );

  return (
    <Card style={{ gap: space[4] }}>
      <Chips<7 | 30>
        options={[
          { label: '7 days', value: 7 },
          { label: '30 days', value: 30 },
        ]}
        value={range}
        onChange={(r) => {
          setRange(r);
          setPicked(null);
        }}
      />

      <View style={styles.stats}>
        {stat('Daily average', long(Math.round(avg)), unit)}
        {stat('Best day', long(best.value), best.value > 0 ? dayName(best, days.indexOf(best)) : '—')}
        {stat('Goal met', `${met} of ${days.length}`, 'days')}
      </View>

      {change != null ? (
        <View style={styles.trend}>
          {change >= 0 ? <TrendingUp color={c.brand} size={18} strokeWidth={2} /> : <TrendingDown color={c.sun} size={18} strokeWidth={2} />}
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            {change === 0 ? 'Same as' : `${Math.abs(change)}% ${change > 0 ? 'more than' : 'less than'}`} the {range} days before
          </T>
        </View>
      ) : null}

      <View style={[styles.detail, { backgroundColor: c.brandTint }]} accessibilityLiveRegion="polite">
        <T v="label" color={c.brand}>
          {sel.day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
        </T>
        <T v="task" color={c.ink}>
          {long(sel.value)} {unit} · {goal > 0 ? `${Math.round((sel.value / goal) * 100)}% of goal` : ''}
        </T>
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H + 24 }}>
        {width > 0 ? (
          <>
            <Svg width={width} height={H + 24}>
              <Defs>
                <LinearGradient id="barHit" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.brand} stopOpacity="1" />
                  <Stop offset="1" stopColor={c.brand} stopOpacity="0.55" />
                </LinearGradient>
                <LinearGradient id="barMiss" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.muted} stopOpacity="0.75" />
                  <Stop offset="1" stopColor={c.muted} stopOpacity="0.3" />
                </LinearGradient>
              </Defs>
              {days.map((d, i) => {
                const x = slot * i + (slot - barW) / 2;
                const top = d.value > 0 ? y(d.value) : H - 3;
                const on = i === selIndex;
                return (
                  <G key={d.key}>
                    <Rect x={x} y={TOP} width={barW} height={H - TOP} rx={Math.min(8, barW / 2)} fill={c.brandTint} opacity={on ? 1 : 0.6} />
                    <Rect
                      x={x}
                      y={top}
                      width={barW}
                      height={Math.max(3, H - top)}
                      rx={Math.min(8, barW / 2)}
                      fill={d.value >= goal ? 'url(#barHit)' : 'url(#barMiss)'}
                      stroke={on ? c.ink : 'none'}
                      strokeWidth={on ? 1.5 : 0}
                    />
                  </G>
                );
              })}
              <Line x1={0} x2={plotW} y1={goalY} y2={goalY} stroke={c.brand} strokeWidth={1.5} strokeDasharray="6 5" />
              <SvgText x={width - 2} y={goalY + 4} fill={c.brand} fontSize={11} fontFamily={fonts.bodySemi} textAnchor="end">
                {`Goal ${short(goal)}`}
              </SvgText>
              {avg > 0 ? (
                <>
                  <Line x1={0} x2={plotW} y1={avgY} y2={avgY} stroke={c.sun} strokeWidth={1.2} strokeDasharray="2 4" />
                  <SvgText x={width - 2} y={Math.abs(avgY - goalY) < 14 ? avgY + 13 : avgY + 4} fill={c.sun} fontSize={11} fontFamily={fonts.bodySemi} textAnchor="end">
                    {`Avg ${short(Math.round(avg))}`}
                  </SvgText>
                </>
              ) : null}
              {range === 7
                ? days.map((d, i) =>
                    d.value > 0 ? (
                      <SvgText key={`v${d.key}`} x={slot * i + slot / 2} y={y(d.value) - 6} fill={c.muted} fontSize={11} fontFamily={fonts.body} textAnchor="middle">
                        {short(d.value)}
                      </SvgText>
                    ) : null,
                  )
                : null}
              {days.map((d, i) =>
                range === 7 || i % 7 === (days.length - 1) % 7 ? (
                  <SvgText
                    key={`l${d.key}`}
                    // The last label hugs the right edge so "Today" is never cut off in the 30-day view.
                    x={range === 30 && isToday(i) ? plotW + 4 : slot * i + slot / 2}
                    y={H + 18}
                    fill={i === selIndex || isToday(i) ? c.brand : c.muted}
                    fontSize={12}
                    fontFamily={i === selIndex ? fonts.bodySemi : fonts.body}
                    textAnchor={range === 30 && isToday(i) ? 'end' : 'middle'}
                  >
                    {dayName(d, i)}
                  </SvgText>
                ) : null,
              )}
            </Svg>
            {/* Tap targets over each bar */}
            <View style={styles.hits}>
              {days.map((d, i) => (
                <Pressable
                  key={d.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}: ${long(d.value)} ${unit}`}
                  onPress={() => setPicked(d.key)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: c.brand }]} />
        <T v="caption" color={c.muted}>
          Goal reached
        </T>
        <View style={[styles.swatch, { backgroundColor: c.muted, opacity: 0.6 }]} />
        <T v="caption" color={c.muted}>
          Below goal
        </T>
        <View style={[styles.dash, { borderColor: c.sun }]} />
        <T v="caption" color={c.muted}>
          Average
        </T>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space[2] },
  stat: { flex: 1, minWidth: 0, borderRadius: radius.md, padding: space[3], gap: 2 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  detail: { borderRadius: radius.md, paddingHorizontal: space[3], paddingVertical: space[2], gap: 2 },
  hits: { position: 'absolute', top: 0, left: 0, right: 46, bottom: 0, flexDirection: 'row' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  dash: { width: 16, borderTopWidth: 2, borderStyle: 'dashed', marginLeft: space[2] },
});

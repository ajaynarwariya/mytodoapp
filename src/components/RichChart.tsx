import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { useId, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Card, Chips, T } from './ui';
import { statsNeedSmallText } from '../lib/chartText';
import { fonts, radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export interface ChartDay {
  key: string;
  /** The day, or the first day of the month when `step` is 'month'. */
  day: Date;
  value: number;
}

const H = 170; // drawing height
const TOP = 22; // room for value labels
const GUTTER = 50; // right side, holds the Goal / Avg labels so they never sit on bars

/**
 * The app's chart: switch range (e.g. 7 / 30 days or 6 / 12 months), see a summary (average, highest,
 * how often the goal was met, change against the period before), a goal or limit line, an average line,
 * and tap any bar for its details. `data` is oldest first and ends with the current day or month;
 * pass twice the longest range to compare with the period before.
 */
export function RichChart({
  data,
  unit,
  goal,
  goalLabel = 'Goal',
  lowerIsBetter = false,
  step = 'day',
  ranges = step === 'day' ? [7, 30] : [6, 12],
  short = (n) => String(Math.round(n)),
  long = (n) => Math.round(n).toLocaleString('en-IN'),
  recordedOnly = false,
  perLabel,
}: {
  data: ChartDay[];
  /** Word after a number, e.g. "glasses". Empty when `long` already says it (₹, h). */
  unit: string;
  /** Target to reach, or a limit to stay under when `lowerIsBetter`. */
  goal?: number;
  goalLabel?: string;
  /** Spending or screen time: less is good, more is shown as a warning. */
  lowerIsBetter?: boolean;
  step?: 'day' | 'month';
  ranges?: number[];
  /** Compact number for bar labels, e.g. 6.2k. */
  short?: (n: number) => string;
  /** Full number for the summary. */
  long?: (n: number) => string;
  /** Leave out empty days (nothing recorded, e.g. a night without sleep data) from averages and goal counts. */
  recordedOnly?: boolean;
  /** Label for the average, e.g. "Per night". */
  perLabel?: string;
}) {
  const { c } = useTheme();
  const [range, setRange] = useState(ranges[0]);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');

  const days = data.slice(-range);
  if (!days.length) return null;
  const before = data.slice(-range * 2, -range);
  const counted = recordedOnly ? days.filter((d) => d.value > 0) : days;
  const total = days.reduce((n, d) => n + d.value, 0);
  const avg = counted.length ? counted.reduce((n, d) => n + d.value, 0) / counted.length : 0;
  const high = days.reduce((b, d) => (d.value > b.value ? d : b), days[0]);
  const good = (v: number) => (goal == null ? true : lowerIsBetter ? v <= goal : v >= goal);
  const met = goal == null ? 0 : counted.filter((d) => good(d.value)).length;
  const prevCounted = recordedOnly ? before.filter((d) => d.value > 0) : before;
  const prevAvg =
    before.length === range && prevCounted.length ? prevCounted.reduce((n, d) => n + d.value, 0) / prevCounted.length : null;
  const change = prevAvg && prevAvg > 0 ? Math.round(((avg - prevAvg) / prevAvg) * 100) : null;
  const max = Math.max((goal ?? 0) * 1.15, ...days.map((d) => d.value), 1);

  const sel = days.find((d) => d.key === picked) ?? days[days.length - 1];
  const selIndex = days.indexOf(sel);
  const isNow = (i: number) => i === days.length - 1;
  const word = step === 'day' ? 'days' : 'months';
  const nowWord = step === 'day' ? 'Today' : 'This month';
  const name = (d: ChartDay, i: number) =>
    step === 'month'
      ? d.day.toLocaleDateString(undefined, { month: 'short' })
      : isNow(i)
        ? 'Today'
        : d.day.toLocaleDateString(undefined, range <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' });
  const fullName = (d: ChartDay) =>
    step === 'month'
      ? d.day.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : d.day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  const withUnit = (n: number) => `${long(n)}${unit ? ` ${unit}` : ''}`;
  // Show every label when they fit, otherwise every 7th counted back from the latest.
  const showLabel = (i: number) => days.length <= 12 || i % 7 === (days.length - 1) % 7;

  const plotW = Math.max(0, width - GUTTER);
  const slot = plotW / days.length;
  const barW = Math.max(4, Math.min(30, slot * (days.length <= 12 ? 0.56 : 0.62)));
  const y = (v: number) => TOP + (H - TOP) * (1 - v / max);
  const goalY = goal != null ? y(goal) : null;
  const avgY = y(avg);
  const upIsGood = !lowerIsBetter;

  // Long values ("5h 18m", "₹12,400") would be cut off in a narrow box: the whole row then uses a smaller size.
  const smallStats = statsNeedSmallText([long(avg), long(high.value), goal != null ? `${met} of ${counted.length}` : long(total)]);
  const stat = (label: string, value: string, sub?: string, small = false) => (
    <View style={[styles.stat, { backgroundColor: c.surface }]}>
      <T v="caption" color={c.muted} numberOfLines={1}>
        {label}
      </T>
      <T v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={small && { fontSize: 17, lineHeight: 27 }}>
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
      {ranges.length > 1 ? (
        <Chips<number>
          options={ranges.map((r) => ({ label: `${r} ${word}`, value: r }))}
          value={range}
          onChange={(r) => {
            setRange(r);
            setPicked(null);
          }}
        />
      ) : null}

      <View style={styles.stats}>
        {stat(perLabel ?? (step === 'day' ? 'Per day' : 'Average'), long(avg), unit || undefined, smallStats)}
        {stat(lowerIsBetter ? 'Highest' : 'Best', long(high.value), high.value > 0 ? name(high, days.indexOf(high)) : '—', smallStats)}
        {goal != null
          ? stat(lowerIsBetter ? `Within ${goalLabel.toLowerCase()}` : 'Goal met', `${met} of ${counted.length}`, recordedOnly ? 'recorded' : word, smallStats)
          : stat('Total', long(total), `${range} ${word}`, smallStats)}
      </View>

      {change != null ? (
        <View style={styles.trend}>
          {change >= 0 ? (
            <TrendingUp color={upIsGood ? c.brand : c.sun} size={18} strokeWidth={2} />
          ) : (
            <TrendingDown color={upIsGood ? c.sun : c.brand} size={18} strokeWidth={2} />
          )}
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            {change === 0 ? 'Same as' : `${Math.abs(change)}% ${change > 0 ? 'more than' : 'less than'}`} the {range} {word} before
          </T>
        </View>
      ) : null}

      <View style={[styles.detail, { backgroundColor: c.brandTint }]} accessibilityLiveRegion="polite">
        <T v="label" color={c.brand}>
          {isNow(selIndex) ? `${nowWord} · ${fullName(sel)}` : fullName(sel)}
        </T>
        <T v="task" color={c.ink}>
          {withUnit(sel.value)}
          {goal ? ` · ${Math.round((sel.value / goal) * 100)}% of ${goalLabel.toLowerCase()}` : ''}
        </T>
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H + 24 }}>
        {width > 0 ? (
          <>
            <Svg width={width} height={H + 24}>
              <Defs>
                <LinearGradient id={`good${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.brand} stopOpacity="1" />
                  <Stop offset="1" stopColor={c.brand} stopOpacity="0.5" />
                </LinearGradient>
                <LinearGradient id={`off${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={lowerIsBetter ? c.sun : c.muted} stopOpacity={lowerIsBetter ? '0.95' : '0.75'} />
                  <Stop offset="1" stopColor={lowerIsBetter ? c.sun : c.muted} stopOpacity="0.3" />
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
                      fill={good(d.value) ? `url(#good${gid})` : `url(#off${gid})`}
                      stroke={on ? c.ink : 'none'}
                      strokeWidth={on ? 1.5 : 0}
                    />
                  </G>
                );
              })}
              {goalY != null ? (
                <>
                  <Line x1={0} x2={plotW} y1={goalY} y2={goalY} stroke={lowerIsBetter ? c.sun : c.brand} strokeWidth={1.5} strokeDasharray="6 5" />
                  <SvgText x={width - 2} y={goalY + 4} fill={lowerIsBetter ? c.sun : c.brand} fontSize={11} fontFamily={fonts.bodySemi} textAnchor="end">
                    {`${goalLabel} ${short(goal ?? 0)}`}
                  </SvgText>
                </>
              ) : null}
              {avg > 0 ? (
                <>
                  <Line x1={0} x2={plotW} y1={avgY} y2={avgY} stroke={c.muted} strokeWidth={1.2} strokeDasharray="2 4" />
                  <SvgText
                    x={width - 2}
                    y={goalY != null && Math.abs(avgY - goalY) < 14 ? avgY + 13 : avgY + 4}
                    fill={c.muted}
                    fontSize={11}
                    fontFamily={fonts.bodySemi}
                    textAnchor="end"
                  >
                    {`Avg ${short(avg)}`}
                  </SvgText>
                </>
              ) : null}
              {days.length <= 12
                ? days.map((d, i) =>
                    d.value > 0 ? (
                      <SvgText key={`v${d.key}`} x={slot * i + slot / 2} y={y(d.value) - 6} fill={c.muted} fontSize={11} fontFamily={fonts.body} textAnchor="middle">
                        {short(d.value)}
                      </SvgText>
                    ) : null,
                  )
                : null}
              {days.map((d, i) =>
                showLabel(i) ? (
                  <SvgText
                    key={`l${d.key}`}
                    // The latest label hugs the right edge when bars are thin, so "Today" is never cut off.
                    x={days.length > 12 && isNow(i) ? plotW + 4 : slot * i + slot / 2}
                    y={H + 18}
                    fill={i === selIndex || isNow(i) ? c.brand : c.muted}
                    fontSize={12}
                    fontFamily={i === selIndex ? fonts.bodySemi : fonts.body}
                    textAnchor={days.length > 12 && isNow(i) ? 'end' : 'middle'}
                  >
                    {name(d, i)}
                  </SvgText>
                ) : null,
              )}
            </Svg>
            {/* Tap targets over each bar */}
            <View style={[styles.hits, { right: GUTTER }]}>
              {days.map((d) => (
                <Pressable
                  key={d.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${fullName(d)}: ${withUnit(d.value)}`}
                  onPress={() => setPicked(d.key)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.legend}>
        {goal != null ? (
          <>
            <View style={[styles.swatch, { backgroundColor: c.brand }]} />
            <T v="caption" color={c.muted}>
              {lowerIsBetter ? `Within ${goalLabel.toLowerCase()}` : 'Goal reached'}
            </T>
            <View style={[styles.swatch, { backgroundColor: lowerIsBetter ? c.sun : c.muted, opacity: lowerIsBetter ? 1 : 0.6 }]} />
            <T v="caption" color={c.muted}>
              {lowerIsBetter ? `Over ${goalLabel.toLowerCase()}` : 'Below goal'}
            </T>
          </>
        ) : null}
        <View style={[styles.dash, { borderColor: c.muted }]} />
        <T v="caption" color={c.muted}>
          Average
        </T>
        <T v="caption" color={c.muted} style={{ flexBasis: '100%' }}>
          Tap a bar to see that {step}.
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
  hits: { position: 'absolute', top: 0, left: 0, bottom: 0, flexDirection: 'row' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  dash: { width: 16, borderTopWidth: 2, borderStyle: 'dotted' },
});

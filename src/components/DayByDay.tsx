import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, T } from './ui';
import { formatINR } from '../lib/money/money';
import { space, radius } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const short = (n: number) => (n >= 100000 ? `${Math.round(n / 10000) / 10}L` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : `${Math.round(n)}`);

/**
 * What was spent on each day of the week or month, as a calendar. Darker squares are bigger spending days,
 * amber ones went over the daily budget. Tap a day to see only its payments; tap it again for the whole period.
 */
export function DayByDay({
  days,
  selected,
  onSelect,
  dailyBudget,
  unit,
  now,
}: {
  days: { from: number; spent: number; count: number }[];
  selected: number | null;
  onSelect: (from: number | null) => void;
  /** Monthly budget spread over the days of the month, if one is set. */
  dailyBudget?: number;
  unit: 'week' | 'month';
  now: number;
}) {
  const { c } = useTheme();
  if (!days.length) return null;
  const past = days.filter((d) => d.from <= now);
  const total = past.reduce((n, d) => n + d.spent, 0);
  const avg = past.length ? total / past.length : 0;
  const busiest = past.reduce<(typeof days)[number] | null>((b, d) => (d.spent > (b?.spent ?? 0) ? d : b), null);
  const noSpend = past.filter((d) => d.spent === 0).length;
  const max = Math.max(1, ...days.map((d) => d.spent));
  const lead = (new Date(days[0].from).getDay() + 6) % 7; // empty cells before the 1st (Monday first)
  const cells: ((typeof days)[number] | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const sel = days.find((d) => d.from === selected) ?? null;
  const dateText = (t: number, long = false) =>
    new Date(t).toLocaleDateString(undefined, long ? { weekday: 'long', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });

  return (
    <Card style={{ gap: space[3] }}>
      <View style={styles.stats}>
        <Stat label="Per day" value={formatINR(Math.round(avg))} />
        <Stat label="Busiest" value={busiest ? formatINR(busiest.spent) : '—'} sub={busiest ? dateText(busiest.from) : undefined} />
        <Stat label="No spend" value={String(noSpend)} sub={`of ${past.length}`} />
      </View>

      <View style={styles.row}>
        {WEEK.map((w, i) => (
          <T key={i} v="caption" color={c.muted} style={styles.head}>
            {w}
          </T>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const future = d.from > now;
            const over = dailyBudget != null && dailyBudget > 0 && d.spent > dailyBudget;
            const strength = d.spent > 0 ? 0.18 + 0.62 * (d.spent / max) : 0;
            const on = d.from === selected;
            const isToday = now >= d.from && now < d.from + 86_400_000;
            const date = new Date(d.from);
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: future }}
                accessibilityLabel={`${dateText(d.from, true)}: ${d.spent ? formatINR(d.spent) : 'nothing spent'}`}
                disabled={future}
                onPress={() => onSelect(on ? null : d.from)}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.square,
                    {
                      backgroundColor: d.spent ? `${over ? c.sun : c.brand}${alpha(strength)}` : c.surface,
                      borderColor: on ? c.ink : isToday ? c.brand : 'transparent',
                      opacity: future ? 0.35 : 1,
                    },
                  ]}
                >
                  <T v="caption" color={isToday ? c.brand : c.muted} style={{ fontSize: 11, lineHeight: 14 }}>
                    {date.getDate()}
                  </T>
                  <T v="label" color={c.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 11, lineHeight: 14 }}>
                    {d.spent ? short(d.spent) : future ? '' : '–'}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}

      {sel ? (
        <View style={[styles.detail, { backgroundColor: c.brandTint }]}>
          <View style={{ flex: 1 }}>
            <T v="label" color={c.brand}>
              {dateText(sel.from, true)}
            </T>
            <T v="task">
              {sel.spent ? `${formatINR(sel.spent)} spent · ${sel.count} ${sel.count === 1 ? 'payment' : 'payments'}` : 'Nothing spent'}
            </T>
          </View>
          <Button kind="text" label={`Whole ${unit}`} onPress={() => onSelect(null)} />
        </View>
      ) : (
        <T v="caption" color={c.muted}>
          Tap a day to see only its payments.{dailyBudget ? ` Amber days went over ${formatINR(Math.round(dailyBudget))} a day.` : ''}
        </T>
      )}
    </Card>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: c.surface }]}>
      <T v="caption" color={c.muted} numberOfLines={1}>
        {label}
      </T>
      <T v="task" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </T>
      {sub ? (
        <T v="caption" color={c.muted} numberOfLines={1}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}

/** Two-digit hex opacity for a colour (0..1). */
function alpha(a: number) {
  return Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space[2] },
  stat: { flex: 1, minWidth: 0, gap: 2, padding: space[2], borderRadius: radius.md },
  row: { flexDirection: 'row' },
  head: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, padding: 2 },
  square: { minHeight: 46, borderRadius: radius.sm + 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderRadius: radius.md, paddingLeft: space[3], paddingVertical: space[1] },
});

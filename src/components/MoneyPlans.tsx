import { router } from 'expo-router';
import { Check, HandCoins, PiggyBank, Plus, Receipt } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Bar } from './money';
import { Button, Card, SectionTitle, T } from './ui';
import { formatINR } from '../lib/money/money';
import { billStatus, debtTotals, goalProgress, monthlyCost, periodKey, type Bill } from '../lib/money/plans';
import { useMoney } from '../store/useMoney';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const KIND_LABEL: Record<Bill['kind'], string> = { bill: 'Bill', subscription: 'Subscription', emi: 'EMI', rent: 'Rent', card: 'Credit card' };

export function BillsSection() {
  const { c } = useTheme();
  const bills = useMoney((s) => s.bills);
  const markBillPaid = useMoney((s) => s.markBillPaid);
  const now = new Date();
  const active = bills.filter((b) => b.active);
  const subs = active.filter((b) => b.kind === 'subscription');
  const perMonth = active.reduce((n, b) => n + monthlyCost(b), 0);
  const subsPerMonth = subs.reduce((n, b) => n + monthlyCost(b), 0);
  const sorted = [...active].sort((a, b) => billStatus(a, now).due.getTime() - billStatus(b, now).due.getTime());

  return (
    <>
      <Card style={{ gap: space[1] }}>
        <T v="caption" color={c.muted}>
          FIXED COSTS PER MONTH
        </T>
        <T v="display">{formatINR(perMonth)}</T>
        <T v="body" color={c.muted}>
          {active.length} {active.length === 1 ? 'bill' : 'bills'}
          {subs.length ? ` · subscriptions ${formatINR(subsPerMonth)}/month (${formatINR(subsPerMonth * 12)} a year)` : ''}
        </T>
      </Card>
      <Button label="Add a bill or subscription" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'bill' } })} />
      {sorted.length === 0 ? (
        <Card>
          <T v="body" color={c.muted}>
            Add rent, electricity, phone recharge, EMIs, credit card dues and subscriptions like Netflix. Aysa reminds you before each one and marks it paid when the payment SMS arrives.
          </T>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 0 }}>
          {sorted.map((b, i) => {
            const st = billStatus(b, now);
            const period = periodKey(b, st.due);
            return (
              <View key={b.id} style={[styles.row, i < sorted.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
                <Pressable style={{ flex: 1, minWidth: 0 }} accessibilityRole="button" onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'bill', id: b.id } })}>
                  <T v="task" numberOfLines={1}>
                    {b.name}
                  </T>
                  <T v="caption" color={st.days < 0 ? c.priorityHigh : st.urgent ? c.priorityMedium : c.muted}>
                    {formatINR(b.amount)} · {KIND_LABEL[b.kind]} · {st.label}
                  </T>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${b.name} paid`}
                  onPress={() => markBillPaid(b.id, period, true)}
                  style={[styles.payBtn, { borderColor: c.line }]}
                >
                  <Check color={c.brand} size={18} strokeWidth={2} />
                  <T v="label" color={c.brand}>
                    Paid
                  </T>
                </Pressable>
              </View>
            );
          })}
        </Card>
      )}
      {bills.length ? (
        <T v="caption" color={c.muted}>
          Tap a bill to change it. Paid moves it to the next month.
        </T>
      ) : null}
    </>
  );
}

export function GoalsSection() {
  const { c } = useTheme();
  const goals = useMoney((s) => s.goals);
  const now = new Date();
  return (
    <>
      <Button label="New savings goal" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'goal' } })} />
      {goals.length === 0 ? (
        <Card style={styles.empty}>
          <PiggyBank color={c.brand} size={28} strokeWidth={1.75} />
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            Saving for a phone, a trip or an emergency fund? Set a target and a date, and Aysa tells you how much to put aside each month.
          </T>
        </Card>
      ) : (
        goals.map((g) => {
          const p = goalProgress(g, now);
          return (
            <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'goal', id: g.id } })}>
              <Card style={{ gap: space[2] }}>
                <View style={styles.inline}>
                  <T v="title" style={{ flex: 1 }}>
                    {g.name}
                  </T>
                  <T v="label" color={p.done ? c.brand : c.muted}>
                    {p.done ? 'Done 🎉' : `${Math.round(p.pct * 100)}%`}
                  </T>
                </View>
                <Bar value={g.saved} max={g.target} />
                <T v="body" color={c.muted}>
                  {formatINR(g.saved)} of {formatINR(g.target)}
                  {p.perMonth ? ` · save ${formatINR(p.perMonth)}/month for ${p.monthsLeft} ${p.monthsLeft === 1 ? 'month' : 'months'}` : ''}
                </T>
              </Card>
            </Pressable>
          );
        })
      )}
    </>
  );
}

export function LendSection() {
  const { c } = useTheme();
  const debts = useMoney((s) => s.debts);
  const saveDebt = useMoney((s) => s.saveDebt);
  const t = debtTotals(debts);
  const open = debts.filter((d) => !d.settled).sort((a, b) => b.date - a.date);
  const settled = debts.filter((d) => d.settled).slice(-10).reverse();
  return (
    <>
      <Card style={styles.totals}>
        <View style={{ flex: 1 }}>
          <T v="caption" color={c.muted}>
            OTHERS OWE YOU
          </T>
          <T v="stat" color={c.brand}>
            {formatINR(t.owedToMe)}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="caption" color={c.muted}>
            YOU OWE
          </T>
          <T v="stat" color={t.iOwe ? c.priorityHigh : c.ink}>
            {formatINR(t.iOwe)}
          </T>
        </View>
      </Card>
      <Button label="Add lent or borrowed money" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'debt' } })} />
      {open.length === 0 ? (
        <Card style={styles.empty}>
          <HandCoins color={c.brand} size={28} strokeWidth={1.75} />
          <T v="body" color={c.muted} style={{ flex: 1 }}>
            Note who owes you and whom you owe. Add a date and Aysa reminds you to ask, or to pay back.
          </T>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 0 }}>
          {open.map((d, i) => (
            <View key={d.id} style={[styles.row, i < open.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <Pressable style={{ flex: 1, minWidth: 0 }} accessibilityRole="button" onPress={() => router.push({ pathname: '/plan-edit', params: { kind: 'debt', id: d.id } })}>
                <T v="task" numberOfLines={1}>
                  {d.direction === 'lent' ? `${d.person} owes you` : `You owe ${d.person}`}
                </T>
                <T v="caption" color={c.muted} numberOfLines={1}>
                  {formatINR(d.amount)} · since {new Date(d.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  {d.due ? ` · due ${new Date(d.due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
                  {d.note ? ` · ${d.note}` : ''}
                </T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark settled with ${d.person}`}
                onPress={() => saveDebt({ ...d, settled: true })}
                style={[styles.payBtn, { borderColor: c.line }]}
              >
                <Check color={c.brand} size={18} strokeWidth={2} />
                <T v="label" color={c.brand}>
                  Settled
                </T>
              </Pressable>
            </View>
          ))}
        </Card>
      )}
      {settled.length ? (
        <>
          <SectionTitle>Settled</SectionTitle>
          <Card style={{ gap: space[2] }}>
            {settled.map((d) => (
              <View key={d.id} style={styles.inline}>
                <Receipt color={c.muted} size={16} strokeWidth={1.75} />
                <T v="caption" color={c.muted} style={{ flex: 1 }}>
                  {d.direction === 'lent' ? `${d.person} paid you back` : `You paid back ${d.person}`} {formatINR(d.amount)}
                </T>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 56 },
  payBtn: { flexDirection: 'row', alignItems: 'center', gap: space[1], borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space[3], minHeight: 40 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  empty: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  totals: { flexDirection: 'row', gap: space[4] },
});

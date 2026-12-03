import { File, Paths } from 'expo-file-system';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { ArrowLeftRight, CalendarDays, HandCoins, ReceiptText, Target, Wallet, ChevronRight, Landmark, MessageSquareText, Plus, Search, TriangleAlert } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Dropdown } from '../../components/Dropdown';
import { EmptyState } from '../../components/EmptyState';
import { PeriodNav, periodLabel as labelOfPeriod } from '../../components/PeriodNav';
import { RichChart } from '../../components/RichChart';
import { Bar, CategoryIcon, CategoryPicker, TxRow, txTitle } from '../../components/money';
import { BillsSection, GoalsSection, LendSection } from '../../components/MoneyPlans';
import { Button, Card, Screen, SectionTitle, Segmented, T } from '../../components/ui';
import { AysaSms, smsAvailable } from '../../../modules/aysa-usage/sms';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatINR,
  monthBounds,
  monthKey,
  monthlyTotals,
  dailySpent,
  groupByDay,
  periodBounds,
  shiftPeriod,
  summarizeRange,
  toCsv,
  txKind,
  type Period,
  type Tx,
} from '../../lib/money/money';
import { accountKeys, accountLabel, deriveAccounts, spentByAccount, totalBalance } from '../../lib/money/accounts';
import { importBankSms, refreshTransfers } from '../../lib/money/sync';
import { useMoney } from '../../store/useMoney';
import { radius, space, type } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

const PAGE = 15;

/** ₹1.2L, ₹5.8k, ₹300 */
const compactINR = (n: number) => (n >= 100000 ? `₹${Math.round(n / 10000) / 10}L` : n >= 1000 ? `₹${Math.round(n / 100) / 10}k` : `₹${Math.round(n)}`);

export default function Money() {
  const { c } = useTheme();
  const txs = useMoney((s) => s.txs);
  const budgets = useMoney((s) => s.budgets);
  const review = useMoney((s) => s.review);
  const smsAutoAdd = useMoney((s) => s.smsAutoAdd);
  const [period, setPeriod] = useState<Period>('month');
  const [anchor, setAnchor] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [smsOk, setSmsOk] = useState(AysaSms.hasPermission());
  // How many transactions to show; starts again at PAGE whenever the period, account or search changes.
  const [paging, setPaging] = useState({ key: '', n: PAGE });
  // A day picked in the Day by day calendar; forgotten when the period or account changes.
  const [dayPick, setDayPick] = useState({ key: '', from: 0 });
  const [section, setSection] = useState<'spending' | 'bills' | 'goals' | 'lend'>('spending');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const names = useMoney((s) => s.accountNames);
  const hidden = useMoney((s) => s.hiddenAccounts);
  const unreadCount = useMoney((s) => s.unread.length);
  const setTransfer = useMoney((s) => s.setTransfer);
  const accounts = useMemo(() => deriveAccounts(txs), [txs]);
  const balance = totalBalance(accounts, hidden);
  const keys = useMemo(() => accountKeys(txs), [txs]);
  const base = useMemo(() => (accountFilter === 'all' ? txs : txs.filter((t) => keys.get(t.id) === accountFilter)), [txs, keys, accountFilter]);
  const labelOf = (id: string) => {
    const k = keys.get(id);
    const a = k ? accounts.find((x) => x.key === k) : undefined;
    return a ? accountLabel(a, names) : null;
  };

  useFocusEffect(
    useCallback(() => {
      setSmsOk(AysaSms.hasPermission());
      refreshTransfers();
      importBankSms().catch(() => {});
    }, []),
  );

  const { from, to } = periodBounds(period, anchor);
  const periodKey = `${period}|${from}|${accountFilter}`;
  const pickedDay = dayPick.key === periodKey && dayPick.from ? dayPick.from : null;
  const listFrom = pickedDay ?? from;
  const listTo = pickedDay ? new Date(new Date(pickedDay).setDate(new Date(pickedDay).getDate() + 1)).getTime() : to;
  const perDay = useMemo(() => (period === 'week' || period === 'month' ? dailySpent(base, from, to) : []), [base, from, to, period]);
  const s = useMemo(() => summarizeRange(base, from, to), [base, from, to]);
  const month = monthKey(anchor);
  const { days } = monthBounds(month);
  const isCurrent = isNowBefore(to);
  const daysLeft = isCurrent ? days - new Date().getDate() + 1 : 0;
  const byAccount = useMemo(() => [...spentByAccount(base, from, to).entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), [base, from, to]);
  // Two years of months, so the chart can compare 12 months with the 12 before.
  const trend = useMemo(
    () =>
      monthlyTotals(base, month, 24).map((m) => {
        const [yy, mm] = m.key.split('-').map(Number);
        return { key: m.key, day: new Date(yy, mm - 1, 1), value: m.spent };
      }),
    [base, month],
  );
  const left = budgets.monthly > 0 ? budgets.monthly - s.spent : 0;
  const toReview = base.filter((t) => !t.reviewed && t.date >= from && t.date < to);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter(
      (t) =>
        t.date >= listFrom &&
        t.date < listTo &&
        (!q || `${t.merchant ?? ''} ${t.vpa ?? ''} ${t.note} ${t.category}`.toLowerCase().includes(q)),
    );
  }, [base, listFrom, listTo, query]);
  const listKey = `${periodKey}|${listFrom}|${query.trim()}`;
  const limit = paging.key === listKey ? paging.n : PAGE;
  const shown = list.slice(0, limit);
  const more = list.length - shown.length;
  const showMore = (n: number) => setPaging({ key: listKey, n: limit + n });
  const biggest = useMemo(() => list.filter((t) => txKind(t) === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5), [list]);
  const queryTotal = query.trim() ? list.filter((t) => t.type === 'debit' && !t.transfer).reduce((n, t) => n + t.amount, 0) : 0;

  const allowSms = async () => {
    const ok = await AysaSms.requestPermission();
    setSmsOk(ok);
    if (ok) importBankSms().catch(() => {});
  };

  const exportCsv = async () => {
    const file = new File(Paths.cache, `aysa-money-${periodLabel.replace(/[^\w]+/g, '-')}.csv`);
    file.create({ overwrite: true });
    file.write(toCsv(list));
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export expenses' });
  };

  const periodLabel = labelOfPeriod(period, from, to);
  const unit = { day: 'day', week: 'week', month: 'month', year: 'year' }[period];

  return (
    <Screen sticky={1}>
      <View style={styles.head}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Money
        </T>
        <Button label="Add" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push('/money-add')} />
      </View>

      <Segmented
        options={[
          { label: 'Spending', value: 'spending' as const, icon: (k) => <Wallet color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Bills', value: 'bills' as const, icon: (k) => <ReceiptText color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Goals', value: 'goals' as const, icon: (k) => <Target color={k} size={20} strokeWidth={1.75} /> },
          { label: 'Lend', value: 'lend' as const, icon: (k) => <HandCoins color={k} size={20} strokeWidth={1.75} /> },
        ]}
        value={section}
        onChange={setSection}
      />

      {section === 'bills' ? <BillsSection /> : null}
      {section === 'goals' ? <GoalsSection /> : null}
      {section === 'lend' ? <LendSection /> : null}
      {section !== 'spending' ? null : (
        <>

      <Pressable accessibilityRole="button" onPress={() => router.push('/accounts')}>
        <Card style={styles.inlineCard}>
          <Landmark color={c.brand} size={22} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              BANK BALANCE
            </T>
            <T v="title">{balance == null ? 'Not known yet' : formatINR(balance)}</T>
            <T v="caption" color={c.muted}>
              {accounts.length ? `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'} · tap to name them` : 'My accounts'}
            </T>
          </View>
          <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
        </Card>
      </Pressable>

      {unreadCount ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/accounts')}>
          <Card style={[styles.inlineCard, { borderColor: c.sun }]}>
            <TriangleAlert color={c.sun} size={20} strokeWidth={1.75} />
            <T v="body" style={{ flex: 1 }}>
              {unreadCount} bank {unreadCount === 1 ? 'SMS' : 'SMS'} Aysa couldn’t read. Tap to see and share {unreadCount === 1 ? 'it' : 'them'}.
            </T>
            <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
          </Card>
        </Pressable>
      ) : null}

      <View style={styles.pickRow}>
        {accounts.length > 1 ? (
          <View style={{ flex: 3, minWidth: 0 }}>
            <Dropdown
              label="Account"
              value={accountFilter}
              icon={<Landmark color={c.brand} size={18} strokeWidth={1.75} />}
              options={[
                { value: 'all', label: 'All accounts', hint: balance != null ? `${formatINR(balance)} in total` : undefined },
                ...accounts.map((a) => ({
                  value: a.key,
                  label: accountLabel(a, names),
                  hint: a.balance != null ? `Balance ${formatINR(a.balance)}` : a.isCard ? 'Card' : undefined,
                })),
              ]}
              onChange={setAccountFilter}
            />
          </View>
        ) : null}
        <View style={{ flex: 2, minWidth: 0 }}>
          <Dropdown<Period>
            label="Show"
            value={period}
            icon={<CalendarDays color={c.brand} size={18} strokeWidth={1.75} />}
            options={[
              { label: 'Day', value: 'day' },
              { label: 'Week', value: 'week' },
              { label: 'Month', value: 'month' },
              { label: 'Year', value: 'year' },
            ]}
            onChange={(p) => {
              setPeriod(p);
              setAnchor(new Date());
            }}
          />
        </View>
      </View>

      <View style={styles.month}>
        <PeriodNav period={period} anchor={anchor} onChange={setAnchor} />
      </View>
      {perDay.length ? (
        <Dropdown<string>
          label="Day"
          value={String(pickedDay ?? 0)}
          icon={<CalendarDays color={c.brand} size={18} strokeWidth={1.75} />}
          options={[
            { value: '0', label: `All days of the ${unit}`, hint: `${formatINR(s.spent)} spent` },
            ...perDay
              .filter((d) => !isNowBefore(d.from))
              .reverse()
              .map((d) => ({
                value: String(d.from),
                label: labelOfPeriod('day', d.from, d.from + 86_400_000),
                hint: d.spent ? `${formatINR(d.spent)} spent · ${d.count} ${d.count === 1 ? 'payment' : 'payments'}` : 'Nothing spent',
              })),
          ]}
          onChange={(d) => setDayPick({ key: periodKey, from: Number(d) })}
        />
      ) : null}

      <Card style={{ gap: space[3] }}>
        <View style={styles.stats}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              TOTAL EXPENSES
            </T>
            <T v="display">{formatINR(s.spent)}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="caption" color={c.muted}>
              INCOME
            </T>
            <T v="stat" color={c.brand}>
              {formatINR(s.income)}
            </T>
          </View>
        </View>
        <View style={[styles.stats, { borderTopWidth: 1, borderTopColor: c.line, paddingTop: space[3] }]}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              SAVED / INVESTED
            </T>
            <T v="task">{formatINR(s.invested)}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="caption" color={c.muted}>
              LEFT OVER
            </T>
            <T v="task" color={s.leftOver < 0 ? c.priorityHigh : c.ink}>
              {formatINR(s.leftOver)}
            </T>
          </View>
        </View>
        {s.refunds > 0 ? (
          <T v="caption" color={c.muted}>
            {formatINR(s.refunds)} refunds and cashback already taken off your expenses.
          </T>
        ) : null}
        {s.cardBills > 0 ? (
          <T v="caption" color={c.muted}>
            {formatINR(s.cardBills)} credit card bills paid. Not counted again: the card purchases are already in expenses.
          </T>
        ) : null}
        {s.moved > 0 ? (
          <View style={styles.inline}>
            <ArrowLeftRight color={c.muted} size={16} strokeWidth={1.75} />
            <T v="caption" color={c.muted} style={{ flex: 1 }}>
              {formatINR(s.moved)} moved between your own accounts. Not counted as spent or income.
            </T>
          </View>
        ) : null}
        {budgets.monthly > 0 && period === 'month' ? (
          <>
            <Bar value={s.spent} max={budgets.monthly} over={s.spent > budgets.monthly} />
            <T v="body" color={left < 0 ? c.priorityHigh : c.muted}>
              {left >= 0
                ? `${formatINR(left)} left of ${formatINR(budgets.monthly)}${isCurrent && daysLeft > 0 ? ` · about ${formatINR(left / daysLeft)} a day` : ''}`
                : `${formatINR(-left)} over your ${formatINR(budgets.monthly)} budget`}
            </T>
          </>
        ) : null}
        <View style={{ alignSelf: 'flex-start' }}>
          <Button kind="text" label={budgets.monthly > 0 ? 'Edit budgets' : 'Set a monthly budget'} onPress={() => router.push('/budget')} />
        </View>
      </Card>

      {trend.some((m) => m.value > 0) ? (
        <>
          <SectionTitle>Monthly spending</SectionTitle>
          <RichChart
            data={trend}
            step="month"
            unit=""
            lowerIsBetter
            goal={budgets.monthly > 0 ? budgets.monthly : undefined}
            goalLabel="Budget"
            short={compactINR}
            long={(n) => formatINR(Math.round(n))}
          />
        </>
      ) : null}

      {byAccount.length > 1 || (byAccount.length === 1 && accountFilter === 'all' && byAccount[0][0] !== 'cash') ? (
        <>
          <SectionTitle>Expenses by account</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {byAccount.map(([key, amount], i) => {
              const a = accounts.find((x) => x.key === key);
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`Show only ${a ? accountLabel(a, names) : 'cash and other'}`}
                  disabled={!a}
                  onPress={() => setAccountFilter(key)}
                  style={[styles.accRow, i < byAccount.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}
                >
                  <Landmark color={c.brand} size={18} strokeWidth={1.75} />
                  <T v="task" style={{ flex: 1 }} numberOfLines={1}>
                    {a ? accountLabel(a, names) : 'Cash and added by you'}
                  </T>
                  <T v="task" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatINR(amount)}
                  </T>
                </Pressable>
              );
            })}
          </Card>
        </>
      ) : null}

      {smsAvailable && smsAutoAdd && !smsOk ? (
        <Card style={{ gap: space[3] }}>
          <View style={styles.inline}>
            <MessageSquareText color={c.brand} size={22} strokeWidth={1.75} />
            <T v="title" style={{ flex: 1 }}>
              Add expenses automatically
            </T>
          </View>
          <T v="body" color={c.muted}>
            Aysa can read bank and UPI SMS on this phone and add every payment for you. You only check the category.
            Messages never leave your phone.
          </T>
          <Button label="Allow reading bank SMS" onPress={allowSms} />
        </Card>
      ) : null}

      {toReview.length ? (
        <>
          <SectionTitle>Check {toReview.length === 1 ? 'this payment' : `${toReview.length} payments`}</SectionTitle>
          <Card style={{ gap: space[4] }}>
            {toReview.slice(0, 5).map((t) => (
              <ReviewItem key={t.id} t={t} onPick={(cat) => review(t.id, cat)} onTransfer={() => setTransfer(t.id, true)} />
            ))}
            {toReview.length > 5 ? (
              <T v="caption" color={c.muted}>
                {toReview.length - 5} more after these
              </T>
            ) : null}
          </Card>
        </>
      ) : null}

      {biggest.length && !query.trim() ? (
        <>
          <SectionTitle>Biggest payments</SectionTitle>
          <Card style={{ paddingVertical: 0 }}>
            {biggest.map((t, i) => (
              <TxRow
                key={t.id}
                t={t}
                account={labelOf(t.id)}
                onAccount={() => keys.get(t.id) && setAccountFilter(keys.get(t.id)!)}
                last={i === biggest.length - 1}
                onPress={() => router.push({ pathname: '/money-add', params: { id: t.id } })}
              />
            ))}
          </Card>
          <T v="caption" color={c.muted} style={{ marginTop: -space[3] }}>
            One of these is money to your own account? Open it and switch on “Own transfer”.
          </T>
        </>
      ) : null}

      {s.byCategory.length ? (
        <>
          <SectionTitle>Where it went</SectionTitle>
          <Card style={{ gap: space[4] }}>
            {s.byCategory.map((cat) => {
              const limit = budgets.categories[cat.category] ?? 0;
              return (
                <View key={cat.category} style={{ gap: space[1] }}>
                  <View style={styles.inline}>
                    <CategoryIcon name={cat.category} size={18} />
                    <T v="task" style={{ flex: 1 }}>
                      {cat.category}
                    </T>
                    <T v="task" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatINR(cat.amount)}
                    </T>
                  </View>
                  <Bar value={cat.amount} max={limit || s.byCategory[0].amount} over={limit > 0 && cat.amount > limit} />
                  <T v="caption" color={c.muted}>
                    {limit > 0
                      ? `${Math.round((cat.amount / limit) * 100)}% of ${formatINR(limit)} budget`
                      : `${Math.round((cat.amount / Math.max(1, s.spent)) * 100)}% of spending`}
                  </T>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}

      <SectionTitle
        right={
          pickedDay ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Show the whole ${unit}`} hitSlop={8} onPress={() => setDayPick({ key: '', from: 0 })}>
              <T v="label" color={c.brand}>
                Whole {unit} ✕
              </T>
            </Pressable>
          ) : undefined
        }
      >
        {pickedDay ? `Transactions · ${new Date(pickedDay).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : 'Transactions'}
      </SectionTitle>
      <View style={[styles.search, { borderColor: c.line, backgroundColor: c.card }]}>
        <Search color={c.muted} size={18} strokeWidth={1.75} />
        <TextInput
          accessibilityLabel="Search transactions"
          value={query}
          onChangeText={setQuery}
          placeholder="Search a name, e.g. Swiggy or Rahul"
          placeholderTextColor={c.muted}
          style={[type.task, { flex: 1, minWidth: 0, color: c.ink, paddingVertical: space[2] }]}
        />
      </View>
      {query.trim() && list.length ? (
        <T v="body" color={c.muted}>
          {list.length} found · {formatINR(queryTotal)} spent
        </T>
      ) : null}
      <Card style={{ paddingVertical: 0 }}>
        {shown.length === 0 ? (
          query ? (
            <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
              Nothing matches your search.
            </T>
          ) : (
            <EmptyState
              text={pickedDay ? 'No payments on this day.' : `No payments this ${unit} yet. Tap Add, or I’ll pick them up from your bank SMS.`}
            />
          )
        ) : (
          groupByDay(shown).map((g, gi, groups) => {
            const end = new Date(new Date(g.from).setDate(new Date(g.from).getDate() + 1)).getTime();
            const day = summarizeRange(list, g.from, end);
            return (
              <View key={g.from}>
                {period !== 'day' && !pickedDay ? (
                  <View style={[styles.dayHead, { backgroundColor: c.surface, borderColor: c.line }, gi > 0 && { borderTopWidth: 1 }]}>
                    <T v="label" color={c.ink} style={{ flex: 1 }}>
                      {labelOfPeriod('day', g.from, end)}
                    </T>
                    <T v="label" color={c.muted}>
                      {day.spent ? `${formatINR(day.spent)} spent` : ''}
                      {day.spent && day.income ? ' · ' : ''}
                      {day.income ? `+${formatINR(day.income)}` : ''}
                    </T>
                  </View>
                ) : null}
                {g.txs.map((t, i) => (
                  <TxRow
                    key={t.id}
                    t={t}
                    account={labelOf(t.id)}
                    onAccount={() => keys.get(t.id) && setAccountFilter(keys.get(t.id)!)}
                    last={i === g.txs.length - 1 && gi === groups.length - 1}
                    onPress={() => router.push({ pathname: '/money-add', params: { id: t.id } })}
                  />
                ))}
              </View>
            );
          })
        )}
      </Card>
      {more > 0 ? (
        <>
          <T v="caption" color={c.muted} style={{ textAlign: 'center' }}>
            Showing {shown.length} of {list.length}
          </T>
          <View style={styles.moreRow}>
            <View style={{ flex: 1 }}>
              <Button kind="outline" label={`Show ${Math.min(PAGE, more)} more`} onPress={() => showMore(PAGE)} />
            </View>
            {more > PAGE ? (
              <View style={{ flex: 1 }}>
                <Button kind="outline" label={`Show all ${list.length}`} onPress={() => showMore(more)} />
              </View>
            ) : null}
          </View>
        </>
      ) : !query.trim() && !pickedDay ? (
        <Button kind="outline" label={`See the ${unit} before`} onPress={() => setAnchor(shiftPeriod(period, anchor, -1))} />
      ) : null}
      {list.length && Platform.OS !== 'web' ? <Button kind="text" label={`Export this ${unit} to Excel (CSV)`} onPress={exportCsv} /> : null}
        </>
      )}
    </Screen>
  );
}

/** True while the period has not ended yet. */
function isNowBefore(end: number) {
  return Date.now() < end;
}

function ReviewItem({ t, onPick, onTransfer }: { t: Tx; onPick: (category: string) => void; onTransfer: () => void }) {
  const { c } = useTheme();
  const cats = t.type === 'credit' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  // Put the guess first.
  const ordered = [t.category, ...cats.filter((x) => x !== t.category)];
  return (
    <View style={{ gap: space[2] }}>
      <View style={styles.inline}>
        <T v="task" style={{ flex: 1 }} numberOfLines={1}>
          {txTitle(t)}
        </T>
        <T v="task" color={t.type === 'credit' ? c.brand : c.ink}>
          {t.type === 'credit' ? '+' : '−'}
          {formatINR(t.amount, t.amount % 1 !== 0)}
        </T>
      </View>
      <T v="caption" color={c.muted}>
        {new Date(t.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · tap the right category
      </T>
      <CategoryPicker categories={ordered} value={null} onChange={onPick} />
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          kind="text"
          label={t.type === 'credit' ? 'Not income: from my own account' : 'Not spending: to my own account'}
          icon={<ArrowLeftRight color={c.brand} size={16} strokeWidth={1.75} />}
          onPress={onTransfer}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  moreRow: { flexDirection: 'row', gap: space[2] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  month: { flexDirection: 'row', alignItems: 'center', marginTop: -space[3] },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  inlineCard: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  pickRow: { flexDirection: 'row', gap: space[2] },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginHorizontal: -space[4], paddingHorizontal: space[4], paddingVertical: space[2] },
  accRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 48 },
  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space[1] },
  barCol: { flex: 1, alignItems: 'center', gap: space[1] },
  barTrack: { width: 22, height: 100, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space[3], marginBottom: -space[3] },
});

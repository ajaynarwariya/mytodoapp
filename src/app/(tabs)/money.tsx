import { File, Paths } from 'expo-file-system';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Landmark, MessageSquareText, Plus, Search, TriangleAlert } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Bar, CategoryIcon, CategoryPicker, TxRow } from '../../components/money';
import { BillsSection, GoalsSection, LendSection } from '../../components/MoneyPlans';
import { Button, Card, Chips, Screen, SectionTitle, T } from '../../components/ui';
import { AysaSms, smsAvailable } from '../../../modules/aysa-usage/sms';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatINR,
  monthBounds,
  monthKey,
  shiftMonth,
  summarize,
  toCsv,
  type Tx,
} from '../../lib/money/money';
import { accountKey, accountLabel, deriveAccounts, totalBalance } from '../../lib/money/accounts';
import { importBankSms, refreshTransfers } from '../../lib/money/sync';
import { useMoney } from '../../store/useMoney';
import { radius, space, type } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function Money() {
  const { c } = useTheme();
  const txs = useMoney((s) => s.txs);
  const budgets = useMoney((s) => s.budgets);
  const review = useMoney((s) => s.review);
  const smsAutoAdd = useMoney((s) => s.smsAutoAdd);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [query, setQuery] = useState('');
  const [smsOk, setSmsOk] = useState(AysaSms.hasPermission());
  const [showAll, setShowAll] = useState(false);
  const [section, setSection] = useState<'spending' | 'bills' | 'goals' | 'lend'>('spending');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const names = useMoney((s) => s.accountNames);
  const hidden = useMoney((s) => s.hiddenAccounts);
  const unreadCount = useMoney((s) => s.unread.length);
  const setTransfer = useMoney((s) => s.setTransfer);
  const accounts = useMemo(() => deriveAccounts(txs), [txs]);
  const balance = totalBalance(accounts, hidden);
  const base = useMemo(() => (accountFilter === 'all' ? txs : txs.filter((t) => accountKey(t) === accountFilter)), [txs, accountFilter]);

  useFocusEffect(
    useCallback(() => {
      setSmsOk(AysaSms.hasPermission());
      refreshTransfers();
      importBankSms().catch(() => {});
    }, []),
  );

  const s = useMemo(() => summarize(base, month), [base, month]);
  const { from, to, days } = monthBounds(month);
  const isCurrent = month === monthKey(new Date());
  const daysLeft = isCurrent ? days - new Date().getDate() + 1 : 0;
  const left = budgets.monthly > 0 ? budgets.monthly - s.spent : 0;
  const toReview = base.filter((t) => !t.reviewed && t.date >= from && t.date < to);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter(
      (t) =>
        t.date >= from &&
        t.date < to &&
        (!q || `${t.merchant ?? ''} ${t.note} ${t.category}`.toLowerCase().includes(q)),
    );
  }, [base, from, to, query]);
  const shown = showAll ? list : list.slice(0, 30);
  const biggest = useMemo(() => list.filter((t) => t.type === 'debit' && !t.transfer).sort((a, b) => b.amount - a.amount).slice(0, 5), [list]);
  const queryTotal = query.trim() ? list.filter((t) => t.type === 'debit' && !t.transfer).reduce((n, t) => n + t.amount, 0) : 0;

  const allowSms = async () => {
    const ok = await AysaSms.requestPermission();
    setSmsOk(ok);
    if (ok) importBankSms().catch(() => {});
  };

  const exportCsv = async () => {
    const file = new File(Paths.cache, `aysa-money-${month}.csv`);
    file.create({ overwrite: true });
    file.write(toCsv(list));
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Export expenses' });
  };

  const monthLabel = new Date(from).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <Screen>
      <View style={styles.head}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Money
        </T>
        <Button label="Add" icon={<Plus color={c.onBrand} size={18} strokeWidth={2} />} onPress={() => router.push('/money-add')} />
      </View>

      <Chips
        options={[
          { label: 'Spending', value: 'spending' as const },
          { label: 'Bills', value: 'bills' as const },
          { label: 'Goals', value: 'goals' as const },
          { label: 'Lend', value: 'lend' as const },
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

      {accounts.length > 1 ? (
        <Chips<string>
          options={[{ label: 'All accounts', value: 'all' }, ...accounts.map((a) => ({ label: accountLabel(a, names), value: a.key }))]}
          value={accountFilter}
          onChange={setAccountFilter}
        />
      ) : null}

      <View style={styles.month}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={10} onPress={() => setMonth(shiftMonth(month, -1))} style={styles.arrow}>
          <ChevronLeft color={c.ink} size={22} strokeWidth={1.75} />
        </Pressable>
        <T v="task" style={{ flex: 1, textAlign: 'center' }}>
          {monthLabel}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={10}
          disabled={isCurrent}
          onPress={() => setMonth(shiftMonth(month, 1))}
          style={[styles.arrow, isCurrent && { opacity: 0.3 }]}
        >
          <ChevronRight color={c.ink} size={22} strokeWidth={1.75} />
        </Pressable>
      </View>

      <Card style={{ gap: space[3] }}>
        <View style={styles.stats}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              SPENT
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
        {s.moved > 0 ? (
          <View style={styles.inline}>
            <ArrowLeftRight color={c.muted} size={16} strokeWidth={1.75} />
            <T v="caption" color={c.muted} style={{ flex: 1 }}>
              {formatINR(s.moved)} moved between your own accounts. Not counted as spent or income.
            </T>
          </View>
        ) : null}
        {budgets.monthly > 0 ? (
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
              <TxRow key={t.id} t={t} last={i === biggest.length - 1} onPress={() => router.push({ pathname: '/money-add', params: { id: t.id } })} />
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

      <SectionTitle>Transactions</SectionTitle>
      <View style={[styles.search, { borderColor: c.line, backgroundColor: c.card }]}>
        <Search color={c.muted} size={18} strokeWidth={1.75} />
        <TextInput
          accessibilityLabel="Search transactions"
          value={query}
          onChangeText={setQuery}
          placeholder="Search, e.g. Swiggy"
          placeholderTextColor={c.muted}
          style={[type.task, { flex: 1, color: c.ink, paddingVertical: space[2] }]}
        />
      </View>
      {query.trim() && list.length ? (
        <T v="body" color={c.muted}>
          {list.length} found · {formatINR(queryTotal)} spent
        </T>
      ) : null}
      <Card style={{ paddingVertical: 0 }}>
        {shown.length === 0 ? (
          <T v="body" color={c.muted} style={{ paddingVertical: space[4] }}>
            {query ? 'Nothing matches your search.' : 'No transactions this month yet. Tap Add to log one.'}
          </T>
        ) : (
          shown.map((t, i) => (
            <TxRow key={t.id} t={t} last={i === shown.length - 1} onPress={() => router.push({ pathname: '/money-add', params: { id: t.id } })} />
          ))
        )}
      </Card>
      {!showAll && list.length > shown.length ? <Button kind="outline" label={`Show all ${list.length}`} onPress={() => setShowAll(true)} /> : null}
      {list.length && Platform.OS !== 'web' ? <Button kind="text" label="Export this month to Excel (CSV)" onPress={exportCsv} /> : null}
        </>
      )}
    </Screen>
  );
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
          {t.merchant ?? (t.type === 'credit' ? 'Money received' : 'Payment')}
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
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  month: { flexDirection: 'row', alignItems: 'center', marginTop: -space[3] },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  inlineCard: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  search: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space[3], marginBottom: -space[3] },
});

import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Landmark, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CategoryPicker, METHOD_LABEL } from '../components/money';
import { Button, Card, Chips, Screen, Stepper, T, Toggle } from '../components/ui';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, guessCategory, type PayMethod, type Tx, type TxType } from '../lib/money/money';
import { accountKeys, accountLabel, deriveAccounts } from '../lib/money/accounts';
import { autoMarkBills, checkBudgets, rescheduleMoneyReminders } from '../lib/money/sync';
import { addDays, dayKey } from '../lib/schedule';
import { newId, useMoney } from '../store/useMoney';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { canPick, pickDayOf } from '../lib/pickers';

export default function MoneyAdd() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useMoney((s) => s.txs.find((t) => t.id === id));
  const memory = useMoney((s) => s.memory);
  const txs = useMoney((s) => s.txs);
  const names = useMoney((s) => s.accountNames);
  const account = useMemo(() => {
    if (!existing) return null;
    const key = accountKeys(txs).get(existing.id);
    const a = key ? deriveAccounts(txs).find((x) => x.key === key) : undefined;
    return a ? accountLabel(a, names) : null;
  }, [existing, txs, names]);
  const { addTx, updateTx, deleteTx, review } = useMoney.getState();

  const [kind, setKind] = useState<TxType>(existing?.type ?? 'debit');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState<string>(existing?.category ?? 'Food');
  const [method, setMethod] = useState<PayMethod>(existing?.method ?? 'upi');
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing ? new Date(existing.date) : new Date());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [transfer, setTransferOn] = useState(!!existing?.transfer);

  const value = Number(amount.replace(/,/g, ''));
  const valid = isFinite(value) && value > 0;
  const cats = kind === 'credit' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const switchKind = (k: TxType) => {
    setKind(k);
    setCategory(k === 'credit' ? 'Salary' : 'Food');
  };

  const onMerchant = (m: string) => {
    setMerchant(m);
    // Suggest a category from what Aysa learned before.
    if (!existing) setCategory(guessCategory(m, kind, memory) === 'Other' ? category : guessCategory(m, kind, memory));
  };

  const save = () => {
    if (!valid) return;
    const patch: Omit<Tx, 'id'> = {
      amount: Math.round(value * 100) / 100,
      type: kind,
      category,
      method,
      merchant: merchant.trim() || null,
      note: note.trim(),
      date: date.getTime(),
      source: existing?.source ?? 'manual',
      reviewed: true,
      ref: existing?.ref ?? null,
      account: existing?.account ?? null,
      smsId: existing?.smsId,
    };
    if (existing) {
      updateTx(existing.id, patch);
      review(existing.id, category);
      if (transfer !== !!existing.transfer) useMoney.getState().setTransfer(existing.id, transfer);
    } else {
      const t: Tx = { id: newId(), ...patch, transfer, transferByUser: transfer || undefined };
      addTx(t);
      if (t.merchant) review(t.id, category);
      autoMarkBills([t]);
      rescheduleMoneyReminders().catch(() => {});
    }
    checkBudgets().catch(() => {});
    router.back();
  };

  const today = dayKey(new Date());
  const dayLabel =
    dayKey(date) === today
      ? 'Today'
      : dayKey(date) === dayKey(addDays(new Date(), -1))
        ? 'Yesterday'
        : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          {existing ? 'Edit' : kind === 'credit' ? 'Add income' : 'Add expense'}
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>

      <Chips<TxType>
        options={[
          { label: 'Expense', value: 'debit' },
          { label: 'Income', value: 'credit' },
        ]}
        value={kind}
        onChange={switchKind}
      />

      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted} nativeID="amountLabel">
          AMOUNT
        </T>
        <View style={styles.amountRow}>
          <T v="display" color={c.muted}>
            ₹
          </T>
          <TextInput
            accessibilityLabelledBy="amountLabel"
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={c.muted}
            autoFocus={!existing}
            style={[type.display, { flex: 1, minWidth: 0, color: c.ink, fontSize: 40, lineHeight: 48, padding: 0 }]}
          />
        </View>
      </Card>

      <View style={{ gap: space[2] }}>
        <T v="label" color={c.muted}>
          CATEGORY
        </T>
        <CategoryPicker categories={cats} value={category} onChange={setCategory} />
      </View>

      <Card style={{ gap: space[3] }}>
        <View style={{ gap: space[1] }}>
          <T v="label" color={c.muted} nativeID="merchantLabel">
            {kind === 'credit' ? 'FROM' : 'PAID TO'}
          </T>
          <TextInput
            accessibilityLabelledBy="merchantLabel"
            value={merchant}
            onChangeText={onMerchant}
            placeholder={kind === 'credit' ? 'e.g. Office' : 'e.g. Swiggy, vegetable shop'}
            placeholderTextColor={c.muted}
            style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
          />
        </View>
        <View style={{ gap: space[1] }}>
          <T v="label" color={c.muted} nativeID="noteLabel">
            NOTE
          </T>
          <TextInput
            accessibilityLabelledBy="noteLabel"
            value={note}
            onChangeText={setNote}
            placeholder="Optional"
            placeholderTextColor={c.muted}
            style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
          />
        </View>
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            PAID BY
          </T>
          <Chips<PayMethod>
            options={(['upi', 'cash', 'card', 'netbanking'] as PayMethod[]).map((m) => ({ label: METHOD_LABEL[m], value: m }))}
            value={method}
            onChange={setMethod}
          />
        </View>
        <View style={styles.dateRow}>
          <T v="task" style={{ flex: 1 }}>
            Date
          </T>
          <Stepper
            label="date"
            value={dayLabel}
            onMinus={() => setDate(addDays(date, -1))}
            onPlus={() => dayKey(date) !== today && setDate(addDays(date, 1))}
            onPressValue={canPick ? () => pickDayOf(date, { max: new Date(), title: 'Payment date' }).then((d) => d && setDate(d)) : undefined}
          />
        </View>
      </Card>

      {existing?.source === 'sms' ? (
        <Pressable accessibilityRole="link" onPress={() => router.push('/accounts')}>
          <Card style={styles.dateRow}>
            <Landmark color={c.brand} size={20} strokeWidth={1.75} />
            <View style={{ flex: 1 }}>
              <T v="label" color={c.muted}>
                {existing.type === 'credit' ? 'RECEIVED INTO' : 'PAID FROM'}
              </T>
              <T v="task">{account ?? existing.bank ?? 'Bank account'}</T>
              {existing.vpa ? (
                <T v="caption" color={c.muted}>
                  {existing.type === 'credit' ? 'From' : 'To'} UPI ID: {existing.vpa}
                </T>
              ) : null}
              {existing.balance != null ? (
                <T v="caption" color={c.muted}>
                  Balance after this: {`₹${existing.balance.toLocaleString('en-IN')}`}
                </T>
              ) : null}
            </View>
            <ChevronRight color={c.muted} size={20} strokeWidth={1.75} />
          </Card>
        </Pressable>
      ) : null}

      <Card>
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <T v="task">Own transfer</T>
            <T v="caption" color={c.muted}>
              Money moved between your own accounts. Not counted as spending or income.
            </T>
          </View>
          <Toggle label="Own transfer" value={transfer} onChange={setTransferOn} />
        </View>
      </Card>

      <Button label={existing ? 'Save changes' : 'Save'} onPress={save} disabled={!valid} />

      {existing ? (
        confirmDelete ? (
          <Card style={{ gap: space[3] }}>
            <T v="body">Delete this {existing.type === 'credit' ? 'income' : 'expense'}? This can’t be undone.</T>
            <View style={{ flexDirection: 'row', gap: space[3] }}>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="Keep" onPress={() => setConfirmDelete(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  kind="outline"
                  label="Delete"
                  onPress={() => {
                    deleteTx(existing.id);
                    router.back();
                  }}
                />
              </View>
            </View>
          </Card>
        ) : (
          <Button kind="text" label="Delete" onPress={() => setConfirmDelete(true)} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});

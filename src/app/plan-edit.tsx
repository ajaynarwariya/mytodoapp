import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Card, Chips, Screen, Stepper, T } from '../components/ui';
import { rescheduleMoneyReminders } from '../lib/money/sync';
import type { Bill, BillKind, Cycle, Debt, Goal } from '../lib/money/plans';
import { addDays } from '../lib/schedule';
import { newId, useMoney } from '../store/useMoney';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

type Kind = 'bill' | 'goal' | 'debt';

const toNum = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ''));
  return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function PlanEdit() {
  const { kind = 'bill', id } = useLocalSearchParams<{ kind?: Kind; id?: string }>();
  const { c } = useTheme();
  const title = { bill: 'Bill', goal: 'Savings goal', debt: 'Lend or borrow' }[kind as Kind] ?? 'Edit';
  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          {title}
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      {kind === 'goal' ? <GoalForm id={id} /> : kind === 'debt' ? <DebtForm id={id} /> : <BillForm id={id} />}
    </Screen>
  );
}

function Field({ label, value, onChange, placeholder, numeric }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean }) {
  const { c } = useTheme();
  const nid = `f-${label.replace(/\W/g, '')}`;
  return (
    <View style={{ gap: space[1] }}>
      <T v="label" color={c.muted} nativeID={nid}>
        {label.toUpperCase()}
      </T>
      <TextInput
        accessibilityLabelledBy={nid}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        style={[type.task, styles.input, { color: c.ink, borderColor: c.line }]}
      />
    </View>
  );
}

function DeleteButton({ what, onDelete }: { what: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <Button kind="text" label={`Delete ${what}`} onPress={() => setSure(true)} />;
  return (
    <Card style={{ gap: space[3] }}>
      <T v="body">Delete this {what}? This can’t be undone.</T>
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <Button kind="outline" label="Keep" onPress={() => setSure(false)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button kind="outline" label="Delete" onPress={onDelete} />
        </View>
      </View>
    </Card>
  );
}

function BillForm({ id }: { id?: string }) {
  const { c } = useTheme();
  const existing = useMoney((s) => s.bills.find((b) => b.id === id));
  const { saveBill, deleteBill } = useMoney.getState();
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [kind, setKind] = useState<BillKind>(existing?.kind ?? 'bill');
  const [cycle, setCycle] = useState<Cycle>(existing?.cycle ?? 'monthly');
  const [dueDay, setDueDay] = useState(existing?.dueDay ?? (cycle === 'weekly' ? 1 : 5));
  const [dueMonth, setDueMonth] = useState(existing?.dueMonth ?? new Date().getMonth());
  const [remind, setRemind] = useState(existing?.remindDaysBefore ?? 2);
  const valid = name.trim().length > 0 && toNum(amount) > 0;

  const save = () => {
    const b: Bill = {
      id: existing?.id ?? newId(),
      name: name.trim(),
      amount: toNum(amount),
      kind,
      cycle,
      dueDay: cycle === 'weekly' ? Math.min(6, dueDay) : dueDay,
      dueMonth: cycle === 'yearly' ? dueMonth : undefined,
      remindDaysBefore: remind,
      paid: existing?.paid ?? [],
      active: true,
    };
    saveBill(b);
    rescheduleMoneyReminders().catch(() => {});
    router.back();
  };

  const dayLabel = cycle === 'weekly' ? DAYS[dueDay % 7] : cycle === 'yearly' ? `${dueDay} ${MONTHS[dueMonth]}` : `${dueDay}${['th', 'st', 'nd', 'rd'][dueDay % 10 > 3 || [11, 12, 13].includes(dueDay) ? 0 : dueDay % 10]} of month`;

  return (
    <>
      <Card style={{ gap: space[3] }}>
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. Rent, Airtel, Netflix, Bike EMI" />
        <Field label="Amount (₹)" value={amount} onChange={setAmount} placeholder="e.g. 599" numeric />
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            TYPE
          </T>
          <Chips<BillKind>
            options={[
              { label: 'Bill', value: 'bill' },
              { label: 'Subscription', value: 'subscription' },
              { label: 'EMI', value: 'emi' },
              { label: 'Rent', value: 'rent' },
              { label: 'Credit card', value: 'card' },
            ]}
            value={kind}
            onChange={setKind}
          />
        </View>
        <View style={{ gap: space[2] }}>
          <T v="label" color={c.muted}>
            REPEATS
          </T>
          <Chips<Cycle>
            options={[
              { label: 'Every month', value: 'monthly' },
              { label: 'Every year', value: 'yearly' },
              { label: 'Every week', value: 'weekly' },
            ]}
            value={cycle}
            onChange={(v) => {
              setCycle(v);
              setDueDay(v === 'weekly' ? 1 : 5);
            }}
          />
        </View>
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            Due
          </T>
          <Stepper
            label="due day"
            value={dayLabel}
            onMinus={() => setDueDay(cycle === 'weekly' ? (dueDay + 6) % 7 : Math.max(1, dueDay - 1))}
            onPlus={() => setDueDay(cycle === 'weekly' ? (dueDay + 1) % 7 : Math.min(31, dueDay + 1))}
          />
        </View>
        {cycle === 'yearly' ? (
          <View style={styles.inline}>
            <T v="task" style={{ flex: 1 }}>
              Month
            </T>
            <Stepper label="due month" value={MONTHS[dueMonth]} onMinus={() => setDueMonth((dueMonth + 11) % 12)} onPlus={() => setDueMonth((dueMonth + 1) % 12)} />
          </View>
        ) : null}
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            Remind me
          </T>
          <Stepper
            label="days before"
            value={remind === 0 ? 'On the day' : `${remind} ${remind === 1 ? 'day' : 'days'} before`}
            onMinus={() => setRemind(Math.max(0, remind - 1))}
            onPlus={() => setRemind(Math.min(7, remind + 1))}
          />
        </View>
      </Card>
      <Button label="Save" onPress={save} disabled={!valid} />
      {existing ? (
        <DeleteButton
          what="bill"
          onDelete={() => {
            deleteBill(existing.id);
            rescheduleMoneyReminders().catch(() => {});
            router.back();
          }}
        />
      ) : null}
    </>
  );
}

function GoalForm({ id }: { id?: string }) {
  const existing = useMoney((s) => s.goals.find((g) => g.id === id));
  const { saveGoal, deleteGoal } = useMoney.getState();
  const [name, setName] = useState(existing?.name ?? '');
  const [target, setTarget] = useState(existing ? String(existing.target) : '');
  const [saved, setSaved] = useState(existing ? String(existing.saved) : '');
  const [months, setMonths] = useState(() => {
    if (!existing?.deadline) return 6;
    const d = new Date(existing.deadline);
    const n = new Date();
    return Math.max(0, (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth());
  });
  const [add, setAdd] = useState('');
  const valid = name.trim().length > 0 && toNum(target) > 0;

  const deadlineFor = (m: number) => {
    if (m === 0) return null;
    const d = new Date();
    d.setMonth(d.getMonth() + m, 28);
    return d.getTime();
  };

  const save = () => {
    const g: Goal = {
      id: existing?.id ?? newId(),
      name: name.trim(),
      target: toNum(target),
      saved: toNum(saved) + toNum(add),
      deadline: deadlineFor(months),
      createdAt: existing?.createdAt ?? Date.now(),
    };
    saveGoal(g);
    router.back();
  };

  return (
    <>
      <Card style={{ gap: space[3] }}>
        <Field label="Saving for" value={name} onChange={setName} placeholder="e.g. New phone, Goa trip, Emergency fund" />
        <Field label="Target (₹)" value={target} onChange={setTarget} placeholder="e.g. 30000" numeric />
        <Field label="Saved so far (₹)" value={saved} onChange={setSaved} placeholder="0" numeric />
        {existing ? <Field label="Add money now (₹)" value={add} onChange={setAdd} placeholder="e.g. 2000" numeric /> : null}
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            By when
          </T>
          <Stepper
            label="months"
            value={months === 0 ? 'No date' : `${months} ${months === 1 ? 'month' : 'months'}`}
            onMinus={() => setMonths(Math.max(0, months - 1))}
            onPlus={() => setMonths(Math.min(120, months + 1))}
          />
        </View>
      </Card>
      <Button label="Save" onPress={save} disabled={!valid} />
      {existing ? (
        <DeleteButton
          what="goal"
          onDelete={() => {
            deleteGoal(existing.id);
            router.back();
          }}
        />
      ) : null}
    </>
  );
}

function DebtForm({ id }: { id?: string }) {
  const { c } = useTheme();
  const existing = useMoney((s) => s.debts.find((d) => d.id === id));
  const { saveDebt, deleteDebt } = useMoney.getState();
  const [direction, setDirection] = useState<Debt['direction']>(existing?.direction ?? 'lent');
  const [person, setPerson] = useState(existing?.person ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [dueIn, setDueIn] = useState(() => (existing?.due ? Math.max(0, Math.round((existing.due - Date.now()) / 86400000)) : 0));
  const valid = person.trim().length > 0 && toNum(amount) > 0;

  const save = () => {
    const d: Debt = {
      id: existing?.id ?? newId(),
      person: person.trim(),
      amount: toNum(amount),
      direction,
      date: existing?.date ?? Date.now(),
      due: dueIn > 0 ? addDays(new Date(), dueIn).getTime() : null,
      note: note.trim(),
      settled: existing?.settled ?? false,
    };
    saveDebt(d);
    rescheduleMoneyReminders().catch(() => {});
    router.back();
  };

  return (
    <>
      <Chips<Debt['direction']>
        options={[
          { label: 'I lent money', value: 'lent' },
          { label: 'I borrowed money', value: 'borrowed' },
        ]}
        value={direction}
        onChange={setDirection}
      />
      <Card style={{ gap: space[3] }}>
        <Field label={direction === 'lent' ? 'Lent to' : 'Borrowed from'} value={person} onChange={setPerson} placeholder="Name" />
        <Field label="Amount (₹)" value={amount} onChange={setAmount} placeholder="e.g. 500" numeric />
        <Field label="Note" value={note} onChange={setNote} placeholder="Optional, e.g. dinner split" />
        <View style={styles.inline}>
          <T v="task" style={{ flex: 1 }}>
            {direction === 'lent' ? 'Remind me to ask' : 'Remind me to pay'}
          </T>
          <Stepper
            label="reminder days"
            value={dueIn === 0 ? 'No reminder' : dueIn === 1 ? 'Tomorrow' : `In ${dueIn} days`}
            onMinus={() => setDueIn(Math.max(0, dueIn - 1))}
            onPlus={() => setDueIn(Math.min(365, dueIn + 1))}
          />
        </View>
        {existing?.settled ? (
          <T v="caption" color={c.brand}>
            Settled
          </T>
        ) : null}
      </Card>
      <Button label="Save" onPress={save} disabled={!valid} />
      {existing ? (
        <DeleteButton
          what="entry"
          onDelete={() => {
            deleteDebt(existing.id);
            router.back();
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
});

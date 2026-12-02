import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CategoryIcon } from '../components/money';
import { Button, Card, Screen, T } from '../components/ui';
import { EXPENSE_CATEGORIES, formatINR, monthKey, summarize } from '../lib/money/money';
import { checkBudgets } from '../lib/money/sync';
import { useMoney } from '../store/useMoney';
import { radius, space, type } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const toNum = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ''));
  return isFinite(n) && n > 0 ? Math.round(n) : 0;
};

export default function Budget() {
  const { c } = useTheme();
  const budgets = useMoney((s) => s.budgets);
  const txs = useMoney((s) => s.txs);
  const setBudgets = useMoney((s) => s.setBudgets);
  const [monthly, setMonthly] = useState(budgets.monthly ? String(budgets.monthly) : '');
  const [cats, setCats] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(budgets.categories).map(([k, v]) => [k, String(v)])),
  );
  const s = summarize(txs, monthKey(new Date()));

  const save = () => {
    const categories: Record<string, number> = {};
    for (const [k, v] of Object.entries(cats)) if (toNum(v)) categories[k] = toNum(v);
    setBudgets({ monthly: toNum(monthly), categories });
    checkBudgets().catch(() => {});
    router.back();
  };

  return (
    <Screen>
      <View style={styles.top}>
        <T v="display" accessibilityRole="header" style={{ flex: 1 }}>
          Budgets
        </T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={12} style={styles.close}>
          <X color={c.ink} size={24} strokeWidth={1.75} />
        </Pressable>
      </View>
      <T v="body" color={c.muted}>
        Aysa warns you at 80% and again at 100% of each budget. Leave a box empty for no limit.
      </T>

      <Card style={{ gap: space[2] }}>
        <T v="label" color={c.muted} nativeID="monthlyLabel">
          WHOLE MONTH
        </T>
        <View style={styles.inputRow}>
          <T v="stat" color={c.muted}>
            ₹
          </T>
          <TextInput
            accessibilityLabelledBy="monthlyLabel"
            value={monthly}
            onChangeText={setMonthly}
            keyboardType="number-pad"
            placeholder="e.g. 25000"
            placeholderTextColor={c.muted}
            style={[type.stat, styles.input, { color: c.ink, borderColor: c.line }]}
          />
        </View>
        <T v="caption" color={c.muted}>
          Spent so far this month: {formatINR(s.spent)}
        </T>
      </Card>

      <Card style={{ paddingVertical: 0 }}>
        {EXPENSE_CATEGORIES.map((cat, i) => {
          const spent = s.byCategory.find((x) => x.category === cat)?.amount ?? 0;
          return (
            <View key={cat} style={[styles.catRow, i < EXPENSE_CATEGORIES.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <CategoryIcon name={cat} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T v="task">{cat}</T>
                <T v="caption" color={c.muted}>
                  {spent ? `${formatINR(spent)} this month` : 'Nothing yet this month'}
                </T>
              </View>
              <TextInput
                accessibilityLabel={`${cat} budget`}
                value={cats[cat] ?? ''}
                onChangeText={(v) => setCats({ ...cats, [cat]: v })}
                keyboardType="number-pad"
                placeholder="No limit"
                placeholderTextColor={c.muted}
                style={[type.task, styles.small, { color: c.ink, borderColor: c.line }]}
              />
            </View>
          );
        })}
      </Card>

      <Button label="Save budgets" onPress={save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: radius.md, padding: space[3] },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2], minHeight: 56 },
  small: { width: 110, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space[3], paddingVertical: space[2], textAlign: 'right' },
});

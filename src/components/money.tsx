import {
  Briefcase,
  Bus,
  CircleDashed,
  Clapperboard,
  Coins,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Store,
  Undo2,
  Landmark,
  PiggyBank,
  CreditCard,
  Wallet,
  CalendarClock,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { T } from './ui';
import { formatINR, type Tx } from '../lib/money/money';
import { formatTime } from '../lib/schedule';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

const ICONS: Record<string, LucideIcon> = {
  Food: Utensils,
  Groceries: ShoppingBasket,
  Travel: Bus,
  Bills: Receipt,
  Shopping: ShoppingBag,
  Health: HeartPulse,
  Rent: House,
  Fuel,
  Entertainment: Clapperboard,
  Education: GraduationCap,
  Family: Users,
  Salary: Briefcase,
  Business: Store,
  Refund: Undo2,
  Gift,
  'Other income': Coins,
  Investment: PiggyBank,
  'Card bill': CreditCard,
  Wallet,
  EMI: CalendarClock,
};

export function CategoryIcon({ name, size = 20, color }: { name: string; size?: number; color?: string }) {
  const { c } = useTheme();
  const Icon = ICONS[name] ?? CircleDashed;
  return <Icon color={color ?? c.brand} size={size} strokeWidth={1.75} />;
}

export const METHOD_LABEL: Record<Tx['method'], string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  cash: 'Cash',
  other: 'Other',
};

/**
 * Who the money went to or came from, for lists: "To Suraj Kumar", "From Priya Sharma".
 * Without a name, what kind of payment it was ("UPI payment", "Money received").
 */
export function txTitle(t: Tx): string {
  if (t.transfer) return t.merchant ? `${t.type === 'credit' ? 'From' : 'To'} ${t.merchant} (your account)` : 'Between your accounts';
  if (t.merchant) return `${t.type === 'credit' ? 'From' : 'To'} ${t.merchant}`;
  if (t.note) return t.note;
  if (t.type === 'credit') return 'Money received';
  if (t.method === 'cash') return 'Cash withdrawal';
  return `${METHOD_LABEL[t.method] === 'Other' ? '' : `${METHOD_LABEL[t.method]} `}payment`.replace(/^p/, 'P');
}

export function TxRow({
  t,
  onPress,
  last,
  account,
  onAccount,
}: {
  t: Tx;
  onPress: () => void;
  last?: boolean;
  /** "SBI ••1234": which account the payment was from or to. */
  account?: string | null;
  /** Tap the account name, e.g. to show only that account. */
  onAccount?: () => void;
}) {
  const { c } = useTheme();
  const credit = t.type === 'credit';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${txTitle(t)}, ${credit ? 'received' : 'spent'} ${formatINR(t.amount)}`}
      onPress={onPress}
      style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: c.line }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: c.brandTint }]}>
        <CategoryIcon name={t.category} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="task" numberOfLines={1}>
          {txTitle(t)}
        </T>
        <T v="caption" color={c.muted} numberOfLines={1}>
          {t.transfer ? 'Own transfer' : t.category} · {METHOD_LABEL[t.method]} · {formatTime(new Date(t.date))}
          {t.source === 'sms' ? ' · from SMS' : ''}
        </T>
        {account ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${t.type === 'credit' ? 'Into' : 'From'} ${account}. Show only this account`}
            hitSlop={6}
            onPress={onAccount}
            disabled={!onAccount}
            style={styles.accLink}
          >
            <Landmark color={c.brand} size={12} strokeWidth={2} />
            <T v="caption" color={c.brand} numberOfLines={1}>
              {t.type === 'credit' ? 'Into' : 'From'} {account}
            </T>
          </Pressable>
        ) : null}
      </View>
      <T v="task" color={t.transfer ? c.muted : credit ? c.brand : c.ink} style={{ fontVariant: ['tabular-nums'] }}>
        {credit ? '+' : '−'}
        {formatINR(t.amount, t.amount % 1 !== 0).replace('−', '')}
      </T>
    </Pressable>
  );
}

/** One-tap category picker in a horizontal row. */
export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: readonly string[];
  value: string | null;
  onChange: (c: string) => void;
}) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
      {categories.map((cat) => {
        const on = cat === value;
        return (
          <Pressable
            key={cat}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(cat)}
            style={[styles.chip, { borderColor: on ? c.brand : c.line, backgroundColor: on ? c.brandTint : 'transparent' }]}
          >
            <CategoryIcon name={cat} size={16} color={on ? c.brand : c.muted} />
            <T v="label" color={on ? c.brand : c.muted}>
              {cat}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Bar({ value, max, over }: { value: number; max: number; over?: boolean }) {
  const { c } = useTheme();
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={[styles.track, { backgroundColor: c.brandTint }]}>
      <View style={{ width: `${Math.max(2, pct * 100)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: over ? c.priorityHigh : c.brand }} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], minHeight: 56 },
  iconWrap: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    minHeight: 40,
  },
  accLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 2 },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
});

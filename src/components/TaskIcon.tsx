import {
  Book,
  Briefcase,
  Cake,
  CalendarDays,
  Camera,
  Car,
  Dumbbell,
  Flag,
  Gift,
  Heart,
  House,
  Laptop,
  Leaf,
  Lightbulb,
  Mail,
  Music,
  PartyPopper,
  PawPrint,
  Phone,
  Pill,
  Plane,
  ShoppingCart,
  Sparkles,
  Sprout,
  Star,
  Stethoscope,
  StickyNote,
  Target,
  Users,
  Utensils,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';

import type { TaskColor, TaskIconKey } from '../lib/plan';
import { radius } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

export const ICONS: Record<TaskIconKey, LucideIcon> = {
  note: StickyNote,
  briefcase: Briefcase,
  phone: Phone,
  mail: Mail,
  bulb: Lightbulb,
  wallet: Wallet,
  cart: ShoppingCart,
  dumbbell: Dumbbell,
  leaf: Leaf,
  plane: Plane,
  book: Book,
  sparkles: Sparkles,
  utensils: Utensils,
  pill: Pill,
  stethoscope: Stethoscope,
  car: Car,
  cake: Cake,
  gift: Gift,
  party: PartyPopper,
  users: Users,
  paw: PawPrint,
  sprout: Sprout,
  wrench: Wrench,
  laptop: Laptop,
  calendar: CalendarDays,
  home: House,
  heart: Heart,
  music: Music,
  camera: Camera,
  star: Star,
  target: Target,
  flag: Flag,
};

// Soft, muted colours in the spirit of Notion's palette; a lighter set reads better on dark backgrounds.
const LIGHT: Record<TaskColor, string> = {
  gray: '#787774',
  brown: '#9f6b53',
  orange: '#d9730d',
  yellow: '#cb912f',
  green: '#448361',
  blue: '#337ea9',
  purple: '#9065b0',
  pink: '#c14c8a',
  red: '#d44c47',
};
const DARK: Record<TaskColor, string> = {
  gray: '#a5a5a2',
  brown: '#c39a85',
  orange: '#e3954f',
  yellow: '#dcb062',
  green: '#6cbb8d',
  blue: '#6fa8dc',
  purple: '#b48ee0',
  pink: '#e07bb0',
  red: '#ec7a74',
};

export function useTaskColor(color: TaskColor) {
  const { dark } = useTheme();
  return (dark ? DARK : LIGHT)[color];
}

/** A line icon in a soft tinted tile, like page icons in Notion. */
export function TaskIcon({ icon, color, size = 38, faded = false }: { icon: TaskIconKey; color: TaskColor; size?: number; faded?: boolean }) {
  const tint = useTaskColor(color);
  const Icon = ICONS[icon] ?? StickyNote;
  return (
    <View
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: Math.min(radius.md, size / 3),
        backgroundColor: `${tint}22`,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: faded ? 0.5 : 1,
      }}
    >
      <Icon color={tint} size={size * 0.52} strokeWidth={1.9} />
    </View>
  );
}

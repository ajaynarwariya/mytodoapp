import { Tabs } from 'expo-router/js-tabs';
import { HeartPulse, House, Settings, Smartphone, Wallet } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts } from '../../theme/tokens';
import { useTheme } from '../../theme/useTheme';

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.card,
          borderTopColor: c.line,
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 8,
        },
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16 },
        sceneStyle: { backgroundColor: c.surface },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: ({ color, size }) => <House color={color} size={size} strokeWidth={1.75} /> }}
      />
      <Tabs.Screen
        name="health"
        options={{ title: 'Health', tabBarIcon: ({ color, size }) => <HeartPulse color={color} size={size} strokeWidth={1.75} /> }}
      />
      <Tabs.Screen
        name="phone"
        options={{ title: 'Phone', tabBarIcon: ({ color, size }) => <Smartphone color={color} size={size} strokeWidth={1.75} /> }}
      />
      <Tabs.Screen
        name="money"
        options={{ title: 'Money', tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} strokeWidth={1.75} /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Settings color={color} size={size} strokeWidth={1.75} /> }}
      />
    </Tabs>
  );
}

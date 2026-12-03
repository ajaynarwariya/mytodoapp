import { BricolageGrotesque_600SemiBold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { Stack, router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLock } from '../components/AppLock';
import { NumberPromptHost } from '../components/NumberPrompt';
import { PickerHost } from '../components/PickerHost';
import { registerBackgroundTask } from '../lib/background';
import { setupHealthChannels } from '../lib/healthSync';
import { setupMoneyChannel } from '../lib/money/sync';
import { setupFocusChannel } from '../lib/planSync';
import { setupReportChannel } from '../lib/daily';
import { setupLimitsChannel } from '../lib/blockSync';
import {
  configureNotifications,
  setupChannelsAndCategories,
  setupPhase2Channels,
} from '../lib/notifications';
import { useHydrated, useReminderSync } from '../lib/useReminderSync';
import { useAysa } from '../store/useAysa';
import { useTheme } from '../theme/useTheme';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_800ExtraBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
  });
  const hydrated = useHydrated();
  const onboarded = useAysa((s) => s.onboarded);
  const { c, dark } = useTheme();
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    setupChannelsAndCategories().catch(() => {});
    setupPhase2Channels().catch(() => {});
    setupMoneyChannel().catch(() => {});
    setupHealthChannels().catch(() => {});
    setupFocusChannel().catch(() => {});
    setupReportChannel().catch(() => {});
    setupLimitsChannel().catch(() => {});
  }, []);

  useEffect(() => {
    if (ready && onboarded) registerBackgroundTask().catch(() => {});
  }, [ready, onboarded]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.surface).catch(() => {});
  }, [c.surface]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useReminderSync(ready && onboarded);
  useNotificationActions(ready);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.surface } }}>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="setup" options={{ presentation: 'modal' }} />
          <Stack.Screen name="money-add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="budget" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plan-edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="health-edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="task-edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="breathe" options={{ presentation: 'modal' }} />
          <Stack.Screen name="report" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="sleep" />
          <Stack.Screen name="health-sections" options={{ presentation: 'modal' }} />
          <Stack.Screen name="accounts" />
          <Stack.Screen name="backup" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
      </Stack>
      {onboarded ? <AppLock /> : null}
      <PickerHost />
      <NumberPromptHost />
    </SafeAreaProvider>
  );
}

/** If a screen fails, show the error with Share and Try again instead of closing the app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const text = `${error.name}: ${error.message}\n\n${error.stack ?? ''}`;
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F5F5FB' }} contentContainerStyle={{ padding: 16, paddingTop: 56, gap: 12 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: '#4B3BE0' }}>Something went wrong in Aysa</Text>
      <Text style={{ fontSize: 15, color: '#2F3052' }}>Please tap Share and send this error so it can be fixed.</Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => Share.share({ message: text }).catch(() => {})} style={{ backgroundColor: '#4B3BE0', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20 }}>
          <Text style={{ color: '#fff', fontWeight: '600' }}>Share error</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={retry} style={{ borderColor: '#4B3BE0', borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20 }}>
          <Text style={{ color: '#4B3BE0', fontWeight: '600' }}>Try again</Text>
        </Pressable>
      </View>
      <Text selectable style={{ fontSize: 12, fontFamily: 'monospace', color: '#16163A' }}>
        {text}
      </Text>
    </ScrollView>
  );
}

/** Tapping a reminder opens the right part of the app (e.g. Water), where it is logged. */
function useNotificationActions(ready: boolean) {
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const tag = r.notification.request.content.data?.tag;
      if (tag === 'aysa-med' || tag === 'aysa-med-follow' || tag === 'aysa-refill') {
        Notifications.clearLastNotificationResponse();
        router.navigate({ pathname: '/health', params: { section: 'medicine' } });
        return;
      }
      if (tag === 'aysa-meal' || tag === 'aysa-stand' || tag === 'aysa-appt') {
        Notifications.clearLastNotificationResponse();
        router.navigate({ pathname: '/health', params: { section: tag === 'aysa-meal' ? 'meals' : tag === 'aysa-stand' ? 'steps' : 'doctor' } });
        return;
      }
      if (tag === 'aysa-report' || tag === 'aysa-badge') {
        Notifications.clearLastNotificationResponse();
        router.navigate('/report');
        return;
      }
      if (tag === 'aysa-task') {
        Notifications.clearLastNotificationResponse();
        router.navigate({ pathname: '/plan', params: { section: 'tasks' } });
        return;
      }
      if (tag === 'aysa-focus') {
        Notifications.clearLastNotificationResponse();
        router.navigate({ pathname: '/plan', params: { section: 'focus' } });
        return;
      }
      if (tag === 'aysa-money') {
        Notifications.clearLastNotificationResponse();
        router.navigate('/money');
        return;
      }
      if (tag !== 'aysa-water' && tag !== 'aysa-test') return;
      Notifications.clearLastNotificationResponse();
      router.navigate({ pathname: '/health', params: { section: 'water' } });
    };
    handle(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [ready]);
}

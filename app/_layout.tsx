// ルートレイアウト：Provider、スプラッシュ、通知同期、通知からの画面遷移。
import React, { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import * as SystemUI from 'expo-system-ui';

import { PreferencesProvider, usePreferences } from '@/store/PreferencesContext';
import { ThemeProvider, useColors, useIsDark } from '@/store/ThemeContext';
import { TripsProvider, useTrips } from '@/store/TripsContext';
import { syncScheduledNotifications } from '@/services/notifications';
import { InstallBanner } from '@/components/InstallBanner';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const c = useColors();
  const isDark = useIsDark();
  const router = useRouter();
  const { prefs, loading: prefsLoading } = usePreferences();
  const { trips, loading: tripsLoading } = useTrips();

  const ready = !prefsLoading && !tripsLoading;
  const tripsRef = useRef(trips);
  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (Platform.OS !== 'web') void SystemUI.setBackgroundColorAsync(c.page);
  }, [c.page]);

  // Service Worker を登録（Web のみ）。
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  // 旅程／設定の変更時と、アプリに戻ったときに通知を再同期。
  useEffect(() => {
    if (!ready) return;
    void syncScheduledNotifications(trips, prefs);
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncScheduledNotifications(trips, prefs);
    });
    return () => sub.remove();
  }, [ready, trips, prefs]);

  // 通知をタップしたら、起動中・コールドスタートのどちらでも該当の旅程を開く。
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    let lastHandled: string | null = null;

    const handle = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const { identifier, content } = response.notification.request;
      const key = `${identifier}:${response.notification.date}`;
      if (lastHandled === key) return;
      lastHandled = key;
      Notifications.clearLastNotificationResponse();
      const tripId = content.data?.tripId;
      if (typeof tripId === 'string' && tripsRef.current.some((t) => t.id === tripId)) {
        router.push(`/trip/${tripId}`);
      }
    };

    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    handle(Notifications.getLastNotificationResponse());
    return () => sub.remove();
  }, [ready, router]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.page },
          animation: Platform.OS === 'ios' ? 'default' : 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="trip/[id]" />
        <Stack.Screen name="add" />
        <Stack.Screen name="edit/[id]" />
        <Stack.Screen name="tutorial" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="install" />
      </Stack>
      <InstallBanner />
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PreferencesProvider>
          <ThemeProvider>
            <TripsProvider>
              <RootNavigator />
            </TripsProvider>
          </ThemeProvider>
        </PreferencesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

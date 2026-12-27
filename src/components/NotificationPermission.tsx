import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  ensurePermissions,
  getNotificationPermission,
  syncScheduledNotifications,
} from '@/services/notifications';
import type { NotificationPermission as Permission } from '@/services/notifications';
import { useColors } from '@/store/ThemeContext';
import { usePreferences } from '@/store/PreferencesContext';
import { useTrips } from '@/store/TripsContext';
import { Icon } from './icons';

export function NotificationPermission({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const c = useColors();
  const { trips } = useTrips();
  const { prefs } = usePreferences();
  const [permission, setPermission] = useState<Permission | null>(null);

  const refresh = useCallback(() => {
    if (Platform.OS === 'web') return;
    void getNotificationPermission().then(setPermission).catch(() => {});
  }, []);

  useFocusEffect(refresh);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh, trips]);

  if (Platform.OS === 'web' || permission === null) return null;
  if (!alwaysShow && permission === 'granted') return null;

  const onPress = async () => {
    try {
      if (permission === 'undetermined') {
        await ensurePermissions();
        await syncScheduledNotifications(trips, prefs);
        refresh();
      } else {
        await Linking.openSettings();
      }
    } catch {
      Alert.alert('設定を開けませんでした', '端末の「設定」アプリから通知を確認してください。');
    }
  };

  const title =
    permission === 'granted'
      ? '通知は許可されています'
      : permission === 'denied'
        ? '通知がオフになっています'
        : '通知を有効にする';
  const sub =
    permission === 'granted'
      ? 'タップすると端末の設定を開きます'
      : permission === 'denied'
        ? '端末の設定で許可すると、出発前にお知らせします'
        : 'タップして、旅程のリマインドを受け取る';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => void onPress()}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        marginBottom: 20,
        borderRadius: 20,
        borderCurve: 'continuous',
        backgroundColor: permission === 'granted' ? c.surface : c.accentSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name="bell" size={22} color={c.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.ink, fontSize: 15, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: c.ink2, fontSize: 13, marginTop: 3, lineHeight: 18 }}>{sub}</Text>
      </View>
      <Icon name="chevron" size={16} color={c.ink2} />
    </Pressable>
  );
}

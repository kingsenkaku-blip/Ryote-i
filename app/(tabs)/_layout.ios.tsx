import React from 'react';
import { NativeTabs, Icon, Label } from 'expo-router/unstable-native-tabs';
import { useColors } from '@/store/ThemeContext';

export default function IOSTabsLayout() {
  const c = useColors();
  return (
    <NativeTabs tintColor={c.accent} backgroundColor={c.surface} iconColor={{ default: c.ink2, selected: c.accent }}>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: 'suitcase', selected: 'suitcase.fill' }} />
        <Label>旅程</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="alerts">
        <Icon sf={{ default: 'bell', selected: 'bell.fill' }} />
        <Label>通知</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} />
        <Label>設定</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

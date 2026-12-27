import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from './icons';
import { useColors } from '@/store/ThemeContext';

const LABELS: Partial<Record<IconName, string>> = {
  back: '戻る',
  plus: '旅程を追加',
  edit: '編集',
  close: '閉じる',
  share: '旅程を共有',
  more: 'その他の操作',
};

export function RoundBtn({
  icon,
  onPress,
  accent,
}: {
  icon: IconName;
  onPress: () => void;
  accent?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={LABELS[icon] ?? icon}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: accent ? c.accent : c.surface,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={21} color={accent ? c.accentInk : c.accent} strokeWidth={2} />
    </Pressable>
  );
}

export function Header({
  title,
  sub,
  left,
  right,
}: {
  title: string;
  sub?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: c.page }}>
      {left ? (
        <View
          style={{
            width: '100%',
            maxWidth: 760,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: 10,
            minHeight: 52,
          }}
        >
          {left}
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={{ flex: 1, fontSize: 17, fontWeight: '600', color: c.ink, textAlign: 'center' }}
          >
            {title}
          </Text>
          <View style={{ minWidth: 44, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{right}</View>
        </View>
      ) : (
        <View
          style={{
            width: '100%',
            maxWidth: 760,
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: 16,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 34, fontWeight: '800', letterSpacing: -0.5, color: c.ink }}
            >
              {title}
            </Text>
            {sub ? <Text style={{ fontSize: 14, color: c.ink2, marginTop: 3 }}>{sub}</Text> : null}
          </View>
          {right}
        </View>
      )}
    </View>
  );
}

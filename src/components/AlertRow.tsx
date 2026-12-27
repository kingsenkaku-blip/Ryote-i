// ─────────────────────────────────────────────────────────────
// 通知一覧の 1 行
// design_reference の AlertRow を RN 化。
// ─────────────────────────────────────────────────────────────
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from './icons';
import type { Reminder } from '@/types';
import { fmtTime } from '@/lib/datetime';
import { useColors } from '@/store/ThemeContext';
import { Mono, Tag } from './ui';

const KIND_ALERT: Record<Reminder['kind'], { tone: 'accent' | 'neutral' }> = {
  packing: { tone: 'accent' },
  final: { tone: 'accent' },
  checkin: { tone: 'neutral' },
  checkout: { tone: 'neutral' },
  item: { tone: 'neutral' },
};

export function AlertRow({ r, last }: { r: Reminder; last: boolean }) {
  const c = useColors();
  const router = useRouter();
  const meta = KIND_ALERT[r.kind];
  const big = r.kind === 'packing' || r.kind === 'final';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="この通知の旅程を開きます"
      onPress={() => router.push(`/trip/${r.tripId}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: c.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ width: 48, alignItems: 'flex-start', paddingTop: 1 }}>
        <Mono style={{ fontSize: 15, color: c.ink, fontWeight: '500' }}>{fmtTime(r.when)}</Mono>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={{ fontSize: 15, fontWeight: big ? '600' : '500', color: c.ink }}>{r.label}</Text>
          <Tag tone={meta.tone}>{r.lead}</Tag>
        </View>
        <Text style={{ fontSize: 12.5, color: c.ink2, marginTop: 3 }}>
          {r.sub ? `${r.sub} · ` : ''}{r.tripTitle}
        </Text>
      </View>
      <Icon name="chevron" size={15} color={c.ink3} />
    </Pressable>
  );
}

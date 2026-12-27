import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Trip } from '@/types';
import { D, daysUntil, fmtMD, fmtTime, fmtWD, relDay } from '@/lib/datetime';
import { cardShadow } from '@/lib/theme';
import { useColors, useIsDark } from '@/store/ThemeContext';
import { Icon } from './icons';

export function tripStatus(trip: Trip, now: Date = new Date()): string {
  const start = D(trip.start);
  const end = D(trip.end);
  if (daysUntil(end, now) < 0) return '終了';
  if (daysUntil(start, now) < 0) return '旅行中';
  return relDay(start, now);
}

export function TripCard({
  trip,
  onPress,
  onLongPress,
  hero,
}: {
  trip: Trip;
  onPress: () => void;
  onLongPress?: () => void;
  hero?: boolean;
}) {
  const c = useColors();
  const isDark = useIsDark();
  const start = D(trip.start);
  const end = D(trip.end);
  const now = new Date();
  const sorted = [...trip.items].sort((a, b) => D(a.at).getTime() - D(b.at).getTime());
  const next = sorted.find((it) => D(it.at) >= now) ?? sorted[0];
  const days = daysUntil(end, start) + 1;
  const packed = trip.packingList.filter((p) => p.done).length;

  const heroBg = isDark ? '#285d50' : '#2f6f5e';
  const fg = hero ? '#ffffff' : c.ink;
  const secondary = hero ? 'rgba(255,255,255,0.84)' : c.ink2;
  const divider = hero ? 'rgba(255,255,255,0.22)' : c.line;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${trip.title}、${trip.place}、${tripStatus(trip, now)}`}
      accessibilityHint={onLongPress ? '長押しで複製やアーカイブなどの操作を表示します' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        {
          backgroundColor: hero ? heroBg : c.surface,
          borderWidth: hero ? 0 : StyleSheet.hairlineWidth,
          borderColor: c.line,
          borderRadius: hero ? 26 : 20,
          borderCurve: 'continuous',
          padding: hero ? 22 : 16,
          marginBottom: 12,
          opacity: pressed ? 0.82 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        hero ? cardShadow(isDark) : null,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: hero ? 18 : 10 }}>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 99,
            backgroundColor: hero ? 'rgba(255,255,255,0.16)' : c.accentSoft,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: '600', color: hero ? '#fff' : c.accent }}>
            {tripStatus(trip, now)}
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: secondary }}>{trip.scope}</Text>
        {!trip.notificationsEnabled ? <Icon name="moon" size={13} color={secondary} /> : null}
        <View style={{ flex: 1 }} />
        <Icon name="chevron" size={17} color={secondary} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          numberOfLines={2}
          style={{
            flex: 1,
            fontSize: hero ? 32 : 21,
            fontWeight: '700',
            letterSpacing: -0.4,
            color: fg,
          }}
        >
          {trip.place}
        </Text>
      </View>
      <Text numberOfLines={1} style={{ fontSize: hero ? 16 : 14, color: secondary, marginTop: 4 }}>
        {trip.title}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: hero ? 16 : 10 }}>
        <Icon name="clock" size={15} color={secondary} />
        <Text style={{ fontSize: 14, color: fg, fontVariant: ['tabular-nums'], flexShrink: 1 }}>
          {fmtMD(start)}({fmtWD(start)})
          {trip.start !== trip.end ? ` – ${fmtMD(end)}(${fmtWD(end)})` : ''}
          {days > 1 ? `  ·  ${days}日間` : ''}
        </Text>
      </View>

      {hero && next ? (
        <View
          style={{
            marginTop: 20,
            padding: 14,
            borderRadius: 16,
            borderCurve: 'continuous',
            backgroundColor: 'rgba(255,255,255,0.12)',
          }}
        >
          <Text style={{ fontSize: 12, color: secondary, marginBottom: 5 }}>
            {D(next.at) >= now ? '次の予定' : '最初の予定'} · {fmtMD(D(next.at))} {fmtTime(D(next.at))}
          </Text>
          <Text numberOfLines={2} style={{ fontSize: 17, fontWeight: '600', color: '#fff' }}>
            {next.title}
          </Text>
        </View>
      ) : null}

      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: divider, marginTop: 16, marginBottom: 12 }} />

      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <Text style={{ fontSize: 13, color: secondary }}>予定 {trip.items.length}件</Text>
        {trip.packingList.length > 0 ? (
          <Text style={{ fontSize: 13, color: secondary }}>
            持ち物 {packed}/{trip.packingList.length}
          </Text>
        ) : null}
        {trip.stay ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
            <Icon name="bed" size={14} color={secondary} />
            <Text numberOfLines={1} style={{ fontSize: 13, color: secondary, flexShrink: 1 }}>
              {trip.stay.hotel}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

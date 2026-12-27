import React, { useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Stay, Trip } from '@/types';
import { D, daysUntil, fmtMD, fmtTime, fmtWD } from '@/lib/datetime';
import { fmtDateLong } from '@/lib/format';
import { contentWidth } from '@/lib/layout';
import { haptic } from '@/lib/haptics';
import { buildReminders } from '@/features/itinerary/buildReminders';
import { useColors } from '@/store/ThemeContext';
import { usePreferences } from '@/store/PreferencesContext';
import { useTrips } from '@/store/TripsContext';
import { Header, RoundBtn } from '@/components/Header';
import { Icon, IconName } from '@/components/icons';
import { Card, Mono, ScopeTag, SectionLabel, SegBar, SeverityDots, Tag, Toggle } from '@/components/ui';
import { TimelineItem } from '@/components/TimelineItem';
import { PackingList } from '@/components/PackingList';
import { tripStatus } from '@/components/TripCard';

function defaultStay(trip: Trip): Stay {
  return { hotel: '宿泊先', checkin: `${trip.start}T15:00`, checkout: `${trip.end}T11:00` };
}

type DetailTab = 'timeline' | 'packing' | 'notifications';

export function DetailScreen({ tripId }: { tripId: string }) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { prefs } = usePreferences();
  const { getTrip, updateTrip, deleteTrip, duplicateTrip } = useTrips();
  const trip = getTrip(tripId);
  const [tab, setTab] = useState<DetailTab>('timeline');

  // 宿泊を OFF→ON に戻したとき、前回の宿泊内容を復元する。
  const [lastStay, setLastStay] = useState<Stay | null>(trip?.stay ?? null);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  if (!trip) {
    return (
      <View style={{ flex: 1, backgroundColor: c.page }}>
        <Header title="旅程" left={<RoundBtn icon="back" onPress={goBack} />} />
        <Text style={{ color: c.ink2, textAlign: 'center', marginTop: 40 }}>旅程が見つかりませんでした</Text>
      </View>
    );
  }

  const start = D(trip.start);
  const end = D(trip.end);
  const rs = buildReminders(trip, prefs.notifications);
  const sortedItems = [...trip.items].sort((a, b) => D(a.at).getTime() - D(b.at).getTime());
  const days: { date: string; items: Trip['items'] }[] = [];
  for (const item of sortedItems) {
    const date = item.at.slice(0, 10);
    const last = days[days.length - 1];
    if (last && last.date === date) last.items.push(item);
    else days.push({ date, items: [item] });
  }

  const update = (patch: Partial<Trip>) => {
    void updateTrip(trip.id, patch).catch(() =>
      Alert.alert('保存できませんでした', 'もう一度お試しください。'),
    );
  };

  const onToggleStay = (on: boolean) => {
    if (on) {
      update({ stay: lastStay ?? defaultStay(trip) });
    } else {
      setLastStay(trip.stay);
      update({ stay: null });
    }
  };

  const onShare = async () => {
    const lines = [
      trip.title,
      `${trip.place}  ${fmtDateLong(start)}${trip.start !== trip.end ? ` – ${fmtDateLong(end)}` : ''}`,
    ];
    for (const day of days) {
      lines.push('', fmtDateLong(D(day.date)));
      for (const item of day.items) {
        lines.push(`${fmtTime(D(item.at))} ${item.title}${item.sub ? `（${item.sub}）` : ''}`);
      }
    }
    if (trip.stay) lines.push('', `宿泊先: ${trip.stay.hotel}`);
    try {
      await Share.share({ title: trip.title, message: lines.join('\n') });
    } catch {
      Alert.alert('共有できませんでした', 'もう一度お試しください。');
    }
  };

  const openMap = async (query: string) => {
    const encoded = encodeURIComponent(query);
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?q=${encoded}`
        : `https://www.google.com/maps/search/?api=1&query=${encoded}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('地図を開けませんでした', 'もう一度お試しください。');
    }
  };

  const onDuplicate = async () => {
    try {
      const copy = await duplicateTrip(trip.id);
      if (copy) {
        haptic('success');
        router.replace(`/trip/${copy.id}`);
      }
    } catch {
      Alert.alert('複製できませんでした', 'もう一度お試しください。');
    }
  };

  const onArchive = async () => {
    try {
      await updateTrip(trip.id, { archived: !trip.archived });
      haptic('success');
      if (!trip.archived) goBack();
    } catch {
      Alert.alert('保存できませんでした', 'もう一度お試しください。');
    }
  };

  const onDelete = () => {
    Alert.alert('旅程を削除', `「${trip.title}」を削除しますか？この操作は元に戻せません。`, [
      { text: 'キャンセル', style: 'cancel' },
      {
        text: '削除',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTrip(trip.id);
            goBack();
          } catch {
            Alert.alert('削除できませんでした', 'もう一度お試しください。');
          }
        },
      },
    ]);
  };

  const showMenu = () => {
    const actions = [
      { label: '旅程を編集', run: () => router.push(`/edit/${trip.id}`) },
      { label: '旅程を共有', run: () => void onShare() },
      { label: '複製', run: () => void onDuplicate() },
      { label: trip.archived ? 'アーカイブを解除' : 'アーカイブ', run: () => void onArchive() },
      { label: '旅程を削除', run: onDelete },
    ];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: trip.title,
        options: [...actions.map((a) => a.label), 'キャンセル'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: 4,
        userInterfaceStyle: c.dark ? 'dark' : 'light',
      },
      (index) => actions[index]?.run(),
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <Header
        title=""
        left={<RoundBtn icon="back" onPress={goBack} />}
        right={
          <>
            <RoundBtn icon="share" onPress={() => void onShare()} />
            <RoundBtn icon="edit" onPress={() => router.push(`/edit/${trip.id}`)} />
            {Platform.OS === 'ios' ? <RoundBtn icon="more" onPress={showMenu} /> : null}
          </>
        }
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={[
            contentWidth,
            { paddingHorizontal: 20, paddingTop: 4, paddingBottom: insets.bottom + 32 },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>{tripStatus(trip)}</Text>
            {trip.archived ? <Tag>アーカイブ済み</Tag> : null}
          </View>
          <Text
            accessibilityRole="header"
            style={{ color: c.ink, fontSize: 34, fontWeight: '800', letterSpacing: -0.5, marginTop: 4 }}
          >
            {trip.place}
          </Text>
          <Text style={{ fontSize: 16, color: c.ink2, marginTop: 4 }}>{trip.title}</Text>
          <Text style={{ fontSize: 14, color: c.ink2, marginTop: 10, fontVariant: ['tabular-nums'] }}>
            {start.getFullYear()}年 {fmtMD(start)}({fmtWD(start)})
            {trip.start !== trip.end ? ` – ${fmtMD(end)}(${fmtWD(end)})` : ''}
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 20, flexWrap: 'wrap' }}>
            <ScopeTag scope={trip.scope} />
            {trip.notificationsEnabled ? <Tag tone="accent">通知 {rs.length}件</Tag> : <Tag tone="neutral">通知オフ</Tag>}
            {trip.stay ? <Tag tone="neutral">宿泊あり</Tag> : null}
          </View>

          <View style={{ marginBottom: 20 }}>
            <SegBar<DetailTab>
              value={tab}
              options={[
                { value: 'timeline', label: '予定' },
                { value: 'packing', label: '持ち物' },
                { value: 'notifications', label: '通知' },
              ]}
              onChange={setTab}
            />
          </View>

          {tab === 'timeline' ? (
            <>
              {days.map((day, index) => (
                <View key={day.date} style={{ marginBottom: 20 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginLeft: 2, marginBottom: 10 }}>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: c.ink }}>{fmtDateLong(D(day.date))}</Text>
                    <Text style={{ fontSize: 13, color: c.ink2 }}>{daysUntil(D(day.date), start) + 1}日目</Text>
                  </View>
                  <Card style={{ paddingTop: 18, paddingBottom: 18 }}>
                    {day.items.map((it, i) => (
                      <TimelineItem key={it.id} trip={trip} item={it} last={i === day.items.length - 1} />
                    ))}
                  </Card>
                </View>
              ))}

              <SectionLabel style={{ marginLeft: 2, marginBottom: 10 }}>場所</SectionLabel>
              <Card style={{ paddingVertical: 0 }}>
                <MapRow title={trip.place} sub="目的地を地図で開く" onPress={() => void openMap(trip.place)} last={!trip.stay} />
                {trip.stay ? (
                  <MapRow
                    title={trip.stay.hotel}
                    sub={`宿泊 · ${fmtMD(D(trip.stay.checkin))} ${fmtTime(D(trip.stay.checkin))} チェックイン`}
                    onPress={() => void openMap(`${trip.place} ${trip.stay!.hotel}`)}
                    last
                  />
                ) : null}
              </Card>
            </>
          ) : null}

          {tab === 'packing' ? (
            <>
              <SectionLabel style={{ marginLeft: 2, marginBottom: 10 }}>持ち物チェックリスト</SectionLabel>
              <PackingList tripId={trip.id} items={trip.packingList} />
            </>
          ) : null}

          {tab === 'notifications' ? (
            <>
              <SectionLabel style={{ marginLeft: 2, marginBottom: 10 }}>通知の設定</SectionLabel>
              <Card style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: c.ink }}>重大度</Text>
                    <Text style={{ fontSize: 13, color: c.ink2, marginTop: 2 }}>高いほど通知を手厚く、前日に最終確認</Text>
                  </View>
                  <SeverityDots level={trip.severity} size={7} />
                </View>
                <SegBar
                  value={trip.severity}
                  options={[
                    { value: '低', label: '低' },
                    { value: '標準', label: '標準' },
                    { value: '高', label: '高' },
                  ]}
                  onChange={(v) => update({ severity: v })}
                />
              </Card>

              <Card style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: c.ink }}>荷造りリマインド</Text>
                    <Text style={{ fontSize: 13, color: c.ink2, marginTop: 2 }}>前日 19:30 に「荷造りをしてください」</Text>
                  </View>
                  <Toggle label="荷造りリマインド" on={trip.packing} onChange={(v) => update({ packing: v })} />
                </View>
              </Card>

              <Card style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: c.ink }}>宿泊</Text>
                    <Text style={{ fontSize: 13, color: c.ink2, marginTop: 2 }}>
                      {trip.stay ? trip.stay.hotel : 'チェックイン/アウトの通知なし'}
                    </Text>
                  </View>
                  <Toggle label="宿泊" on={!!trip.stay} onChange={onToggleStay} />
                </View>
                {trip.stay ? (
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <StayCell label="チェックイン" d={D(trip.stay.checkin)} />
                    <StayCell label="チェックアウト" d={D(trip.stay.checkout)} />
                  </View>
                ) : null}
              </Card>

              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: c.ink }}>この旅程は通知しない</Text>
                    <Text style={{ fontSize: 13, color: c.ink2, marginTop: 2 }}>
                      ONにすると通知を生成せず、通知一覧にも出しません
                    </Text>
                  </View>
                  <Toggle
                    label="この旅程は通知しない"
                    on={!trip.notificationsEnabled}
                    onChange={(v) => update({ notificationsEnabled: !v })}
                  />
                </View>
              </Card>

              {trip.notificationsEnabled && rs.length > 0 ? (
                <>
                  <SectionLabel style={{ marginLeft: 2, marginTop: 22, marginBottom: 10 }}>
                    この旅程の通知プレビュー
                  </SectionLabel>
                  <Card style={{ paddingVertical: 0 }}>
                    {rs.map((r, i) => (
                      <View
                        key={r.id}
                        style={{
                          flexDirection: 'row',
                          gap: 12,
                          alignItems: 'center',
                          paddingVertical: 12,
                          borderBottomWidth: i === rs.length - 1 ? 0 : StyleSheet.hairlineWidth,
                          borderBottomColor: c.line,
                        }}
                      >
                        <Mono style={{ fontSize: 13, color: c.ink2, width: 88 }}>
                          {fmtMD(r.when)} {fmtTime(r.when)}
                        </Mono>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, color: c.ink }}>{r.label}</Text>
                          <Text style={{ fontSize: 12, color: c.ink2, marginTop: 2 }}>{r.lead}</Text>
                        </View>
                      </View>
                    ))}
                  </Card>
                </>
              ) : null}
            </>
          ) : null}

          <SectionLabel style={{ marginLeft: 2, marginTop: 28, marginBottom: 10 }}>操作</SectionLabel>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <ActionBtn icon="copy" label="複製" onPress={() => void onDuplicate()} />
            <ActionBtn
              icon={trip.archived ? 'unarchive' : 'archive'}
              label={trip.archived ? '解除' : 'アーカイブ'}
              onPress={() => void onArchive()}
            />
            <ActionBtn icon="trash" label="削除" onPress={onDelete} danger />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function MapRow({ title, sub, onPress, last }: { title: string; sub: string; onPress: () => void; last?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}を地図で開く`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: c.line,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: c.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="map" size={19} color={c.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, color: c.ink, fontWeight: '500' }}>{title}</Text>
        <Text style={{ fontSize: 12.5, color: c.ink2, marginTop: 2 }}>{sub}</Text>
      </View>
      <Icon name="chevron" size={16} color={c.ink3} />
    </Pressable>
  );
}

function StayCell({ label, d }: { label: string; d: Date }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.sunken, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
      <Text style={{ fontSize: 12, color: c.ink2, marginBottom: 3 }}>{label}</Text>
      <Mono style={{ fontSize: 14, color: c.ink, fontWeight: '500' }}>
        {fmtMD(d)} {fmtTime(d)}
      </Mono>
    </View>
  );
}

function ActionBtn({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const c = useColors();
  const color = danger ? (c.dark ? '#ef8b80' : '#b94a40') : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 64,
        borderRadius: 16,
        borderCurve: 'continuous',
        backgroundColor: c.surface,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={20} color={color} />
      <Text style={{ fontSize: 12, color, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

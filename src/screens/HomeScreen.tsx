import React, { useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { D, daysUntil } from '@/lib/datetime';
import { contentWidth } from '@/lib/layout';
import { haptic } from '@/lib/haptics';
import { useColors } from '@/store/ThemeContext';
import { useTrips } from '@/store/TripsContext';
import { Header, RoundBtn } from '@/components/Header';
import { Icon } from '@/components/icons';
import { PrimaryBtn, SectionLabel, SegBar } from '@/components/ui';
import { TripCard } from '@/components/TripCard';
import type { Trip } from '@/types';

export function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { trips, duplicateTrip, setArchived } = useTrips();
  const [selectedView, setView] = useState<'active' | 'archived'>('active');
  const hasArchived = trips.some((t) => t.archived);
  const view = hasArchived ? selectedView : 'active';

  const sorted = useMemo(() => {
    const list = trips
      .filter((t) => (view === 'archived' ? t.archived : !t.archived))
      .sort((a, b) => D(a.start).getTime() - D(b.start).getTime());
    if (view === 'archived') return list.reverse();
    const now = new Date();
    // 終了した旅程は、これからの旅程の後ろに表示する。
    return [
      ...list.filter((t) => daysUntil(D(t.end), now) >= 0),
      ...list.filter((t) => daysUntil(D(t.end), now) < 0).reverse(),
    ];
  }, [trips, view]);

  const first = sorted[0];
  const hero = view === 'active' && first && daysUntil(D(first.end)) >= 0 ? first : undefined;
  const rest = hero ? sorted.slice(1) : sorted;
  const upcomingRest = rest.filter((t) => daysUntil(D(t.end)) >= 0);
  const past = view === 'active' ? rest.filter((t) => daysUntil(D(t.end)) < 0) : [];

  const showActions = (trip: Trip) => {
    haptic();
    const run = (p: Promise<unknown>) => {
      void p.catch(() => Alert.alert('操作できませんでした', 'もう一度お試しください。'));
    };
    const actions = [
      { label: '編集', run: () => router.push(`/edit/${trip.id}`) },
      { label: '複製', run: () => run(duplicateTrip(trip.id)) },
      {
        label: trip.archived ? 'アーカイブを解除' : 'アーカイブ',
        run: () => run(setArchived(trip.id, !trip.archived)),
      },
    ];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: trip.title,
          options: [...actions.map((a) => a.label), 'キャンセル'],
          cancelButtonIndex: actions.length,
          userInterfaceStyle: c.dark ? 'dark' : 'light',
        },
        (index) => actions[index]?.run(),
      );
    } else {
      Alert.alert(trip.title, undefined, [
        ...actions.map((a) => ({ text: a.label, onPress: a.run })),
        { text: 'キャンセル', style: 'cancel' as const },
      ]);
    }
  };

  const renderCard = (t: Trip, isHero = false) => (
    <TripCard
      key={t.id}
      trip={t}
      hero={isHero}
      onPress={() => router.push(`/trip/${t.id}`)}
      onLongPress={() => showActions(t)}
    />
  );

  const activeCount = trips.filter((t) => !t.archived).length;

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <Header
        title="旅程"
        sub={activeCount > 0 ? `${activeCount}件の旅行` : '次の旅行の予定をまとめましょう'}
        right={<RoundBtn icon="plus" accent onPress={() => router.push('/add')} />}
      />

      <ScrollView
        contentContainerStyle={[
          contentWidth,
          { paddingHorizontal: 20, paddingTop: 4, paddingBottom: insets.bottom + 28 },
        ]}
      >
        {hasArchived ? (
          <View style={{ marginBottom: 20 }}>
            <SegBar
              value={view}
              options={[
                { value: 'active', label: '旅程一覧' },
                { value: 'archived', label: 'アーカイブ' },
              ]}
              onChange={setView}
            />
          </View>
        ) : null}

        {sorted.length === 0 ? (
          <EmptyState archived={view === 'archived'} onAdd={() => router.push('/add')} />
        ) : view === 'archived' ? (
          sorted.map((t) => renderCard(t))
        ) : (
          <>
            {hero ? (
              <>
                <SectionLabel style={{ marginBottom: 10, marginLeft: 2 }}>
                  {daysUntil(D(hero.start)) < 0 ? '現在の旅行' : '次の旅行'}
                </SectionLabel>
                {renderCard(hero, true)}
              </>
            ) : null}
            {upcomingRest.length > 0 ? (
              <>
                <SectionLabel style={{ marginTop: 18, marginBottom: 10, marginLeft: 2 }}>このあとの旅程</SectionLabel>
                {upcomingRest.map((t) => renderCard(t))}
              </>
            ) : null}
            <AddButton onPress={() => router.push('/add')} />
            {past.length > 0 ? (
              <>
                <SectionLabel style={{ marginTop: 28, marginBottom: 10, marginLeft: 2 }}>終了した旅行</SectionLabel>
                {past.map((t) => renderCard(t))}
              </>
            ) : null}
            <Text style={{ color: c.ink2, fontSize: 12, textAlign: 'center', marginTop: 18 }}>
              旅程を長押しすると、編集・複製・アーカイブができます
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function AddButton({ onPress }: { onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        marginTop: 4,
        borderRadius: 16,
        borderCurve: 'continuous',
        backgroundColor: c.accentSoft,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Icon name="plus" size={18} color={c.accent} strokeWidth={2} />
      <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>旅程を追加</Text>
    </Pressable>
  );
}

function EmptyState({ archived, onAdd }: { archived: boolean; onAdd: () => void }) {
  const c = useColors();
  if (archived) {
    return (
      <View style={{ alignItems: 'center', paddingVertical: 80 }}>
        <Icon name="archive" size={40} color={c.ink3} />
        <Text style={{ color: c.ink2, fontSize: 15, marginTop: 14 }}>アーカイブした旅程はありません</Text>
      </View>
    );
  }
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: 44,
        paddingHorizontal: 24,
        marginTop: 12,
        backgroundColor: c.surface,
        borderRadius: 26,
        borderCurve: 'continuous',
      }}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 28,
          borderCurve: 'continuous',
          backgroundColor: c.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="map" size={42} color={c.accent} />
      </View>
      <Text style={{ color: c.ink, fontSize: 22, fontWeight: '700', marginTop: 22, textAlign: 'center' }}>
        最初の旅程を作りましょう
      </Text>
      <Text style={{ color: c.ink2, fontSize: 15, marginTop: 10, textAlign: 'center', lineHeight: 23 }}>
        大まかな予定を入力すると、{'\n'}自動でリストにして出発前にお知らせします。
      </Text>
      <View style={{ marginTop: 28, width: '100%' }}>
        <PrimaryBtn onPress={onAdd}>旅程を追加</PrimaryBtn>
      </View>
    </View>
  );
}

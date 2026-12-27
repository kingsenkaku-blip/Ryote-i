// ─────────────────────────────────────────────────────────────
// 旅程の追加 / 編集画面
//   ・大まかなテキストを入力するとリアルタイムでパース＆リスト化
//   ・mode='edit' のときは既存の旅程を読み込んで上書き保存
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import type { Scope, Severity } from '@/types';
import { D, fmtMD, fmtTime } from '@/lib/datetime';
import { contentWidth } from '@/lib/layout';
import { haptic } from '@/lib/haptics';
import { KIND } from '@/lib/constants';
import { parseItinerary } from '@/features/itinerary/parseItinerary';
import { useColors } from '@/store/ThemeContext';
import { usePreferences } from '@/store/PreferencesContext';
import { useTrips } from '@/store/TripsContext';
import { Header, RoundBtn } from '@/components/Header';
import { Mono, PrimaryBtn, SectionLabel, SegBar, TextField, Toggle } from '@/components/ui';

/** 編集時、既存の予定リストをテキストへ戻す（日付は変化時のみ表示）。 */
function itemsToText(items: { at: string; title: string }[]): string {
  let lastDate: string | null = null;
  return items
    .map((it) => {
      const d = D(it.at);
      const dateKey = it.at.slice(0, 10);
      const datePart = dateKey !== lastDate ? `${fmtMD(d)} ` : '';
      lastDate = dateKey;
      return `${datePart}${fmtTime(d)} ${it.title}`;
    })
    .join('\n');
}

export function AddScreen({ mode = 'add', tripId }: { mode?: 'add' | 'edit'; tripId?: string }) {
  const c = useColors();
  const router = useRouter();
  const { prefs } = usePreferences();
  const { addTrip, updateTrip, getTrip } = useTrips();

  const existing = tripId ? getTrip(tripId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [place, setPlace] = useState(existing?.place ?? '');
  const [scope, setScope] = useState<Scope>(existing?.scope ?? '国内');
  const [severity, setSeverity] = useState<Severity>(existing?.severity ?? '標準');
  const [packing, setPacking] = useState<boolean>(existing?.packing ?? prefs.notifications.packing);
  const [hasStay, setHasStay] = useState<boolean>(existing ? !!existing.stay : true);
  const [hotel, setHotel] = useState(existing?.stay?.hotel ?? '');
  const [raw, setRaw] = useState(existing ? itemsToText(existing.items) : '');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [itineraryFocused, setItineraryFocused] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const editYear = existing ? Number(existing.start.slice(0, 4)) : undefined;
  const items = useMemo(() => parseItinerary(raw, editYear), [raw, editYear]);
  const valid = place.trim().length > 0 && items.length > 0;

  const goBack = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const insertExample = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    setRaw(`${d.getMonth() + 1}/${d.getDate()} 9:00 自宅を出発\n12:00 ランチ\n15:00 観光`);
  };

  const onSubmit = async () => {
    if (!valid || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    Keyboard.dismiss();
    const dates = items.map((i) => i.at).sort();
    const start = dates[0].slice(0, 10);
    const end = dates[dates.length - 1].slice(0, 10);
    const stay = hasStay
      ? { hotel: hotel.trim() || '宿泊先', checkin: `${start}T15:00`, checkout: `${end}T11:00` }
      : null;
    const base = {
      title: title.trim() || `${place.trim()}の旅程`,
      place: place.trim(),
      scope,
      severity,
      packing,
      start,
      end,
      stay,
      items,
    };

    try {
      if (mode === 'edit' && tripId) {
        await updateTrip(tripId, base);
        haptic('success');
        goBack();
      } else {
        const created = await addTrip(base);
        haptic('success');
        router.replace(`/trip/${created.id}`);
      }
    } catch {
      Alert.alert('保存できませんでした', '入力内容はそのまま残っています。もう一度お試しください。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <Header
        title={mode === 'edit' ? '旅程を編集' : '旅程を追加'}
        left={<RoundBtn icon="back" onPress={goBack} />}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={[contentWidth, { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <TextField label="行き先" value={place} onChangeText={setPlace} placeholder="例: 大阪" />
          <TextField label="旅程名（任意）" value={title} onChangeText={setTitle} placeholder="例: 大阪 出張" />

          {/* 大まかな旅程テキスト */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={{ fontSize: 13, color: c.ink2, fontWeight: '600', marginLeft: 2 }}>大まかな旅程</Text>
            {!raw.trim() ? (
              <Pressable accessibilityRole="button" onPress={insertExample} hitSlop={8} style={{ paddingVertical: 6 }}>
                <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>入力例を使う</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={{ fontSize: 13, color: c.ink2, marginBottom: 8, marginTop: 4, lineHeight: 19 }}>
            日付と時刻を1行ずつ。日付は次の行に引き継がれます。
          </Text>
          <TextInput
            accessibilityLabel="大まかな旅程"
            onFocus={() => setItineraryFocused(true)}
            onBlur={() => setItineraryFocused(false)}
            value={raw}
            onChangeText={setRaw}
            multiline
            keyboardAppearance={c.dark ? 'dark' : 'light'}
            selectionColor={c.accent}
            placeholder={'6/12 7:09 のぞみ211号\n9:30 京都駅\n12:00 清水寺'}
            placeholderTextColor={c.ink3}
            style={{
              minHeight: 150,
              padding: 16,
              borderRadius: 16,
              borderCurve: 'continuous',
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.line,
              backgroundColor: c.surface,
              color: c.ink,
              fontSize: 16,
              lineHeight: 25,
              textAlignVertical: 'top',
            }}
          />

          {/* ライブプレビュー */}
          {items.length > 0 ? (
            <View
              style={{
                marginTop: 12,
                backgroundColor: c.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: c.line,
                borderRadius: 16,
                paddingHorizontal: 14,
              }}
            >
              <Text style={{ fontSize: 11, color: c.accent, fontWeight: '600', paddingTop: 8, paddingBottom: 4, letterSpacing: 0.4 }}>
                {items.length}件をリスト化しました
              </Text>
              {items.map((it, i) => (
                <View
                  key={it.id}
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    alignItems: 'center',
                    paddingVertical: 9,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: c.line,
                  }}
                >
                  <Mono style={{ fontSize: 12.5, color: c.ink2, width: 88 }}>
                    {fmtMD(D(it.at))} {fmtTime(D(it.at))}
                  </Mono>
                  <Text style={{ fontSize: 13.5, color: c.ink, flex: 1 }} numberOfLines={1}>
                    {it.title}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: c.ink3 }}>{KIND[it.kind].label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* 区分 */}
          <SectionLabel style={{ marginTop: 22, marginBottom: 8 }}>区分</SectionLabel>
          <SegBar
            value={scope}
            options={[
              { value: '国内', label: '国内' },
              { value: '国際', label: '国際' },
            ]}
            onChange={setScope}
          />
          <Text style={{ fontSize: 12.5, color: c.ink2, marginTop: 7, marginLeft: 2, lineHeight: 17 }}>
            国際線・早朝出発は通知が自動で2回に増えます
          </Text>

          {/* 重大度 */}
          <SectionLabel style={{ marginTop: 18, marginBottom: 8 }}>重大度</SectionLabel>
          <SegBar
            value={severity}
            options={[
              { value: '低', label: '低' },
              { value: '標準', label: '標準' },
              { value: '高', label: '高' },
            ]}
            onChange={setSeverity}
          />

          {/* 荷造り・宿泊 */}
          <View
            style={{
              backgroundColor: c.surface,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: c.line,
              borderRadius: 20,
              paddingHorizontal: 16,
              marginTop: 18,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: c.line,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, color: c.ink, fontWeight: '500' }}>荷造りリマインド</Text>
                <Text style={{ fontSize: 12, color: c.ink2, marginTop: 2 }}>前日 19:30</Text>
              </View>
              <Toggle label="荷造りリマインド" on={packing} onChange={setPacking} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, color: c.ink, fontWeight: '500' }}>宿泊する</Text>
                <Text style={{ fontSize: 12, color: c.ink2, marginTop: 2 }}>チェックイン/アウト前に通知</Text>
              </View>
              <Toggle label="宿泊する" on={hasStay} onChange={setHasStay} />
            </View>
          </View>
          {hasStay ? (
            <View style={{ marginTop: 12 }}>
              <TextField label="宿泊先（任意）" value={hotel} onChangeText={setHotel} placeholder="例: 大阪ステーションホテル" />
            </View>
          ) : null}

        </ScrollView>
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: keyboardVisible ? 12 : Math.max(insets.bottom, 12),
            backgroundColor: c.page,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: c.line,
          }}
        >
          <View style={contentWidth}>
            {keyboardVisible || itineraryFocused ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ flex: 1, fontSize: 12, color: c.ink2 }}>
                  {!valid ? '行き先と、1行以上の予定を入力してください' : ''}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="キーボードを閉じる" onPress={() => Keyboard.dismiss()} hitSlop={8}>
                  <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>完了</Text>
                </Pressable>
              </View>
            ) : !valid ? (
              <Text style={{ fontSize: 12, color: c.ink2, textAlign: 'center', marginBottom: 8 }}>
                行き先と、1行以上の予定を入力してください
              </Text>
            ) : null}
            <PrimaryBtn onPress={onSubmit} disabled={!valid || saving}>
              {saving ? '保存中…' : mode === 'edit' ? '変更を保存' : '旅程を作成'}
            </PrimaryBtn>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

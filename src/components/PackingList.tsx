// ─────────────────────────────────────────────────────────────
// 持ち物チェックリスト（旅程詳細内）
//   ・追加 / 編集 / 削除 / チェック完了
// ─────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { haptic } from '@/lib/haptics';
import type { PackingItem } from '@/types';
import { useColors } from '@/store/ThemeContext';
import { useTrips } from '@/store/TripsContext';
import { Icon } from './icons';

export function PackingList({ tripId, items }: { tripId: string; items: PackingItem[] }) {
  const c = useColors();
  const { addPackingItem, editPackingItem, togglePackingItem, deletePackingItem } = useTrips();
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const doneCount = items.filter((i) => i.done).length;

  const submitNew = () => {
    const label = draft.trim();
    if (!label) return;
    haptic();
    void addPackingItem(tripId, label).catch(() => {
      setDraft((current) => current || label);
      Alert.alert('保存できませんでした', 'もう一度お試しください。');
    });
    setDraft('');
  };

  const startEdit = (item: PackingItem) => {
    setEditingId(item.id);
    setEditText(item.label);
  };

  const commitEdit = () => {
    if (editingId && editText.trim()) {
      void editPackingItem(tripId, editingId, editText);
    }
    setEditingId(null);
    setEditText('');
  };

  return (
    <View style={{ backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, borderRadius: 20, borderCurve: 'continuous', padding: 6 }}>
      {items.length > 0 ? (
        <View style={{ paddingHorizontal: 10, paddingTop: 10, paddingBottom: 8 }}>
          <Text style={{ fontSize: 13, color: c.ink2, marginBottom: 8 }}>
            {doneCount}/{items.length} 完了
          </Text>
          <View style={{ height: 5, borderRadius: 99, backgroundColor: c.sunken, overflow: 'hidden' }}>
            <View style={{ height: 5, width: `${(doneCount / items.length) * 100}%`, backgroundColor: c.accent, borderRadius: 99 }} />
          </View>
        </View>
      ) : (
        <Text style={{ fontSize: 14, color: c.ink2, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 4, lineHeight: 21 }}>
          旅行に持っていくものを追加して、準備できたものからチェックしましょう。
        </Text>
      )}

      {items.map((item, i) => (
        <View
          key={item.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 11,
            paddingHorizontal: 10,
            borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
            borderTopColor: c.line,
          }}
        >
          {/* チェックボックス */}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={item.label}
            accessibilityState={{ checked: item.done }}
            onPress={() => {
              haptic();
              void togglePackingItem(tripId, item.id);
            }}
            hitSlop={8}
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              borderWidth: 1.6,
              borderColor: item.done ? c.accent : c.lineStrong,
              backgroundColor: item.done ? c.accent : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {item.done ? <Icon name="check" size={15} color={c.accentInk} strokeWidth={2.2} /> : null}
          </Pressable>

          {/* ラベル（編集中は入力欄） */}
          {editingId === item.id ? (
            <TextInput
              accessibilityLabel="持ち物を編集"
              keyboardAppearance={c.dark ? 'dark' : 'light'}
              value={editText}
              onChangeText={setEditText}
              onBlur={commitEdit}
              onSubmitEditing={commitEdit}
              autoFocus
              style={{ flex: 1, fontSize: 16, color: c.ink, paddingVertical: 4 }}
            />
          ) : (
            <Pressable style={{ flex: 1 }} onPress={() => startEdit(item)}>
              <Text
                style={{
                  fontSize: 16,
                  color: item.done ? c.ink3 : c.ink,
                  textDecorationLine: item.done ? 'line-through' : 'none',
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          )}

          {/* 編集・削除 */}
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.label}を編集`} onPress={() => startEdit(item)} hitSlop={10}>
            <Icon name="edit" size={17} color={c.ink3} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.label}を削除`} onPress={() => deletePackingItem(tripId, item.id)} hitSlop={10}>
            <Icon name="trash" size={17} color={c.ink3} />
          </Pressable>
        </View>
      ))}

      {/* 追加行 */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 10,
          paddingHorizontal: 10,
          borderTopWidth: items.length === 0 ? 0 : StyleSheet.hairlineWidth,
          borderTopColor: c.line,
        }}
      >
        <Icon name="plus" size={18} color={c.ink3} />
        <TextInput
          accessibilityLabel="持ち物を追加"
          keyboardAppearance={c.dark ? 'dark' : 'light'}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submitNew}
          placeholder="持ち物を追加（例: パスポート）"
          placeholderTextColor={c.ink3}
          returnKeyType="done"
          style={{ flex: 1, fontSize: 16, color: c.ink, paddingVertical: 4 }}
        />
        {draft.trim() ? (
          <Pressable accessibilityRole="button" onPress={submitNew} hitSlop={10}>
            <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>追加</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

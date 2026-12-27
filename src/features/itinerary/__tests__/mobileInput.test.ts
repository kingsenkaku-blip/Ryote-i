import { describe, expect, it } from '@jest/globals';
import { parseItinerary } from '../parseItinerary';
import { D } from '@/lib/datetime';

describe('モバイル入力と日付', () => {
  it('全角の日付と時刻を読み取り、予定名の表記を保つ', () => {
    const [item] = parseItinerary('１２／２８ ０９：３０ ＮＨ８５３便', 2026);
    expect(item.at).toBe('2026-12-28T09:30');
    expect(item.title).toBe('ＮＨ８５３便');
  });

  it('日付のみの文字列をローカル日付として扱う', () => {
    const d = D('2026-12-28');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 28, 0]);
  });
});

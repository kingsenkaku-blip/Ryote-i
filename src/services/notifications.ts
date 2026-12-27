// 旅程から生成したリマインドを端末のローカル通知として登録します。
// iOS の上限に合わせて、直近 64 件を登録します。
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Preferences, Trip } from '@/types';
import { allReminders } from '@/features/itinerary/buildReminders';

const MAX_SCHEDULED = 64;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

function toPermission(p: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (
    p.granted ||
    p.status === 'granted' ||
    p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    p.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL
  ) {
    return 'granted';
  }
  if (p.status === 'undetermined' || (p.canAskAgain && p.ios?.status === Notifications.IosAuthorizationStatus.NOT_DETERMINED)) {
    return 'undetermined';
  }
  return 'denied';
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  if (Platform.OS === 'web') return 'denied';
  return toPermission(await Notifications.getPermissionsAsync());
}

let permissionRequest: Promise<boolean> | null = null;

/** 通知の許可をリクエストします。シミュレーターのローカル通知にも対応します。 */
export async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (permissionRequest) return permissionRequest;

  permissionRequest = (async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: '旅程リマインド',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (toPermission(current) === 'granted') return true;
    if (!current.canAskAgain && current.status !== 'undetermined') return false;
    const req = await Notifications.requestPermissionsAsync();
    return toPermission(req) === 'granted';
  })();

  try {
    return await permissionRequest;
  } finally {
    permissionRequest = null;
  }
}

let syncQueue: Promise<unknown> = Promise.resolve();
let syncVersion = 0;

/** 通知の再同期を順番に実行し、連続した変更で通知が重複するのを防ぎます。 */
export function syncScheduledNotifications(trips: Trip[], prefs: Preferences): Promise<number> {
  if (Platform.OS === 'web') return Promise.resolve(0);
  const version = ++syncVersion;
  const task = syncQueue.then(() => {
    if (version !== syncVersion) return 0;
    return performSync(trips, prefs);
  });
  syncQueue = task.catch(() => 0);
  return task;
}

async function performSync(trips: Trip[], prefs: Preferences): Promise<number> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    return 0;
  }

  const now = Date.now();
  const upcoming = allReminders(trips, prefs.notifications)
    .filter((r) => r.when.getTime() > now)
    .slice(0, MAX_SCHEDULED);

  if (upcoming.length === 0) return 0;

  try {
    if (!(await ensurePermissions())) return 0;
  } catch {
    return 0;
  }

  let count = 0;
  for (const r of upcoming) {
    if (r.when.getTime() <= Date.now()) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: r.label,
          body: r.sub ? `${r.sub} · ${r.tripTitle}` : r.tripTitle,
          data: { tripId: r.tripId, kind: r.kind },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: r.when,
        },
      });
      count++;
    } catch {
      // 個別の失敗は無視して続行。
    }
  }
  return count;
}

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** iOS の触覚フィードバック。 */
export function haptic(kind: 'selection' | 'success' = 'selection') {
  if (Platform.OS !== 'ios') return;
  const task =
    kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.selectionAsync();
  void task.catch(() => {});
}

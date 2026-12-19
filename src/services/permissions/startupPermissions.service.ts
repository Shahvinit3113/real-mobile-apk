import { Linking, Permission, PermissionsAndroid, Platform } from 'react-native';
import { Swal } from '../../components/common/SwalModal';
import { pushNotificationService } from '../../modules/notifications';

const POST_NOTIFICATIONS_PERMISSION = 'android.permission.POST_NOTIFICATIONS' as Permission;

/**
 * Returns the list of Android runtime permissions required across Call History and Push Notifications.
 */
export function getStartupAndroidPermissions(): Permission[] {
  if (Platform.OS !== 'android') return [];

  const list: Permission[] = [
    PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
    PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
  ];

  const apiLevel = Number(Platform.Version) || 0;
  if (apiLevel >= 26 && PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS) {
    list.push(PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS);
  }
  if (apiLevel >= 33) {
    list.push(POST_NOTIFICATIONS_PERMISSION);
  }

  return list;
}

let startupPermissionsPromise: Promise<void> | null = null;

/**
 * Requests all ungranted runtime permissions on first app launch and, once per install,
 * guides the user to allow unrestricted background battery usage if needed for FCM delivery.
 */
export async function requestAllStartupPermissions(): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (!PermissionsAndroid?.check || !PermissionsAndroid?.requestMultiple) return;

  if (startupPermissionsPromise) {
    return startupPermissionsPromise;
  }

  startupPermissionsPromise = (async () => {
    try {
      const required = getStartupAndroidPermissions();
      const checkResults = await Promise.all(
        required.map(perm => PermissionsAndroid.check(perm).catch(() => false))
      );
      const missing = required.filter((_, idx) => !checkResults[idx]);

      if (missing.length > 0) {
        await PermissionsAndroid.requestMultiple(missing).catch(() => ({}));
      }

      if (!pushNotificationService.isSupported()) {
        return;
      }

      // Warm up FCM token right on first launch so notifications are ready as soon as user signs in
      await pushNotificationService.getFcmToken().catch(() => null);

      const [notifEnabled, bgIgnored, alreadyPromptedBg] = await Promise.all([
        pushNotificationService.areNotificationsEnabled(),
        pushNotificationService.isBatteryOptimizationIgnored(),
        pushNotificationService.hasPromptedBatteryOptimization(),
      ]);

      if (!notifEnabled) {
        await pushNotificationService.markPromptedBatteryOptimization();
        Swal.alert(
          'Enable App Notifications',
          'Notifications are currently turned off in Android Settings. Enable them to receive lead, visit, and follow-up alerts.',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ]
        );
        return;
      }

      if (!bgIgnored && !alreadyPromptedBg) {
        await pushNotificationService.markPromptedBatteryOptimization();
        Swal.alert(
          'Allow Background Notifications',
          'To receive Firebase push notifications even when EstateFlow is closed, set battery usage to Unrestricted / Don’t optimize.',
          [
            { text: 'Later', style: 'cancel' },
            {
              text: 'Allow',
              onPress: () => {
                void pushNotificationService.openBatteryOptimizationSettings();
              },
            },
          ]
        );
      }
    } catch {
      // Never block app startup if permission prompt fails on an unsupported device
    }
  })();

  return startupPermissionsPromise;
}

/** Test-only helper to reset memoized promise across unit tests. */
export function resetStartupPermissionsForTest(): void {
  startupPermissionsPromise = null;
}

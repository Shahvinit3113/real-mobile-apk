import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  getStartupAndroidPermissions,
  requestAllStartupPermissions,
  resetStartupPermissionsForTest,
} from '../src/services/permissions/startupPermissions.service';
import { Swal } from '../src/components/common/SwalModal';

describe('startupPermissions.service', () => {
  const originalOS = Platform.OS;
  const originalVersion = Platform.Version;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: originalVersion, configurable: true });
    delete NativeModules.PushNotificationModule;
    resetStartupPermissionsForTest();
    jest.restoreAllMocks();
  });

  test('includes call, phone state/numbers, and POST_NOTIFICATIONS on Android 13+', () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 33, configurable: true });

    const perms = getStartupAndroidPermissions();
    expect(perms).toContain(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
    expect(perms).toContain(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE);
    expect(perms).toContain(PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS);
    expect(perms).toContain('android.permission.POST_NOTIFICATIONS');
  });

  test('requests ungranted runtime permissions on first launch without prompting battery optimization', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 31, configurable: true });

    const checkSpy = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const reqMultipleSpy = jest
      .spyOn(PermissionsAndroid, 'requestMultiple')
      .mockResolvedValue({} as any);
    const swalSpy = jest.spyOn(Swal, 'alert').mockImplementation(() => {});

    NativeModules.PushNotificationModule = {
      areNotificationsEnabled: jest.fn().mockResolvedValue(true),
      getFcmToken: jest.fn().mockResolvedValue('fcm-token-startup'),
      deleteFcmToken: jest.fn(),
      subscribeToTopic: jest.fn(),
      unsubscribeFromTopic: jest.fn(),
      getInitialNotification: jest.fn(),
      showLocalNotification: jest.fn(),
      scheduleReminder: jest.fn(),
      cancelReminder: jest.fn(),
    };

    await requestAllStartupPermissions();

    expect(checkSpy).toHaveBeenCalledTimes(3);
    expect(reqMultipleSpy).toHaveBeenCalledWith([
      PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
      PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS,
    ]);
    expect(swalSpy).not.toHaveBeenCalled();
  });

  test('prompts to enable app notifications when notifications are disabled in system settings', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 33, configurable: true });

    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    const swalSpy = jest.spyOn(Swal, 'alert').mockImplementation(() => {});

    NativeModules.PushNotificationModule = {
      areNotificationsEnabled: jest.fn().mockResolvedValue(false),
      getFcmToken: jest.fn().mockResolvedValue('fcm-token-startup'),
      deleteFcmToken: jest.fn(),
      subscribeToTopic: jest.fn(),
      unsubscribeFromTopic: jest.fn(),
      getInitialNotification: jest.fn(),
      showLocalNotification: jest.fn(),
      scheduleReminder: jest.fn(),
      cancelReminder: jest.fn(),
    };

    await requestAllStartupPermissions();

    expect(swalSpy).toHaveBeenCalledWith(
      'Enable App Notifications',
      expect.any(String),
      expect.any(Array)
    );
  });
});

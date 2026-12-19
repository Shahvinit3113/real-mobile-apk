import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  computeReminderTriggerMillis,
  pushNotificationService,
} from '../src/modules/notifications/services/pushNotification.service';
import { apiClient } from '../src/services/api/apiClient';

describe('computeReminderTriggerMillis', () => {
  test('computes trigger timestamp 15 minutes before AM/PM scheduled time', () => {
    const trigger = computeReminderTriggerMillis('2026-12-20', '02:30 PM', 15);
    expect(trigger).not.toBeNull();
    const d = new Date(trigger!);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(14);
    expect(d.getMinutes()).toBe(15);
  });

  test('supports 24-hour times and returns null for invalid dates', () => {
    const trigger = computeReminderTriggerMillis('2026-12-21', '09:00', 15);
    expect(trigger).not.toBeNull();
    const d = new Date(trigger!);
    expect(d.getHours()).toBe(8);
    expect(d.getMinutes()).toBe(45);

    expect(computeReminderTriggerMillis('', '09:00')).toBeNull();
    expect(computeReminderTriggerMillis(null, null)).toBeNull();
  });
});

describe('pushNotificationService', () => {
  const originalOS = Platform.OS;
  const originalVersion = Platform.Version;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: originalVersion, configurable: true });
    delete NativeModules.PushNotificationModule;
    jest.restoreAllMocks();
  });

  test('requestPermission prompts POST_NOTIFICATIONS on Android 13+', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 33, configurable: true });

    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const reqSpy = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);

    const status = await pushNotificationService.requestPermission();
    expect(status).toBe('granted');
    expect(reqSpy).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
  });

  test('initializeForUser fetches FCM token, subscribes tenant topic, and registers token', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 31, configurable: true });

    const subscribeToTopic = jest.fn().mockResolvedValue(true);
    NativeModules.PushNotificationModule = {
      areNotificationsEnabled: jest.fn().mockResolvedValue(true),
      getFcmToken: jest.fn().mockResolvedValue('fcm-token-xyz'),
      deleteFcmToken: jest.fn(),
      subscribeToTopic,
      unsubscribeFromTopic: jest.fn(),
      getInitialNotification: jest.fn().mockResolvedValue(null),
      showLocalNotification: jest.fn().mockResolvedValue(true),
      scheduleReminder: jest.fn().mockResolvedValue(true),
      cancelReminder: jest.fn().mockResolvedValue(true),
    };

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ data: { success: true } } as any);

    const token = await pushNotificationService.initializeForUser('tenant-123');
    expect(token).toBe('fcm-token-xyz');
    expect(subscribeToTopic).toHaveBeenCalledWith('tenant_tenant-123');
    expect(postSpy).toHaveBeenCalledWith(
      '/notifications/device-token',
      expect.objectContaining({
        fcmToken: 'fcm-token-xyz',
        appPackage: 'com.estate.mobile',
      })
    );
  });

  test('syncUpcomingReminders schedules future visits and follow-ups and deduplicates', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const scheduleReminder = jest.fn().mockResolvedValue(true);
    NativeModules.PushNotificationModule = {
      areNotificationsEnabled: jest.fn(),
      getFcmToken: jest.fn(),
      deleteFcmToken: jest.fn(),
      subscribeToTopic: jest.fn(),
      unsubscribeFromTopic: jest.fn(),
      getInitialNotification: jest.fn(),
      showLocalNotification: jest.fn(),
      scheduleReminder,
      cancelReminder: jest.fn(),
    };

    const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const yyyy = futureDate.getFullYear();
    const mm = String(futureDate.getMonth() + 1).padStart(2, '0');
    const dd = String(futureDate.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const count1 = await pushNotificationService.syncUpcomingReminders({
      visits: [
        {
          id: 1,
          uid: 'v-1',
          visitCode: 'VIS-001',
          tenantUid: 't-1',
          leadUid: 'l-1',
          leadName: 'Aarav',
          leadPhone: '9876543210',
          propertyUid: 'p-1',
          propertyTitle: 'Skyline Tower 3BHK',
          scheduledDate: dateStr,
          scheduledTime: '11:00 AM',
          status: 'scheduled',
          createdAt: '',
          updatedAt: '',
        },
      ],
      followUps: [
        {
          id: 2,
          uid: 'f-1',
          tenantUid: 't-1',
          leadUid: 'l-1',
          leadName: 'Priya',
          leadPhone: '9876543211',
          title: 'Share floor plan',
          type: 'call',
          priority: 'high',
          dueDate: dateStr,
          dueTime: '04:00 PM',
          status: 'pending',
          isOverdue: false,
          createdAt: '',
          updatedAt: '',
        },
      ],
    });

    expect(count1).toBe(2);
    expect(scheduleReminder).toHaveBeenCalledTimes(2);

    // Second sync with identical data should skip already-scheduled reminders
    const count2 = await pushNotificationService.syncUpcomingReminders({
      visits: [
        {
          id: 1,
          uid: 'v-1',
          visitCode: 'VIS-001',
          tenantUid: 't-1',
          leadUid: 'l-1',
          leadName: 'Aarav',
          leadPhone: '9876543210',
          propertyUid: 'p-1',
          propertyTitle: 'Skyline Tower 3BHK',
          scheduledDate: dateStr,
          scheduledTime: '11:00 AM',
          status: 'scheduled',
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    expect(count2).toBe(0);
  });

  test('sendTestPush reads top-level fcmConfigured and avoids local fallback when FCM succeeds', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 31, configurable: true });

    const showLocalNotification = jest.fn().mockResolvedValue(true);
    NativeModules.PushNotificationModule = {
      areNotificationsEnabled: jest.fn().mockResolvedValue(true),
      getFcmToken: jest.fn().mockResolvedValue('fcm-token-top-level'),
      deleteFcmToken: jest.fn(),
      subscribeToTopic: jest.fn(),
      unsubscribeFromTopic: jest.fn(),
      getInitialNotification: jest.fn(),
      showLocalNotification,
      scheduleReminder: jest.fn(),
      cancelReminder: jest.fn(),
    };

    jest.spyOn(apiClient, 'delete').mockResolvedValue({ success: true } as any);
    await pushNotificationService.unregisterOnLogout();

    const postSpy = jest.spyOn(apiClient, 'post').mockImplementation(async endpoint => {
      if (endpoint === '/notifications/device-token') {
        return { success: true } as any;
      }
      return {
        success: true,
        fcmConfigured: true,
        data: { pushSent: true },
      } as any;
    });

    const okRes = await pushNotificationService.sendTestPush();
    expect(okRes.deliveredToBackend).toBe(true);
    expect(okRes.fcmConfigured).toBe(true);
    expect(okRes.pushSent).toBe(true);
    expect(okRes.shownLocally).toBe(false);
    expect(showLocalNotification).not.toHaveBeenCalled();

    postSpy.mockResolvedValueOnce({
      success: true,
      fcmConfigured: false,
      data: { pushSent: false },
    } as any);

    const fallbackRes = await pushNotificationService.sendTestPush();
    expect(fallbackRes.fcmConfigured).toBe(false);
    expect(fallbackRes.pushSent).toBe(false);
    expect(fallbackRes.shownLocally).toBe(true);
    expect(showLocalNotification).toHaveBeenCalledTimes(1);
  });
});

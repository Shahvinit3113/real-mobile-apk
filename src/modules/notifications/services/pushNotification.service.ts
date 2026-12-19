import {
  NativeEventEmitter,
  NativeModules,
  Permission,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import { ISiteVisitItem } from '../../visits/interfaces/visit.interface';
import { IFollowUpItem } from '../../followups/interfaces/followup.interface';
import {
  ILocalReminderInput,
  IPushNotificationPayload,
  IServerNotificationItem,
} from '../interfaces/notification.interface';

interface NativePushNotificationModule {
  getDeviceName?(): Promise<string>;
  areNotificationsEnabled(): Promise<boolean>;
  isBatteryOptimizationIgnored?(): Promise<boolean>;
  hasPromptedBatteryOptimization?(): Promise<boolean>;
  markPromptedBatteryOptimization?(): Promise<boolean>;
  openBatteryOptimizationSettings?(): Promise<boolean>;
  getFcmToken(): Promise<string>;
  deleteFcmToken(): Promise<boolean>;
  subscribeToTopic(topic: string): Promise<boolean>;
  unsubscribeFromTopic(topic: string): Promise<boolean>;
  getInitialNotification(): Promise<IPushNotificationPayload | null>;
  showLocalNotification(options: {
    id?: string;
    title: string;
    body: string;
    channelId?: string;
    targetTab?: string;
    entityUid?: string;
    category?: string;
  }): Promise<boolean>;
  scheduleReminder(options: ILocalReminderInput): Promise<boolean>;
  cancelReminder(id: string): Promise<boolean>;
}

function getNativePushModule(): NativePushNotificationModule | undefined {
  return NativeModules.PushNotificationModule as NativePushNotificationModule | undefined;
}

const POST_NOTIFICATIONS_PERMISSION = 'android.permission.POST_NOTIFICATIONS' as Permission;

/**
 * Parses a date string (`YYYY-MM-DD` or ISO) and optional time (`02:30 PM` or `14:30`)
 * and subtracts `minutesBefore` to produce a reminder epoch timestamp.
 */
export function computeReminderTriggerMillis(
  dateStr?: string | null,
  timeStr?: string | null,
  minutesBefore = 15
): number | null {
  if (!dateStr) return null;
  const datePart = String(dateStr).trim().slice(0, 10);
  const matchDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!matchDate) return null;

  const year = Number(matchDate[1]);
  const month = Number(matchDate[2]) - 1;
  const day = Number(matchDate[3]);

  let hours = 9;
  let minutes = 0;

  if (timeStr && timeStr.trim()) {
    const cleanTime = timeStr.trim().toUpperCase();
    const amPmMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(cleanTime);
    const h24Match = /^(\d{1,2}):(\d{2})$/.exec(cleanTime);

    if (amPmMatch) {
      let h = Number(amPmMatch[1]);
      const m = Number(amPmMatch[2]);
      const meridiem = amPmMatch[3];
      if (meridiem === 'PM' && h < 12) h += 12;
      if (meridiem === 'AM' && h === 12) h = 0;
      hours = h;
      minutes = m;
    } else if (h24Match) {
      hours = Number(h24Match[1]);
      minutes = Number(h24Match[2]);
    }
  }

  const eventDate = new Date(year, month, day, hours, minutes, 0, 0);
  if (isNaN(eventDate.getTime())) return null;
  return eventDate.getTime() - minutesBefore * 60 * 1000;
}

class PushNotificationService {
  private cachedFcmToken: string | null = null;
  private tokenRegisteredOnBackend = false;
  private scheduledReminderKeys = new Set<string>();
  private emitter: NativeEventEmitter | null = null;

  private getEmitter(): NativeEventEmitter | null {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return null;
    if (!this.emitter) {
      this.emitter = new NativeEventEmitter(mod as any);
    }
    return this.emitter;
  }

  isSupported(): boolean {
    return Platform.OS === 'android' && Boolean(getNativePushModule());
  }

  getCachedToken(): string | null {
    return this.cachedFcmToken;
  }

  async areNotificationsEnabled(): Promise<boolean> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return false;
    try {
      return await mod.areNotificationsEnabled();
    } catch {
      return false;
    }
  }

  async isBatteryOptimizationIgnored(): Promise<boolean> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod || !mod.isBatteryOptimizationIgnored) return true;
    try {
      return await mod.isBatteryOptimizationIgnored();
    } catch {
      return true;
    }
  }

  async openBatteryOptimizationSettings(): Promise<boolean> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod || !mod.openBatteryOptimizationSettings) return false;
    try {
      return await mod.openBatteryOptimizationSettings();
    } catch {
      return false;
    }
  }

  async hasPromptedBatteryOptimization(): Promise<boolean> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod || !mod.hasPromptedBatteryOptimization) return true;
    try {
      return await mod.hasPromptedBatteryOptimization();
    } catch {
      return true;
    }
  }

  async markPromptedBatteryOptimization(): Promise<void> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod || !mod.markPromptedBatteryOptimization) return;
    await mod.markPromptedBatteryOptimization().catch(() => {});
  }

  async requestPermission(): Promise<'granted' | 'denied' | 'never_ask_again' | 'unsupported'> {
    if (Platform.OS !== 'android') return 'unsupported';

    if (Number(Platform.Version) >= 33) {
      const already = await PermissionsAndroid.check(POST_NOTIFICATIONS_PERMISSION);
      if (already) return 'granted';

      const result = await PermissionsAndroid.request(POST_NOTIFICATIONS_PERMISSION);
      if (result === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'never_ask_again';
      return 'denied';
    }

    return 'granted';
  }

  async getFcmToken(): Promise<string | null> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return null;
    try {
      const token = await mod.getFcmToken();
      if (token) this.cachedFcmToken = token;
      return token || null;
    } catch (err) {
      console.warn('Failed to fetch FCM token:', err);
      return null;
    }
  }

  async initializeForUser(tenantUid?: string | null): Promise<string | null> {
    if (!this.isSupported()) return null;

    await this.requestPermission().catch(() => 'denied');
    const token = await this.getFcmToken();

    if (tenantUid) {
      const cleanTopic = `tenant_${tenantUid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      getNativePushModule()?.subscribeToTopic(cleanTopic).catch(() => {});
    }

    if (token) {
      await this.registerTokenWithBackend(token);
    }
    return token;
  }

  async getDeviceName(): Promise<string> {
    const mod = getNativePushModule();
    if (Platform.OS === 'android' && mod?.getDeviceName) {
      try {
        const name = await mod.getDeviceName();
        if (name && name.trim()) return name.trim();
      } catch {
        // Fallback below
      }
    }
    return `${Platform.OS.toUpperCase()} Device`;
  }

  async registerTokenWithBackend(fcmToken: string): Promise<boolean> {
    if (!fcmToken) return false;
    try {
      const deviceName = await this.getDeviceName();
      const res = await apiClient.post<any>(ENDPOINTS.NOTIFICATIONS.DEVICE_TOKEN, {
        fcmToken,
        platform: Platform.OS,
        deviceName,
        appPackage: 'com.estate.mobile',
      });
      const ok = Boolean(res?.success ?? (res?.data as any)?.success ?? true);
      this.tokenRegisteredOnBackend = ok;
      return ok;
    } catch {
      // Backend might be waking up or /notifications/device-token might not be ready yet
      return false;
    }
  }

  async syncTokenWithBackend(): Promise<boolean> {
    if (!this.isSupported()) return false;
    const token = this.cachedFcmToken || (await this.getFcmToken());
    if (!token) return false;
    if (this.tokenRegisteredOnBackend) return true;
    return this.registerTokenWithBackend(token);
  }

  async unregisterOnLogout(): Promise<void> {
    const token = this.cachedFcmToken || (await this.getFcmToken());
    if (token) {
      await apiClient
        .delete(ENDPOINTS.NOTIFICATIONS.DEVICE_TOKEN, {
          params: { fcmToken: token },
        })
        .catch(() => {});
    }
    this.tokenRegisteredOnBackend = false;
    this.scheduledReminderKeys.clear();
  }

  async getInitialNotification(): Promise<IPushNotificationPayload | null> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return null;
    try {
      return await mod.getInitialNotification();
    } catch {
      return null;
    }
  }

  subscribe(handlers: {
    onReceived?: (payload: IPushNotificationPayload) => void;
    onOpened?: (payload: IPushNotificationPayload) => void;
    onTokenRefresh?: (token: string) => void;
  }): () => void {
    const emitter = this.getEmitter();
    if (!emitter) return () => {};

    const subs = [
      emitter.addListener('onPushNotificationReceived', (payload: IPushNotificationPayload) => {
        handlers.onReceived?.(payload);
      }),
      emitter.addListener('onPushNotificationOpened', (payload: IPushNotificationPayload) => {
        handlers.onOpened?.(payload);
      }),
      emitter.addListener('onFcmTokenRefresh', (data: { token?: string }) => {
        if (data?.token) {
          this.cachedFcmToken = data.token;
          void this.registerTokenWithBackend(data.token);
          handlers.onTokenRefresh?.(data.token);
        }
      }),
    ];

    return () => {
      subs.forEach(s => s.remove());
    };
  }

  async showLocalNotification(options: {
    id?: string;
    title: string;
    body: string;
    channelId?: string;
    targetTab?: string;
    entityUid?: string;
    category?: string;
  }): Promise<boolean> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return false;
    try {
      return await mod.showLocalNotification(options);
    } catch {
      return false;
    }
  }

  async syncUpcomingReminders(params: {
    visits?: ISiteVisitItem[];
    followUps?: IFollowUpItem[];
  }): Promise<number> {
    const mod = getNativePushModule();
    if (Platform.OS !== 'android' || !mod) return 0;

    const now = Date.now();
    const maxHorizonMs = 7 * 24 * 60 * 60 * 1000;
    let scheduledCount = 0;

    for (const visit of params.visits || []) {
      const status = (visit.status || '').toLowerCase();
      if (status !== 'scheduled' && status !== 'confirmed') continue;

      const triggerAt = computeReminderTriggerMillis(
        visit.scheduledDate,
        visit.scheduledTime,
        15
      );
      if (!triggerAt || triggerAt <= now || triggerAt - now > maxHorizonMs) continue;

      const key = `visit_${visit.uid}_${triggerAt}`;
      if (this.scheduledReminderKeys.has(key)) continue;

      const ok = await mod
        .scheduleReminder({
          id: `visit_${visit.uid}`,
          title: `Upcoming Site Visit: ${visit.leadName || 'Client'}`,
          body: `${visit.propertyTitle || 'Property walkthrough'} at ${visit.scheduledTime || 'scheduled time'}`,
          triggerAtMillis: triggerAt,
          channelId: 'estateflow_visits',
          targetTab: 'VISITS',
          entityUid: visit.uid,
          category: 'visits',
        })
        .catch(() => false);

      if (ok) {
        this.scheduledReminderKeys.add(key);
        scheduledCount++;
      }
    }

    for (const task of params.followUps || []) {
      if ((task.status || '').toLowerCase() === 'completed') continue;

      const triggerAt = computeReminderTriggerMillis(task.dueDate, task.dueTime, 15);
      if (!triggerAt || triggerAt <= now || triggerAt - now > maxHorizonMs) continue;

      const key = `followup_${task.uid}_${triggerAt}`;
      if (this.scheduledReminderKeys.has(key)) continue;

      const ok = await mod
        .scheduleReminder({
          id: `followup_${task.uid}`,
          title: `Follow-up Due: ${task.leadName || 'Client'}`,
          body: `${task.title || 'Scheduled follow-up'}${task.dueTime ? ` at ${task.dueTime}` : ''}`,
          triggerAtMillis: triggerAt,
          channelId: 'estateflow_followups',
          targetTab: 'FOLLOW_UPS',
          entityUid: task.uid,
          category: 'followups',
        })
        .catch(() => false);

      if (ok) {
        this.scheduledReminderKeys.add(key);
        scheduledCount++;
      }
    }

    return scheduledCount;
  }

  // ── Backend Persistent Notifications API ──
  async fetchServerNotifications(): Promise<IServerNotificationItem[]> {
    try {
      const res = await apiClient.get<any>(ENDPOINTS.NOTIFICATIONS.BASE, {
        params: { limit: 50 },
      });
      const list = res.data?.data || res.data || [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  async markServerNotificationRead(uid: string): Promise<void> {
    await apiClient.put(`${ENDPOINTS.NOTIFICATIONS.BASE}/${uid}/read`).catch(() => {});
  }

  async markAllServerNotificationsRead(): Promise<void> {
    await apiClient.put(ENDPOINTS.NOTIFICATIONS.READ_ALL).catch(() => {});
  }

  async deleteServerNotification(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.NOTIFICATIONS.BASE}/${uid}`).catch(() => {});
  }

  async sendTestPush(title?: string, body?: string): Promise<{
    deliveredToBackend: boolean;
    fcmConfigured: boolean;
    pushSent: boolean;
    shownLocally: boolean;
    backendError?: string;
  }> {
    let deliveredToBackend = false;
    let fcmConfigured = false;
    let pushSent = false;
    let shownLocally = false;
    let backendError: string | undefined;

    try {
      const token = this.cachedFcmToken || (await this.getFcmToken());
      if (token && !this.tokenRegisteredOnBackend) {
        await this.registerTokenWithBackend(token);
      }

      const res = await apiClient.post<any>(ENDPOINTS.NOTIFICATIONS.TEST_PUSH, {
        title: title || 'EstateFlow Push Test',
        body: body || 'Real-time Firebase notifications are enabled on this device.',
        fcmToken: token || undefined,
      });

      const root = res as any;
      const payload = root?.data;
      deliveredToBackend = Boolean(root?.success ?? payload?.success);
      fcmConfigured = Boolean(root?.fcmConfigured ?? payload?.fcmConfigured);
      pushSent = Boolean(payload?.pushSent ?? root?.pushSent);
      if (root?.pushError) {
        backendError = String(root.pushError);
      }
    } catch (err: any) {
      deliveredToBackend = false;
      backendError = err?.message || 'Unable to reach notification server';
    }

    // Fall back to a local system notification only if real FCM push was not dispatched
    if (!fcmConfigured || !pushSent) {
      shownLocally = await this.showLocalNotification({
        id: `test_${Date.now()}`,
        title: title || 'EstateFlow Notification Test',
        body: body || 'System notifications and tap navigation are active on this device.',
        channelId: 'estateflow_general',
        targetTab: 'NOTIFICATIONS',
        category: 'system',
      });
    }

    return { deliveredToBackend, fcmConfigured, pushSent, shownLocally, backendError };
  }
}

export const pushNotificationService = new PushNotificationService();

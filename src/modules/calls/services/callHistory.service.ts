import { NativeModules, Permission, PermissionsAndroid, Platform } from 'react-native';
import {
  CallPermissionStatus,
  ICallHistoryItem,
  IInsertedSim,
  ISimCallHistoryResult,
} from '../interfaces/callHistory.interface';

interface NativeSimCallLogModule {
  getInsertedSims(): Promise<IInsertedSim[]>;
  getCallHistory(options?: {
    limit?: number;
    subscriptionId?: number | null;
  }): Promise<ISimCallHistoryResult>;
}

function getNativeSimCallLog(): NativeSimCallLogModule | undefined {
  return NativeModules.SimCallLogModule as NativeSimCallLogModule | undefined;
}

export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '');
}

export function phonesMatch(a?: string | null, b?: string | null): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  if (da.length >= 7 && db.length >= 7) {
    return da.endsWith(db) || db.endsWith(da);
  }
  return false;
}

export function formatCallDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  if (safe === 0) return '0s';
  if (safe < 60) return `${safe}s`;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const remSec = safe % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
}

export function formatCallTimestamp(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs || isNaN(timestampMs)) return '';
  const diffMs = nowMs - timestampMs;
  if (diffMs >= 0 && diffMs < 60 * 1000) {
    return 'Just now';
  }
  if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
    const mins = Math.floor(diffMs / (60 * 1000));
    return `${mins}m ago`;
  }

  const callDate = new Date(timestampMs);
  const nowDate = new Date(nowMs);

  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  const timePart = callDate.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (timestampMs >= startOfToday) {
    return `Today, ${timePart}`;
  }
  if (timestampMs >= startOfYesterday) {
    return `Yesterday, ${timePart}`;
  }

  const datePart = callDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(callDate.getFullYear() !== nowDate.getFullYear() ? { year: 'numeric' } : {}),
  });
  return `${datePart}, ${timePart}`;
}

export function pickDefaultSimSubscriptionId(
  sims: IInsertedSim[],
  userPhone?: string | null
): number | 'all' {
  if (!sims || sims.length === 0) return 'all';
  if (userPhone) {
    const matched = sims.find(sim => phonesMatch(sim.phoneNumber, userPhone));
    if (matched) return matched.subscriptionId;
  }
  if (sims.length === 1) {
    return sims[0].subscriptionId;
  }
  return 'all';
}

class CallHistoryService {
  isAndroidPlatform(): boolean {
    return Platform.OS === 'android';
  }

  hasNativeModule(): boolean {
    return Platform.OS === 'android' && Boolean(getNativeSimCallLog());
  }

  isSupportedPlatform(): boolean {
    return this.hasNativeModule();
  }

  async checkPermissions(): Promise<{
    hasCallLog: boolean;
    hasPhoneState: boolean;
  }> {
    if (Platform.OS !== 'android') {
      return { hasCallLog: false, hasPhoneState: false };
    }
    const [hasCallLog, hasPhoneState] = await Promise.all([
      PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG),
      PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE),
    ]);
    return { hasCallLog, hasPhoneState };
  }

  async requestPermissions(): Promise<CallPermissionStatus> {
    if (Platform.OS !== 'android') {
      return 'unsupported';
    }
    if (!getNativeSimCallLog()) {
      return 'native_missing';
    }

    const permissionsToRequest: Permission[] = [
      PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
      PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
    ];

    if (Number(Platform.Version) >= 26 && PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS) {
      permissionsToRequest.push(PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS);
    }

    const statuses = await PermissionsAndroid.requestMultiple(permissionsToRequest);
    const callLogStatus = statuses[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG];

    if (callLogStatus === PermissionsAndroid.RESULTS.GRANTED) {
      return 'granted';
    }
    if (callLogStatus === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      return 'never_ask_again';
    }
    return 'denied';
  }

  async getSimCallHistory(options?: {
    limit?: number;
    userPhone?: string | null;
  }): Promise<ISimCallHistoryResult> {
    const nativeModule = getNativeSimCallLog();
    if (Platform.OS !== 'android' || !nativeModule) {
      return {
        sims: [],
        calls: [],
        permissions: {
          readCallLog: false,
          readPhoneState: false,
          readPhoneNumbers: false,
        },
      };
    }

    const raw = await nativeModule.getCallHistory({
      limit: options?.limit ?? 250,
    });

    const sims: IInsertedSim[] = (raw?.sims || []).map(sim => ({
      ...sim,
      matchesUserPhone: phonesMatch(sim.phoneNumber, options?.userPhone),
    }));

    const calls: ICallHistoryItem[] = (raw?.calls || []).map(call => ({
      ...call,
      date: Number(call.date || 0),
      duration: Number(call.duration || 0),
    }));

    return {
      sims,
      calls,
      permissions: raw?.permissions || {
        readCallLog: true,
        readPhoneState: false,
        readPhoneNumbers: false,
      },
    };
  }
}

export const callHistoryService = new CallHistoryService();

import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import {
  callHistoryService,
  formatCallDuration,
  formatCallTimestamp,
  normalizePhoneDigits,
  phonesMatch,
  pickDefaultSimSubscriptionId,
} from '../src/modules/calls/services/callHistory.service';
import { IInsertedSim } from '../src/modules/calls/interfaces/callHistory.interface';
import { getPartitionedOrganizationMenus } from '../src/modules/organization/constants/organizationMenu.constants';

describe('callHistory.service utilities', () => {
  test('normalizePhoneDigits strips non-digit characters', () => {
    expect(normalizePhoneDigits('+91 98765-43210')).toBe('919876543210');
    expect(normalizePhoneDigits(null)).toBe('');
  });

  test('phonesMatch matches local and international formats accurately', () => {
    expect(phonesMatch('+91 98765 43210', '09876543210')).toBe(true);
    expect(phonesMatch('9876543210', '+919876543210')).toBe(true);
    expect(phonesMatch('9876543210', '9876543211')).toBe(false);
    expect(phonesMatch('', '9876543210')).toBe(false);
  });

  test('formatCallDuration formats seconds, minutes, and hours', () => {
    expect(formatCallDuration(0)).toBe('0s');
    expect(formatCallDuration(42)).toBe('42s');
    expect(formatCallDuration(120)).toBe('2m');
    expect(formatCallDuration(135)).toBe('2m 15s');
    expect(formatCallDuration(3720)).toBe('1h 2m');
  });

  test('formatCallTimestamp produces friendly relative labels', () => {
    const base = new Date(2026, 11, 18, 12, 0, 0).getTime();
    expect(formatCallTimestamp(base - 20 * 1000, base)).toBe('Just now');
    expect(formatCallTimestamp(base - 15 * 60 * 1000, base)).toBe('15m ago');
    expect(formatCallTimestamp(base - 2 * 60 * 60 * 1000, base)).toMatch(/^Today,/);
    expect(formatCallTimestamp(base - 24 * 60 * 60 * 1000, base)).toMatch(/^Yesterday,/);
  });

  test('pickDefaultSimSubscriptionId prioritizes SIM matching user phone', () => {
    const sims: IInsertedSim[] = [
      {
        subscriptionId: 1,
        slotIndex: 0,
        slotNumber: 1,
        carrierName: 'Airtel',
        displayName: 'Airtel',
        phoneNumber: '+91 91111 22222',
        countryIso: 'in',
        accountIds: ['1'],
        isDefaultVoice: true,
      },
      {
        subscriptionId: 2,
        slotIndex: 1,
        slotNumber: 2,
        carrierName: 'Jio 4G',
        displayName: 'Jio 4G',
        phoneNumber: '+91 98765 43210',
        countryIso: 'in',
        accountIds: ['2'],
        isDefaultVoice: false,
      },
    ];

    expect(pickDefaultSimSubscriptionId(sims, '9876543210')).toBe(2);
    expect(pickDefaultSimSubscriptionId(sims, null)).toBe('all');
    expect(pickDefaultSimSubscriptionId([sims[0]], null)).toBe(1);
    expect(pickDefaultSimSubscriptionId([], '9876543210')).toBe('all');
  });
});

describe('callHistoryService Android native integration', () => {
  const originalOS = Platform.OS;
  const originalVersion = Platform.Version;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: originalVersion, configurable: true });
    delete NativeModules.SimCallLogModule;
    jest.restoreAllMocks();
  });

  test('requestPermissions returns native_missing when SimCallLogModule is not compiled into APK', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    delete NativeModules.SimCallLogModule;
    const status = await callHistoryService.requestPermissions();
    expect(status).toBe('native_missing');
  });

  test('requestPermissions requests call log, phone state, and phone numbers on Android 8+', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(Platform, 'Version', { value: 34, configurable: true });
    NativeModules.SimCallLogModule = {
      getInsertedSims: jest.fn(),
      getCallHistory: jest.fn(),
    };

    const reqSpy = jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue({
      [PermissionsAndroid.PERMISSIONS.READ_CALL_LOG]: PermissionsAndroid.RESULTS.GRANTED,
      [PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE]: PermissionsAndroid.RESULTS.GRANTED,
      [PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS]: PermissionsAndroid.RESULTS.GRANTED,
    } as any);

    const status = await callHistoryService.requestPermissions();
    expect(status).toBe('granted');
    expect(reqSpy).toHaveBeenCalledWith([
      PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
      PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS,
    ]);
  });

  test('requestPermissions returns unsupported on iOS', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    const status = await callHistoryService.requestPermissions();
    expect(status).toBe('unsupported');
  });

  test('getSimCallHistory tags SIM matching user phone', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    NativeModules.SimCallLogModule = {
      getInsertedSims: jest.fn(),
      getCallHistory: jest.fn().mockResolvedValue({
        sims: [
          {
            subscriptionId: 4,
            slotIndex: 0,
            slotNumber: 1,
            carrierName: 'Jio 4G',
            displayName: 'Jio 4G',
            phoneNumber: '+919876543210',
            countryIso: 'in',
            accountIds: ['4'],
            isDefaultVoice: true,
          },
        ],
        calls: [
          {
            id: '101',
            number: '+919988776655',
            formattedNumber: '+919988776655',
            cachedName: 'Ramesh Buyer',
            type: 'incoming',
            date: 1766000000000,
            duration: 95,
            phoneAccountId: '4',
            phoneAccountComponentName: 'com.android.phone',
            cachedNumberLabel: null,
            numberPresentation: 1,
            isSimCall: true,
            simSlot: 1,
            subscriptionId: 4,
            simDisplayName: 'Jio 4G',
            simPhoneNumber: '+919876543210',
          },
        ],
        permissions: {
          readCallLog: true,
          readPhoneState: true,
          readPhoneNumbers: true,
        },
      }),
    };

    const result = await callHistoryService.getSimCallHistory({
      limit: 100,
      userPhone: '9876543210',
    });

    expect(result.sims[0].matchesUserPhone).toBe(true);
    expect(result.calls[0].simSlot).toBe(1);
    expect(result.calls[0].type).toBe('incoming');
  });
});

describe('organizationMenu CALL_HISTORY integration', () => {
  test('includes CALL_HISTORY in moreMenus when permissions are empty or omit it', () => {
    const emptyRes = getPartitionedOrganizationMenus([]);
    expect(emptyRes.moreMenus.some(m => m.code === 'CALL_HISTORY')).toBe(true);

    const permRes = getPartitionedOrganizationMenus([
      {
        menu_uid: 'm1',
        name: 'Home',
        code: 'HOME',
        route: '/home',
        is_more: 0,
        is_organization: 1,
        can_view: 1,
        can_create: 1,
        can_edit: 1,
        can_delete: 1,
      },
    ]);
    expect(permRes.moreMenus.some(m => m.code === 'CALL_HISTORY')).toBe(true);
  });

  test('respects explicit can_view = 0 denial for CALL_HISTORY', () => {
    const deniedRes = getPartitionedOrganizationMenus([
      {
        menu_uid: 'm1',
        name: 'Home',
        code: 'HOME',
        route: '/home',
        is_more: 0,
        is_organization: 1,
        can_view: 1,
        can_create: 1,
        can_edit: 1,
        can_delete: 1,
      },
      {
        menu_uid: 'm2',
        name: 'SIM Call History',
        code: 'CALL_HISTORY',
        route: '/call-history',
        is_more: 1,
        is_organization: 1,
        can_view: 0,
        can_create: 0,
        can_edit: 0,
        can_delete: 0,
      },
    ]);
    expect(deniedRes.moreMenus.some(m => m.code === 'CALL_HISTORY')).toBe(false);
  });
});

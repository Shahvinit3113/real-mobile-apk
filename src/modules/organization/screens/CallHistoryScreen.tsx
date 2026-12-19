import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../../components/common/Icon';
import { KeyboardAwareScrollView, LoadingState } from '../../../components/common';
import { Swal } from '../../../components/common/SwalModal';
import { spacing } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';
import { ContactType, IContactItem } from '../../contacts/interfaces/contact.interface';
import { contactService } from '../../contacts/services/contact.service';
import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { leadService } from '../../leads/services/lead.service';
import {
  CallLogType,
  CallPermissionStatus,
  ICallHistoryItem,
  IInsertedSim,
} from '../../calls/interfaces/callHistory.interface';
import {
  callHistoryService,
  formatCallDuration,
  formatCallTimestamp,
  normalizePhoneDigits,
  pickDefaultSimSubscriptionId,
} from '../../calls/services/callHistory.service';

interface CallHistoryScreenProps {
  user?: IUserSafe | null;
  onBack?: () => void;
  onNavigateTab?: (tabCode: string) => void;
}

type CallTypeFilter = 'all' | 'incoming' | 'outgoing' | 'missed' | 'rejected' | 'crm';
type SaveTargetMode = 'lead' | 'contact';

interface CallTypeMeta {
  label: string;
  badgeText: string;
  icon: IconName;
  color: string;
  bg: string;
  badgeBg: string;
}

const CALL_TYPE_META: Record<CallLogType, CallTypeMeta> = {
  incoming: {
    label: 'Incoming',
    badgeText: 'INCOMING',
    icon: 'phone-incoming',
    color: '#16A34A',
    bg: '#DCFCE7',
    badgeBg: '#DCFCE7',
  },
  outgoing: {
    label: 'Outgoing',
    badgeText: 'OUTGOING',
    icon: 'phone-outgoing',
    color: '#2563EB',
    bg: '#EFF6FF',
    badgeBg: '#DBEAFE',
  },
  missed: {
    label: 'Missed',
    badgeText: 'MISSED',
    icon: 'phone-missed',
    color: '#DC2626',
    bg: '#FEE2E2',
    badgeBg: '#FEE2E2',
  },
  rejected: {
    label: 'Rejected',
    badgeText: 'REJECTED',
    icon: 'phone-off',
    color: '#D97706',
    bg: '#FEF3C7',
    badgeBg: '#FEF3C7',
  },
  blocked: {
    label: 'Blocked',
    badgeText: 'BLOCKED',
    icon: 'ban',
    color: '#64748B',
    bg: '#F1F5F9',
    badgeBg: '#F1F5F9',
  },
  voicemail: {
    label: 'Voicemail',
    badgeText: 'VOICEMAIL',
    icon: 'voicemail',
    color: '#7C3AED',
    bg: '#F3E8FF',
    badgeBg: '#F3E8FF',
  },
  answered_externally: {
    label: 'Other Device',
    badgeText: 'EXTERNAL',
    icon: 'phone-call',
    color: '#0D9488',
    bg: '#F0FDFA',
    badgeBg: '#CCFBF1',
  },
  unknown: {
    label: 'Call',
    badgeText: 'CALL',
    icon: 'phone',
    color: '#64748B',
    bg: '#F1F5F9',
    badgeBg: '#F1F5F9',
  },
};

function phoneLookupKey(phone?: string | null): string {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function toWhatsAppDigits(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function formatDialerRowTime(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs || isNaN(timestampMs)) return '';
  const callDate = new Date(timestampMs);
  const nowDate = new Date(nowMs);
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  if (timestampMs >= startOfToday) {
    return callDate.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }
  if (timestampMs >= startOfYesterday) {
    return 'Yesterday';
  }
  return callDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(callDate.getFullYear() !== nowDate.getFullYear() ? { year: '2-digit' } : {}),
  });
}

function getCallerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const PAGE_SIZE = 25;
const INITIAL_FETCH_LIMIT = 200;
const CRM_CACHE_TTL_MS = 60_000;
const ROW_HEIGHT = 68;
const ROW_SEPARATOR_HEIGHT = 1;
const ROW_TOTAL_HEIGHT = ROW_HEIGHT + ROW_SEPARATOR_HEIGHT;

let cachedCrmState: {
  leadsByPhone: Record<string, ILeadItem>;
  contactsByPhone: Record<string, IContactItem>;
  fetchedAt: number;
} | null = null;

let cachedDeviceCalls: {
  sims: IInsertedSim[];
  calls: ICallHistoryItem[];
} | null = null;

interface CallDisplayRow {
  call: ICallHistoryItem;
  meta: CallTypeMeta;
  displayName: string;
  initials: string;
  hasCustomName: boolean;
  hasDialableNumber: boolean;
  isMissed: boolean;
  subLine: string;
  timeLabel: string;
  matchTag: 'lead' | 'contact' | null;
}

const CallRowSeparator = () => <View style={styles.rowDivider} />;

interface CallRowItemProps {
  row: CallDisplayRow;
  onSelect: (call: ICallHistoryItem) => void;
  onCall: (phone?: string | null) => void;
}

const CallRowItem = React.memo<CallRowItemProps>(({ row, onSelect, onCall }) => {
  const {
    call,
    meta,
    displayName,
    initials,
    hasCustomName,
    hasDialableNumber,
    isMissed,
    subLine,
    timeLabel,
    matchTag,
  } = row;

  return (
    <TouchableOpacity
      style={styles.callRow}
      activeOpacity={0.65}
      onPress={() => onSelect(call)}
    >
      <View
        style={[
          styles.avatarCircle,
          isMissed
            ? styles.avatarMissed
            : hasCustomName
              ? styles.avatarSaved
              : styles.avatarDefault,
        ]}
      >
        {initials ? (
          <Text style={[styles.avatarInitials, isMissed && styles.avatarInitialsMissed]}>
            {initials}
          </Text>
        ) : (
          <Icon name="user" size={19} color={isMissed ? '#DC2626' : '#64748B'} />
        )}
      </View>

      <View style={styles.rowMiddle}>
        <View style={styles.rowTopLine}>
          <Text
            style={[styles.callerTitle, isMissed && styles.callerTitleMissed]}
            numberOfLines={1}
          >
            {displayName}
          </Text>
          {matchTag === 'lead' ? (
            <View style={styles.tinyCrmTag}>
              <Text style={styles.tinyCrmTagText}>Lead</Text>
            </View>
          ) : matchTag === 'contact' ? (
            <View style={styles.tinyContactTag}>
              <Text style={styles.tinyContactTagText}>Contact</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.rowSubLine}>
          <Icon name={meta.icon} size={13} color={meta.color} />
          <Text style={styles.rowSubText} numberOfLines={1}>
            {subLine}
          </Text>
        </View>
      </View>

      <View style={styles.rowRight}>
        <Text style={styles.rowTimeText}>{timeLabel}</Text>
        <TouchableOpacity
          style={styles.rowCallBtn}
          activeOpacity={0.65}
          disabled={!hasDialableNumber}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => onCall(call.number)}
        >
          <Icon name="phone" size={18} color={hasDialableNumber ? '#0D9488' : '#CBD5E1'} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

export const CallHistoryScreen: React.FC<CallHistoryScreenProps> = ({
  user,
  onBack,
  onNavigateTab,
}) => {
  const insets = useSafeAreaInsets();
  const [sims, setSims] = useState<IInsertedSim[]>(() => cachedDeviceCalls?.sims || []);
  const [rawCalls, setRawCalls] = useState<ICallHistoryItem[]>(() => cachedDeviceCalls?.calls || []);
  const [leadsByPhone, setLeadsByPhone] = useState<Record<string, ILeadItem>>(
    () => cachedCrmState?.leadsByPhone || {}
  );
  const [contactsByPhone, setContactsByPhone] = useState<Record<string, IContactItem>>(
    () => cachedCrmState?.contactsByPhone || {}
  );

  const [selectedSimId, setSelectedSimId] = useState<number | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<CallTypeFilter>('all');
  const [search, setSearch] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  const [permissionStatus, setPermissionStatus] = useState<CallPermissionStatus>(
    Platform.OS === 'android'
      ? cachedDeviceCalls
        ? 'granted'
        : 'denied'
      : 'unsupported'
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !cachedDeviceCalls);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Detail & Save Lead/Contact Modals
  const [detailCall, setDetailCall] = useState<ICallHistoryItem | null>(null);
  const [saveModalCall, setSaveModalCall] = useState<ICallHistoryItem | null>(null);
  const [saveMode, setSaveMode] = useState<SaveTargetMode>('lead');
  const [saveName, setSaveName] = useState<string>('');
  const [savePhone, setSavePhone] = useState<string>('');
  const [savePriority, setSavePriority] = useState<'hot' | 'warm' | 'cold'>('warm');
  const [savePurpose, setSavePurpose] = useState<'buy' | 'rent' | 'lease'>('buy');
  const [saveContactType, setSaveContactType] = useState<ContactType>('buyer');
  const [saveNotes, setSaveNotes] = useState<string>('');
  const [isSavingRecord, setIsSavingRecord] = useState<boolean>(false);
  const [hasAttemptedSave, setHasAttemptedSave] = useState<boolean>(false);

  const [loggingCallId, setLoggingCallId] = useState<string | null>(null);

  const hasInitializedSimRef = useRef<boolean>(false);
  const awaitingSettingsReturnRef = useRef<boolean>(false);
  const awaitingDialerReturnRef = useRef<boolean>(false);

  const fetchCrmMatches = useCallback(async (forceRefresh = false) => {
    if (
      !forceRefresh &&
      cachedCrmState &&
      Date.now() - cachedCrmState.fetchedAt < CRM_CACHE_TTL_MS
    ) {
      return;
    }

    const [leadsRes, contactsRes] = await Promise.allSettled([
      leadService.listLeads({ page: 1, limit: 250, stage: 'all' }),
      contactService.listContacts({ type: 'all' }),
    ]);

    let nextLeads = cachedCrmState?.leadsByPhone || {};
    let nextContacts = cachedCrmState?.contactsByPhone || {};

    if (leadsRes.status === 'fulfilled') {
      const map: Record<string, ILeadItem> = {};
      for (const lead of leadsRes.value?.data || []) {
        const key = phoneLookupKey(lead.phone);
        if (key && !map[key]) {
          map[key] = lead;
        }
      }
      nextLeads = map;
      setLeadsByPhone(map);
    }

    if (contactsRes.status === 'fulfilled') {
      const map: Record<string, IContactItem> = {};
      for (const contact of contactsRes.value?.data || []) {
        const key = phoneLookupKey(contact.phone);
        if (key && !map[key]) {
          map[key] = contact;
        }
      }
      nextContacts = map;
      setContactsByPhone(map);
    }

    cachedCrmState = {
      leadsByPhone: nextLeads,
      contactsByPhone: nextContacts,
      fetchedAt: Date.now(),
    };
  }, []);

  const loadCallData = useCallback(
    async (showRefreshIndicator = false) => {
      if (!callHistoryService.isAndroidPlatform()) {
        setPermissionStatus('unsupported');
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      if (!callHistoryService.hasNativeModule()) {
        setPermissionStatus('native_missing');
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      try {
        setLoadError(null);
        if (showRefreshIndicator) setIsRefreshing(true);
        else if (!cachedDeviceCalls) setIsLoading(true);

        // Fetch local device calls immediately without waiting on remote CRM network APIs
        const callRes = await callHistoryService.getSimCallHistory({
          limit: INITIAL_FETCH_LIMIT,
          userPhone: user?.phone,
        });

        const detectedSims = callRes.sims || [];
        const fetchedCalls = callRes.calls || [];
        cachedDeviceCalls = { sims: detectedSims, calls: fetchedCalls };
        setSims(detectedSims);
        setRawCalls(fetchedCalls);
        setPermissionStatus('granted');

        if (!hasInitializedSimRef.current) {
          hasInitializedSimRef.current = true;
          const defaultSim = pickDefaultSimSubscriptionId(detectedSims, user?.phone);
          // Avoid defaulting to an empty filter on single-SIM OEMs with opaque PHONE_ACCOUNT_ID
          if (
            defaultSim !== 'all' &&
            fetchedCalls.length > 0 &&
            !fetchedCalls.some(c => c.subscriptionId === defaultSim)
          ) {
            setSelectedSimId('all');
          } else {
            setSelectedSimId(defaultSim);
          }
        }

        // Enrich with CRM leads/contacts asynchronously in the background
        fetchCrmMatches(showRefreshIndicator).catch(() => {});
      } catch (err: any) {
        console.error('Failed to load SIM call history:', err);
        setLoadError(err?.message || 'Unable to read device call history.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchCrmMatches, user?.phone]
  );

  const ensurePermissionsAndLoad = useCallback(
    async (promptUser: boolean) => {
      if (!callHistoryService.isAndroidPlatform()) {
        setPermissionStatus('unsupported');
        setIsLoading(false);
        return;
      }
      if (!callHistoryService.hasNativeModule()) {
        setPermissionStatus('native_missing');
        setIsLoading(false);
        return;
      }

      const current = await callHistoryService.checkPermissions();
      if (current.hasCallLog) {
        setPermissionStatus('granted');
        await loadCallData(false);
        return;
      }

      if (!promptUser) {
        setPermissionStatus('denied');
        setIsLoading(false);
        return;
      }

      const requested = await callHistoryService.requestPermissions();
      setPermissionStatus(requested);
      if (requested === 'granted') {
        await loadCallData(false);
      } else {
        setIsLoading(false);
      }
    },
    [loadCallData]
  );

  useEffect(() => {
    ensurePermissionsAndLoad(true);
  }, [ensurePermissionsAndLoad]);

  // Auto-refresh only when returning from Settings or Phone Dialer
  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return;
      if (awaitingSettingsReturnRef.current) {
        awaitingSettingsReturnRef.current = false;
        ensurePermissionsAndLoad(false);
      } else if (awaitingDialerReturnRef.current && permissionStatus === 'granted') {
        awaitingDialerReturnRef.current = false;
        loadCallData(true);
      }
    });
    return () => sub.remove();
  }, [ensurePermissionsAndLoad, loadCallData, permissionStatus]);

  // Hardware back press handling
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saveModalCall) {
        setSaveModalCall(null);
        return true;
      }
      if (detailCall) {
        setDetailCall(null);
        return true;
      }
      if (onBack) {
        onBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [saveModalCall, detailCall, onBack]);

  // Pre-compute enriched & formatted rows once when calls or CRM cache change
  const enrichedRows = useMemo<CallDisplayRow[]>(() => {
    const nowMs = Date.now();
    return rawCalls.map(rawCall => {
      const key = phoneLookupKey(rawCall.number);
      const matchedLead = key ? leadsByPhone[key] || null : null;
      const matchedContact = key ? contactsByPhone[key] || null : null;
      const call: ICallHistoryItem = {
        ...rawCall,
        matchedLead,
        matchedContact,
      };
      const meta = CALL_TYPE_META[call.type] || CALL_TYPE_META.unknown;
      const displayName =
        matchedLead?.name ||
        matchedContact?.name ||
        call.cachedName ||
        call.formattedNumber;
      const hasCustomName = Boolean(
        matchedLead?.name || matchedContact?.name || call.cachedName
      );
      const hasDialableNumber = Boolean(call.number && call.number.length > 0);
      const isMissed = call.type === 'missed';
      const initials = hasCustomName ? getCallerInitials(displayName) : '';
      const subParts: string[] = [
        hasCustomName ? call.formattedNumber : meta.label,
        ...(call.simSlot ? [`SIM ${call.simSlot}`] : []),
        ...(call.duration > 0 ? [formatCallDuration(call.duration)] : []),
      ];

      return {
        call,
        meta,
        displayName,
        initials,
        hasCustomName,
        hasDialableNumber,
        isMissed,
        subLine: subParts.join(' • '),
        timeLabel: formatDialerRowTime(call.date, nowMs),
        matchTag: matchedLead ? 'lead' : matchedContact ? 'contact' : null,
      };
    });
  }, [rawCalls, leadsByPhone, contactsByPhone]);

  // Calls filtered by selected inserted SIM
  const simScopedRows = useMemo(() => {
    if (selectedSimId === 'all') return enrichedRows;
    return enrichedRows.filter(r => r.call.subscriptionId === selectedSimId);
  }, [enrichedRows, selectedSimId]);

  const hasCrmMatches = useMemo(
    () => simScopedRows.some(r => r.matchTag !== null),
    [simScopedRows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = normalizePhoneDigits(search);

    return simScopedRows.filter(row => {
      const { call } = row;
      if (typeFilter === 'incoming' && call.type !== 'incoming') return false;
      if (typeFilter === 'outgoing' && call.type !== 'outgoing') return false;
      if (typeFilter === 'missed' && call.type !== 'missed') return false;
      if (typeFilter === 'rejected' && call.type !== 'rejected' && call.type !== 'blocked') {
        return false;
      }
      if (typeFilter === 'crm' && !row.matchTag) return false;

      if (!q) return true;
      const simLabel = (call.simDisplayName || '').toLowerCase();
      const numLower = (call.formattedNumber || '').toLowerCase();
      const numDigits = normalizePhoneDigits(call.number);

      return (
        row.displayName.toLowerCase().includes(q) ||
        numLower.includes(q) ||
        simLabel.includes(q) ||
        (qDigits.length >= 2 && numDigits.includes(qDigits))
      );
    });
  }, [simScopedRows, typeFilter, search]);

  // Reset pagination window when filters or search change
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [selectedSimId, typeFilter, search]);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleLimit),
    [filteredRows, visibleLimit]
  );

  const handleLoadMoreRows = useCallback(() => {
    setVisibleLimit(prev => (prev < filteredRows.length ? prev + PAGE_SIZE : prev));
  }, [filteredRows.length]);

  const selectedSimObj = useMemo(
    () => (selectedSimId === 'all' ? null : sims.find(s => s.subscriptionId === selectedSimId) || null),
    [sims, selectedSimId]
  );

  // ── Actions ──
  const handleSelectCall = useCallback((call: ICallHistoryItem) => {
    setDetailCall(call);
  }, []);

  const handleCallBack = useCallback((phone?: string | null) => {
    if (!phone) return;
    const clean = phone.replace(/[^0-9+*#]/g, '');
    if (!clean) return;
    awaitingDialerReturnRef.current = true;
    Linking.openURL(`tel:${clean}`).catch(() => {
      awaitingDialerReturnRef.current = false;
      Swal.alert('Dialer Unavailable', 'Unable to open phone dialer on this device.');
    });
  }, []);

  const handleWhatsApp = (phone?: string | null, name?: string | null) => {
    if (!phone) return;
    const waDigits = toWhatsAppDigits(phone);
    if (!waDigits) return;
    const msg = encodeURIComponent(
      `Hi ${name || 'there'}, following up on our recent call from ${user?.tenantName || 'EstateFlow Realty'}.`
    );
    Linking.openURL(`https://wa.me/${waDigits}?text=${msg}`).catch(() => {
      Swal.alert('WhatsApp Unavailable', 'Could not open WhatsApp for this number.');
    });
  };

  const handleOpenSaveModal = (call: ICallHistoryItem, defaultMode: SaveTargetMode = 'lead') => {
    const suggestedName =
      call.matchedLead?.name ||
      call.matchedContact?.name ||
      call.cachedName ||
      '';
    const typeLabel = CALL_TYPE_META[call.type]?.label || 'Phone';
    const simSuffix = call.simSlot ? ` via SIM ${call.simSlot}` : '';
    const autoNote = `${typeLabel} call${simSuffix} (${formatCallTimestamp(call.date)}, duration ${formatCallDuration(call.duration)})`;

    setDetailCall(null);
    setSaveModalCall(call);
    setSaveMode(defaultMode);
    setSaveName(suggestedName);
    setSavePhone(call.number || call.formattedNumber || '');
    setSavePriority('warm');
    setSavePurpose('buy');
    setSaveContactType('buyer');
    setSaveNotes(autoNote);
    setHasAttemptedSave(false);
  };

  const handleSubmitSaveRecord = async () => {
    setHasAttemptedSave(true);
    if (saveName.trim().length < 2 || normalizePhoneDigits(savePhone).length < 7) {
      return;
    }

    try {
      setIsSavingRecord(true);
      if (saveMode === 'lead') {
        const created = await leadService.createLead({
          name: saveName.trim(),
          phone: savePhone.trim(),
          stage: 'contacted',
          priority: savePriority,
          purpose: savePurpose,
          source: 'phone_call',
          notes: saveNotes.trim() || undefined,
        });
        const key = phoneLookupKey(created.phone || savePhone);
        if (key) {
          setLeadsByPhone(prev => {
            const next = { ...prev, [key]: created };
            if (cachedCrmState) cachedCrmState.leadsByPhone = next;
            return next;
          });
        }
        setSaveModalCall(null);
        Swal.success('Lead Saved', `${created.name} was added to your CRM Leads pipeline.`);
      } else {
        const created = await contactService.createContact({
          name: saveName.trim(),
          phone: savePhone.trim(),
          type: saveContactType,
          notes: saveNotes.trim() || null,
        });
        const key = phoneLookupKey(created.phone || savePhone);
        if (key) {
          setContactsByPhone(prev => {
            const next = { ...prev, [key]: created };
            if (cachedCrmState) cachedCrmState.contactsByPhone = next;
            return next;
          });
        }
        setSaveModalCall(null);
        Swal.success('Contact Saved', `${created.name} was added to your CRM Contacts.`);
      }
    } catch (err: any) {
      Swal.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Unable to save record.'
      );
    } finally {
      setIsSavingRecord(false);
    }
  };

  const handleLogCallToLead = async (call: ICallHistoryItem) => {
    const lead = call.matchedLead;
    if (!lead) return;
    try {
      setLoggingCallId(call.id);
      const typeLabel = CALL_TYPE_META[call.type]?.label || 'Phone';
      const simInfo = call.simSlot
        ? ` on SIM ${call.simSlot}${call.simDisplayName ? ` (${call.simDisplayName})` : ''}`
        : '';
      const updated = await leadService.logContact(lead.uid, {
        channel: 'call',
        note: `${typeLabel} call${simInfo} • Duration ${formatCallDuration(call.duration)}`,
        contactedAt: new Date(call.date || Date.now()).toISOString(),
      });
      const key = phoneLookupKey(updated.phone || call.number);
      if (key) {
        setLeadsByPhone(prev => ({ ...prev, [key]: updated }));
      }
      if (detailCall?.id === call.id) {
        setDetailCall(prev => (prev ? { ...prev, matchedLead: updated } : null));
      }
      Swal.success('Call Logged', `Recorded call activity under ${lead.name}.`);
    } catch (err: any) {
      Swal.alert(
        'Log Failed',
        err?.response?.data?.message || err?.message || 'Could not log call to lead.'
      );
    } finally {
      setLoggingCallId(null);
    }
  };

  const handleOpenSettings = () => {
    awaitingSettingsReturnRef.current = true;
    Linking.openSettings().catch(() => {
      awaitingSettingsReturnRef.current = false;
      Swal.alert('Settings Unavailable', 'Please enable Phone & Call Log permissions in Android Settings.');
    });
  };

  const headerSubtitle = useMemo(() => {
    if (permissionStatus === 'unsupported') return 'Android SIM & native call history';
    if (permissionStatus === 'native_missing') return 'Android rebuild required';
    if (permissionStatus !== 'granted') return 'Permission required';
    if (selectedSimObj) {
      return `SIM ${selectedSimObj.slotNumber} (${selectedSimObj.carrierName})${selectedSimObj.phoneNumber ? ` • ${selectedSimObj.phoneNumber}` : ''}`;
    }
    if (sims.length > 0) {
      return `${sims.length} SIM${sims.length > 1 ? 's' : ''} active • ${simScopedRows.length} calls`;
    }
    return `No SIM inserted • ${simScopedRows.length} device calls`;
  }, [permissionStatus, selectedSimObj, sims.length, simScopedRows.length]);

  const filterPills: Array<{ key: CallTypeFilter; label: string }> = useMemo(
    () => [
      { key: 'all', label: 'All' },
      { key: 'missed', label: 'Missed' },
      { key: 'incoming', label: 'Incoming' },
      { key: 'outgoing', label: 'Outgoing' },
      { key: 'rejected', label: 'Rejected' },
      ...(hasCrmMatches ? [{ key: 'crm' as const, label: 'CRM' }] : []),
    ],
    [hasCrmMatches]
  );

  const renderCallRow = useCallback(
    ({ item }: { item: CallDisplayRow }) => (
      <CallRowItem row={item} onSelect={handleSelectCall} onCall={handleCallBack} />
    ),
    [handleSelectCall, handleCallBack]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<CallDisplayRow> | null | undefined, index: number) => ({
      length: ROW_TOTAL_HEIGHT,
      offset: ROW_TOTAL_HEIGHT * index,
      index,
    }),
    []
  );

  // ── Non-Android / Permission Blocked Views ──
  const renderPermissionOrUnsupported = () => {
    if (permissionStatus === 'native_missing') {
      return (
        <View style={styles.stateContainer}>
          <View style={[styles.stateIconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Icon name="smartphone" size={34} color="#D97706" />
          </View>
          <Text style={styles.stateTitle}>Android App Rebuild Required</Text>
          <Text style={styles.stateSub}>
            The installed APK on this phone does not yet include the native SIM &amp; Call Log module. Rebuild and install the Android app (npm run android) so Call Log &amp; SIM permissions are active.
          </Text>
          <TouchableOpacity
            style={styles.primaryCtaBtn}
            activeOpacity={0.85}
            onPress={() => ensurePermissionsAndLoad(true)}
          >
            <Icon name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.primaryCtaText}>Check Again</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (permissionStatus === 'unsupported') {
      return (
        <View style={styles.stateContainer}>
          <View style={styles.stateIconCircle}>
            <Icon name="smartphone" size={34} color="#64748B" />
          </View>
          <Text style={styles.stateTitle}>Android SIM Feature Only</Text>
          <Text style={styles.stateSub}>
            Apple iOS does not allow third-party apps to read your device Call History or inserted SIM card number. Use an Android phone to view live SIM call logs.
          </Text>
          {onNavigateTab && (
            <TouchableOpacity
              style={styles.primaryCtaBtn}
              activeOpacity={0.85}
              onPress={() => onNavigateTab('LEADS')}
            >
              <Icon name="leads" size={16} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Open CRM Leads</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    const isNeverAsk = permissionStatus === 'never_ask_again';
    return (
      <View style={styles.stateContainer}>
        <View style={[styles.stateIconCircle, { backgroundColor: '#F0FDFA' }]}>
          <Icon name="sim" size={34} color="#0D9488" />
        </View>
        <Text style={styles.stateTitle}>Allow SIM & Call History Access</Text>
        <Text style={styles.stateSub}>
          {isNeverAsk
            ? 'Call Log permission was permanently denied. Open App Settings and enable Phone and Call logs permissions to view recent calls from your inserted SIM.'
            : 'EstateFlow needs Phone and Call Log permissions to detect your inserted SIM card(s) and load your recent calls directly from your device.'}
        </Text>

        <TouchableOpacity
          style={styles.primaryCtaBtn}
          activeOpacity={0.85}
          onPress={isNeverAsk ? handleOpenSettings : () => ensurePermissionsAndLoad(true)}
        >
          <Icon name={isNeverAsk ? 'settings' : 'phone-log'} size={16} color="#FFFFFF" />
          <Text style={styles.primaryCtaText}>
            {isNeverAsk ? 'Open App Settings' : 'Allow Call History Access'}
          </Text>
        </TouchableOpacity>

        {isNeverAsk && (
          <TouchableOpacity
            style={styles.secondaryCtaBtn}
            activeOpacity={0.8}
            onPress={() => ensurePermissionsAndLoad(false)}
          >
            <Icon name="refresh" size={15} color="#0D9488" />
            <Text style={styles.secondaryCtaText}>I Enabled It — Check Again</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* 1. Header Bar */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Call History</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {headerSubtitle}
          </Text>
        </View>
        {permissionStatus === 'granted' && (
          <TouchableOpacity
            style={styles.syncIconBtn}
            activeOpacity={0.7}
            onPress={() => loadCallData(true)}
            accessibilityLabel="Refresh calls"
          >
            <Icon name="refresh" size={18} color="#0F172A" />
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <LoadingState
          variant="cards"
          message="Reading inserted SIM & recent call history..."
          accentColor="#0D9488"
          count={4}
        />
      ) : permissionStatus !== 'granted' ? (
        renderPermissionOrUnsupported()
      ) : loadError ? (
        <View style={styles.stateContainer}>
          <View style={[styles.stateIconCircle, { backgroundColor: '#FEF2F2' }]}>
            <Icon name="phone-off" size={32} color="#DC2626" />
          </View>
          <Text style={styles.stateTitle}>Could Not Read Call Log</Text>
          <Text style={styles.stateSub}>{loadError}</Text>
          <TouchableOpacity
            style={styles.primaryCtaBtn}
            activeOpacity={0.85}
            onPress={() => loadCallData(false)}
          >
            <Icon name="refresh" size={15} color="#FFFFFF" />
            <Text style={styles.primaryCtaText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* 2. Search, Optional SIM Pills & Call Type Filter */}
          <View style={styles.controlsBar}>
            {/* Search Input */}
            <View style={styles.searchBox}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search contacts & numbers"
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Icon name="x" size={15} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            {/* Compact Inserted SIM Selector (only shown when SIMs exist) */}
            {sims.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterTabs}
              >
                <TouchableOpacity
                  style={[styles.simPill, selectedSimId === 'all' && styles.simPillActive]}
                  activeOpacity={0.75}
                  onPress={() => setSelectedSimId('all')}
                >
                  <Text style={[styles.simPillText, selectedSimId === 'all' && styles.simPillTextActive]}>
                    All SIMs
                  </Text>
                </TouchableOpacity>

                {sims.map(sim => {
                  const isSelected = selectedSimId === sim.subscriptionId;
                  return (
                    <TouchableOpacity
                      key={`sim-slot-${sim.subscriptionId}`}
                      style={[styles.simPill, isSelected && styles.simPillActive]}
                      activeOpacity={0.75}
                      onPress={() => setSelectedSimId(sim.subscriptionId)}
                    >
                      <Icon
                        name="sim"
                        size={12}
                        color={isSelected ? '#FFFFFF' : '#0D9488'}
                      />
                      <Text style={[styles.simPillText, isSelected && styles.simPillTextActive]}>
                        SIM {sim.slotNumber} • {sim.carrierName}
                        {sim.phoneNumber ? ` (${sim.phoneNumber})` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Call Type Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterTabs}
            >
              {filterPills.map(pill => {
                const active = typeFilter === pill.key;
                return (
                  <TouchableOpacity
                    key={`call-filter-${pill.key}`}
                    style={[styles.filterTab, active && styles.filterTabActive]}
                    activeOpacity={0.75}
                    onPress={() => setTypeFilter(pill.key)}
                  >
                    <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                      {pill.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* 3. Native Dialer Style Call List */}
          {filteredRows.length === 0 ? (
            <View style={styles.stateContainer}>
              <View style={styles.stateIconCircle}>
                <Icon name="phone-log" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.stateTitle}>No Recent Calls</Text>
              <Text style={styles.stateSub}>
                {search || typeFilter !== 'all'
                  ? 'Try clearing your search or switching filters.'
                  : selectedSimObj
                    ? `No calls recorded on SIM ${selectedSimObj.slotNumber} (${selectedSimObj.carrierName}).`
                    : 'Your phone call history is empty.'}
              </Text>
              {(selectedSimId !== 'all' || typeFilter !== 'all' || search.length > 0) && (
                <TouchableOpacity
                  style={styles.secondaryCtaBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSelectedSimId('all');
                    setTypeFilter('all');
                    setSearch('');
                  }}
                >
                  <Icon name="refresh" size={15} color="#0D9488" />
                  <Text style={styles.secondaryCtaText}>Show All Calls</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <FlatList
              data={visibleRows}
              keyExtractor={item => item.call.id}
              style={styles.listSurface}
              contentContainerStyle={styles.listContent}
              ItemSeparatorComponent={CallRowSeparator}
              getItemLayout={getItemLayout}
              initialNumToRender={12}
              maxToRenderPerBatch={8}
              windowSize={5}
              updateCellsBatchingPeriod={30}
              removeClippedSubviews
              onEndReached={handleLoadMoreRows}
              onEndReachedThreshold={0.4}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={isRefreshing}
                  onRefresh={() => loadCallData(true)}
                  tintColor="#0D9488"
                  colors={['#0D9488']}
                />
              }
              renderItem={renderCallRow}
            />
          )}
        </>
      )}

      {/* 4. Call Details Bottom Sheet Modal */}
      <Modal
        visible={Boolean(detailCall)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailCall(null)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={styles.modalOverlayDismiss}
            activeOpacity={1}
            onPress={() => setDetailCall(null)}
          />
          {detailCall && (
            <View style={styles.sheetContainer}>
              <View style={styles.sheetHeader}>
                <View style={styles.sheetHeaderLeft}>
                  <View
                    style={[
                      styles.sheetIconBox,
                      { backgroundColor: CALL_TYPE_META[detailCall.type]?.bg || '#F0FDFA' },
                    ]}
                  >
                    <Icon
                      name={CALL_TYPE_META[detailCall.type]?.icon || 'phone'}
                      size={20}
                      color={CALL_TYPE_META[detailCall.type]?.color || '#0D9488'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      {detailCall.matchedLead?.name ||
                        detailCall.matchedContact?.name ||
                        detailCall.cachedName ||
                        detailCall.formattedNumber}
                    </Text>
                    <Text style={styles.sheetSub}>
                      {detailCall.formattedNumber} •{' '}
                      {CALL_TYPE_META[detailCall.type]?.label || 'Call'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.sheetCloseBtn}
                  onPress={() => setDetailCall(null)}
                >
                  <Icon name="x" size={18} color="#475569" />
                </TouchableOpacity>
              </View>

              <View style={styles.detailRows}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Time</Text>
                  <Text style={styles.detailVal}>
                    {new Date(detailCall.date).toLocaleString('en-IN')}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Duration</Text>
                  <Text style={styles.detailVal}>
                    {detailCall.duration > 0
                      ? formatCallDuration(detailCall.duration)
                      : 'Not answered / 0s'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Inserted SIM</Text>
                  <Text style={styles.detailVal}>
                    {detailCall.simSlot
                      ? `SIM ${detailCall.simSlot}${detailCall.simDisplayName ? ` (${detailCall.simDisplayName})` : ''}`
                      : 'Unmatched / Non-SIM'}
                  </Text>
                </View>
                {detailCall.simPhoneNumber && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>SIM Number</Text>
                    <Text style={styles.detailVal}>{detailCall.simPhoneNumber}</Text>
                  </View>
                )}
                <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.detailLabel}>CRM Status</Text>
                  <Text
                    style={[
                      styles.detailVal,
                      {
                        color: detailCall.matchedLead
                          ? '#0D9488'
                          : detailCall.matchedContact
                            ? '#2563EB'
                            : '#64748B',
                      },
                    ]}
                  >
                    {detailCall.matchedLead
                      ? `Lead (${detailCall.matchedLead.stage.toUpperCase()})`
                      : detailCall.matchedContact
                        ? `Contact (${detailCall.matchedContact.type})`
                        : 'Not in CRM yet'}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.sheetFooter,
                  { paddingBottom: Math.max(insets.bottom, 16) + 8 },
                ]}
              >
                {detailCall.number ? (
                  <>
                    <TouchableOpacity
                      style={styles.sheetSecondaryBtn}
                      onPress={() => {
                        const num = detailCall.number;
                        setDetailCall(null);
                        handleCallBack(num);
                      }}
                    >
                      <Icon name="phone" size={15} color="#0D9488" />
                      <Text style={styles.sheetSecondaryBtnText}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.sheetSecondaryBtn}
                      onPress={() => {
                        const num = detailCall.number;
                        const nm =
                          detailCall.matchedLead?.name ||
                          detailCall.matchedContact?.name ||
                          detailCall.cachedName;
                        setDetailCall(null);
                        handleWhatsApp(num, nm);
                      }}
                    >
                      <Icon name="whatsapp" size={15} color="#16A34A" />
                      <Text style={[styles.sheetSecondaryBtnText, { color: '#16A34A' }]}>
                        WhatsApp
                      </Text>
                    </TouchableOpacity>

                    {detailCall.matchedLead ? (
                      <TouchableOpacity
                        style={styles.sheetPrimaryBtn}
                        disabled={loggingCallId === detailCall.id}
                        onPress={() => handleLogCallToLead(detailCall)}
                      >
                        {loggingCallId === detailCall.id ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Icon name="check" size={15} color="#FFFFFF" />
                            <Text style={styles.sheetPrimaryBtnText}>Log to Lead</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.sheetPrimaryBtn}
                        onPress={() => handleOpenSaveModal(detailCall, 'lead')}
                      >
                        <Icon name="user-plus" size={15} color="#FFFFFF" />
                        <Text style={styles.sheetPrimaryBtnText}>Save to CRM</Text>
                      </TouchableOpacity>
                    )}
                  </>
                ) : (
                  <TouchableOpacity
                    style={styles.sheetPrimaryBtn}
                    onPress={() => setDetailCall(null)}
                  >
                    <Text style={styles.sheetPrimaryBtnText}>Close</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* 5. Save Call Number as CRM Lead / Contact Bottom Sheet */}
      <Modal
        visible={Boolean(saveModalCall)}
        transparent
        animationType="fade"
        onRequestClose={() => setSaveModalCall(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={styles.modalOverlayDismiss}
            activeOpacity={1}
            onPress={() => setSaveModalCall(null)}
          />
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <View style={[styles.sheetIconBox, { backgroundColor: '#F0FDFA' }]}>
                  <Icon name="user-plus" size={20} color="#0D9488" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetTitle}>Save Caller to CRM</Text>
                  <Text style={styles.sheetSub}>
                    Create a new Lead or Contact from your SIM call log
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.sheetCloseBtn}
                onPress={() => setSaveModalCall(null)}
              >
                <Icon name="x" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              contentContainerStyle={styles.sheetBody}
              showsVerticalScrollIndicator={false}
            >
              {/* Mode Toggle */}
              <View style={styles.modeToggleRow}>
                <TouchableOpacity
                  style={[styles.modeChip, saveMode === 'lead' && styles.modeChipActive]}
                  onPress={() => setSaveMode('lead')}
                >
                  <Icon
                    name="leads"
                    size={15}
                    color={saveMode === 'lead' ? '#FFFFFF' : '#475569'}
                  />
                  <Text style={[styles.modeChipText, saveMode === 'lead' && styles.modeChipTextActive]}>
                    Save as Lead
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeChip, saveMode === 'contact' && styles.modeChipActive]}
                  onPress={() => setSaveMode('contact')}
                >
                  <Icon
                    name="contacts"
                    size={15}
                    color={saveMode === 'contact' ? '#FFFFFF' : '#475569'}
                  />
                  <Text
                    style={[
                      styles.modeChipText,
                      saveMode === 'contact' && styles.modeChipTextActive,
                    ]}
                  >
                    Save as Contact
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.formLabel}>
                Full Name <Text style={styles.reqStar}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.formInput,
                  hasAttemptedSave && saveName.trim().length < 2 && styles.formInputError,
                ]}
                placeholder="Enter caller name"
                placeholderTextColor="#94A3B8"
                value={saveName}
                onChangeText={setSaveName}
              />
              {hasAttemptedSave && saveName.trim().length < 2 && (
                <Text style={styles.formErrorText}>Please enter at least 2 characters.</Text>
              )}

              <Text style={styles.formLabel}>
                Phone Number <Text style={styles.reqStar}>*</Text>
              </Text>
              <TextInput
                style={[
                  styles.formInput,
                  hasAttemptedSave &&
                    normalizePhoneDigits(savePhone).length < 7 &&
                    styles.formInputError,
                ]}
                placeholder="Phone number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                value={savePhone}
                onChangeText={setSavePhone}
              />
              {hasAttemptedSave && normalizePhoneDigits(savePhone).length < 7 && (
                <Text style={styles.formErrorText}>Please enter a valid phone number.</Text>
              )}

              {saveMode === 'lead' ? (
                <>
                  <Text style={styles.formLabel}>Lead Priority</Text>
                  <View style={styles.pillOptionsRow}>
                    {(['hot', 'warm', 'cold'] as const).map(p => (
                      <TouchableOpacity
                        key={p}
                        style={[styles.optionPill, savePriority === p && styles.optionPillActive]}
                        onPress={() => setSavePriority(p)}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            savePriority === p && styles.optionPillTextActive,
                          ]}
                        >
                          {p.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.formLabel}>Requirement</Text>
                  <View style={styles.pillOptionsRow}>
                    {(['buy', 'rent', 'lease'] as const).map(pur => (
                      <TouchableOpacity
                        key={pur}
                        style={[styles.optionPill, savePurpose === pur && styles.optionPillActive]}
                        onPress={() => setSavePurpose(pur)}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            savePurpose === pur && styles.optionPillTextActive,
                          ]}
                        >
                          {pur.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.formLabel}>Contact Type</Text>
                  <View style={styles.pillOptionsRow}>
                    {(
                      [
                        { key: 'buyer', label: 'Buyer' },
                        { key: 'owner', label: 'Owner' },
                        { key: 'developer', label: 'Developer' },
                        { key: 'channel_partner', label: 'Partner' },
                      ] as const
                    ).map(ct => (
                      <TouchableOpacity
                        key={ct.key}
                        style={[
                          styles.optionPill,
                          saveContactType === ct.key && styles.optionPillActive,
                        ]}
                        onPress={() => setSaveContactType(ct.key)}
                      >
                        <Text
                          style={[
                            styles.optionPillText,
                            saveContactType === ct.key && styles.optionPillTextActive,
                          ]}
                        >
                          {ct.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <Text style={styles.formLabel}>Call Notes</Text>
              <TextInput
                style={[styles.formInput, styles.formTextarea]}
                placeholder="Add call context or property requirement..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={saveNotes}
                onChangeText={setSaveNotes}
              />
            </KeyboardAwareScrollView>

            <View
              style={[
                styles.sheetFooter,
                { paddingBottom: Math.max(insets.bottom, 16) + 8 },
              ]}
            >
              <TouchableOpacity
                style={styles.cancelFooterBtn}
                disabled={isSavingRecord}
                onPress={() => setSaveModalCall(null)}
              >
                <Text style={styles.cancelFooterText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveFooterBtn}
                disabled={isSavingRecord}
                onPress={handleSubmitSaveRecord}
              >
                {isSavingRecord ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveFooterText}>
                    {saveMode === 'lead' ? 'Create Lead' : 'Create Contact'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  titleWrap: { flex: 1, paddingRight: 8 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  headerSub: { fontSize: 12, fontWeight: '500', color: '#64748B', marginTop: 1 },
  syncIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  controlsBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingTop: 2,
    paddingBottom: 10,
    gap: 8,
  },
  searchBox: {
    marginHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A', padding: 0 },
  filterTabs: {
    paddingHorizontal: spacing.md,
    gap: 8,
  },
  simPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  simPillActive: {
    backgroundColor: '#0A1E34',
    borderColor: '#0A1E34',
  },
  simPillText: { fontSize: 12, fontWeight: '600', color: '#0F766E' },
  simPillTextActive: { color: '#FFFFFF', fontWeight: '700' },

  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterTabActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  filterTabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filterTabTextActive: { color: '#FFFFFF', fontWeight: '700' },

  listSurface: { flex: 1, backgroundColor: '#FFFFFF' },
  listContent: { paddingBottom: 28 },
  rowDivider: {
    height: ROW_SEPARATOR_HEIGHT,
    backgroundColor: '#F1F5F9',
    marginLeft: 70,
  },
  callRow: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarDefault: { backgroundColor: '#F1F5F9' },
  avatarSaved: { backgroundColor: '#E0F2FE' },
  avatarMissed: { backgroundColor: '#FEE2E2' },
  avatarInitials: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0369A1',
  },
  avatarInitialsMissed: {
    color: '#DC2626',
  },
  rowMiddle: {
    flex: 1,
    justifyContent: 'center',
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  callerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    flexShrink: 1,
  },
  callerTitleMissed: {
    color: '#DC2626',
  },
  tinyCrmTag: {
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  tinyCrmTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F766E',
  },
  tinyContactTag: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  tinyContactTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  rowSubLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  rowSubText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
  },
  rowRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  rowTimeText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  rowCallBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDFA',
  },

  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  stateIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  stateSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: spacing.lg,
    maxWidth: 300,
    lineHeight: 19,
  },
  primaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D9488',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    gap: 7,
  },
  primaryCtaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
    marginTop: 10,
  },
  secondaryCtaText: { color: '#0D9488', fontSize: 13, fontWeight: '700' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalOverlayDismiss: { flex: 1 },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  sheetHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  sheetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  sheetSub: { fontSize: 12, color: '#64748B', marginTop: 1 },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRows: { paddingHorizontal: 16, paddingVertical: 8 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  detailLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  detailVal: { fontSize: 13, color: '#0F172A', fontWeight: '700', textAlign: 'right', flex: 1 },

  sheetBody: { padding: 16, gap: 10 },
  modeToggleRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  modeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  modeChipText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  modeChipTextActive: { color: '#FFFFFF' },
  formLabel: { fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 4 },
  reqStar: { color: '#EF4444' },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  formInputError: { borderColor: '#EF4444' },
  formErrorText: { fontSize: 11, color: '#EF4444', marginTop: -4 },
  formTextarea: { minHeight: 74, textAlignVertical: 'top' },
  pillOptionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  optionPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  optionPillText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  optionPillTextActive: { color: '#FFFFFF' },

  sheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFAFA',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    padding: 16,
  },
  sheetSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  sheetSecondaryBtnText: { fontSize: 13, fontWeight: '700', color: '#0D9488' },
  sheetPrimaryBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#0D9488',
  },
  sheetPrimaryBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },

  cancelFooterBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  cancelFooterText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  saveFooterBtn: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0D9488',
  },
  saveFooterText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});

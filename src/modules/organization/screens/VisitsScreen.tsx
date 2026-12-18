import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView, LoadingState, DatePickerField } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import {
  ISiteVisitItem,
  ICreateSiteVisitPayload,
  IUpdateSiteVisitPayload,
  IRecordFeedbackPayload,
} from '../../visits/interfaces/visit.interface';
import { visitService } from '../../visits/services/visit.service';
import { leadService } from '../../leads/services/lead.service';
import { propertyService } from '../../properties/services/property.service';
import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { IPropertyItem } from '../../properties/interfaces/property.interface';

// ─── Types & Helpers ────────────────────────────────────────────────────────

interface VisitsScreenProps {
  onBack?: () => void;
}

type FilterTab = 'today' | 'upcoming' | 'completed' | 'all';

function formatPriceINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '';
  const val = Number(amount);
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${val.toLocaleString('en-IN')}`;
}

function friendlyDate(dateStr: string): string {
  if (!dateStr) return '';
  const now = new Date();
  const todayYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (dateStr === todayYMD) return 'Today';

  const tom = new Date(now.getTime() + 86400000);
  const tomYMD = `${tom.getFullYear()}-${String(tom.getMonth() + 1).padStart(2, '0')}-${String(tom.getDate()).padStart(2, '0')}`;
  if (dateStr === tomYMD) return 'Tomorrow';

  const yest = new Date(now.getTime() - 86400000);
  const yestYMD = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
  if (dateStr === yestYMD) return 'Yesterday';

  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  }
  return dateStr;
}

const STATUS_MAP: Record<string, { bg: string; text: string; label: string }> = {
  scheduled:   { bg: '#FEF3C7', text: '#B45309', label: 'SCHEDULED' },
  confirmed:   { bg: '#DCFCE7', text: '#15803D', label: 'CONFIRMED' },
  completed:   { bg: '#EFF6FF', text: '#1D4ED8', label: 'COMPLETED' },
  cancelled:   { bg: '#FEE2E2', text: '#DC2626', label: 'CANCELLED' },
  rescheduled: { bg: '#F3E8FF', text: '#7C3AED', label: 'RESCHEDULED' },
  no_show:     { bg: '#F1F5F9', text: '#64748B', label: 'NO SHOW' },
};

function getStatusBadge(status: string) {
  return STATUS_MAP[(status || '').toLowerCase()] || STATUS_MAP.scheduled;
}

function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const cleaned = timeStr.trim().toUpperCase();
  const match12 = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const meridiem = match12[3];
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    return parseInt(match24[1], 10) * 60 + parseInt(match24[2], 10);
  }
  return null;
}

function splitTimeString(timeStr?: string | null): { hour: number; minute: string; meridiem: 'AM' | 'PM' } {
  if (!timeStr) return { hour: 10, minute: '00', meridiem: 'AM' };
  const cleaned = timeStr.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = match[2];
    const mer = (match[3] as 'AM' | 'PM') || (h >= 12 ? 'PM' : 'AM');
    if (h > 12) h -= 12;
    if (h === 0) h = 12;
    return { hour: h, minute: m, meridiem: mer };
  }
  return { hour: 10, minute: '00', meridiem: 'AM' };
}

function formatTimeString(hour: number, minute: string, meridiem: 'AM' | 'PM'): string {
  const hStr = String(hour).padStart(2, '0');
  return `${hStr}:${minute} ${meridiem}`;
}

// ─── Component ──────────────────────────────────────────────────────────────

export const VisitsScreen: React.FC<VisitsScreenProps> = ({ onBack }) => {
  // ── Data ──
  const [visits, setVisits] = useState<ISiteVisitItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState<string>('');
  const [tabCounts, setTabCounts] = useState({ all: 0, today: 0, upcoming: 0, completed: 0 });

  // ── Reschedule Modal ──
  const [isRescheduleModalVisible, setIsRescheduleModalVisible] = useState<boolean>(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<ISiteVisitItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTime, setRescheduleTime] = useState<string>('');
  const [rescheduleNotes, setRescheduleNotes] = useState<string>('');
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState<boolean>(false);

  // ── Time Range Filter State (Start Time - End Time) ──
  const [isTimeFilterModalVisible, setIsTimeFilterModalVisible] = useState<boolean>(false);
  const [filterStartTime, setFilterStartTime] = useState<string>('');
  const [filterEndTime, setFilterEndTime] = useState<string>('');
  const [tempStartTime, setTempStartTime] = useState<string>('');
  const [tempEndTime, setTempEndTime] = useState<string>('');
  const [timePickerTarget, setTimePickerTarget] = useState<'start' | 'end'>('start');

  // ── Feedback Modal ──
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState<boolean>(false);
  const [activeVisitForFeedback, setActiveVisitForFeedback] = useState<ISiteVisitItem | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [clientFeedbackText, setClientFeedbackText] = useState<string>('');
  const [followUpActionText, setFollowUpActionText] = useState<string>('');
  const [feedbackFollowUpDate, setFeedbackFollowUpDate] = useState<string>('');
  const [feedbackFollowUpTime, setFeedbackFollowUpTime] = useState<string>('11:00 AM');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState<boolean>(false);

  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  // ── Data Fetching ──

  const fetchVisits = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setIsRefreshing(true);
      else setIsLoading(true);

      const res = await visitService.listVisits({
        filter: activeTab,
        search: search.trim() || undefined,
        limit: 100,
        todayDate: todayStr,
      });

      setVisits(res.data);
      if (res.counts) setTabCounts(res.counts);
    } catch (err: any) {
      console.error('Error fetching visits:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTab, search, todayStr]);

  useEffect(() => {
    fetchVisits();
  }, [fetchVisits]);

  // ── Time Filter Handlers & Derived Filtered Visits ──
  const isTimeFilterActive = Boolean(filterStartTime || filterEndTime);

  const handleOpenTimeFilter = () => {
    setTempStartTime(filterStartTime || '10:00 AM');
    setTempEndTime(filterEndTime || '02:00 PM');
    setTimePickerTarget('start');
    setIsTimeFilterModalVisible(true);
  };

  const handleApplyTimeFilter = () => {
    setFilterStartTime(tempStartTime);
    setFilterEndTime(tempEndTime);
    setIsTimeFilterModalVisible(false);
  };

  const handleClearTimeFilter = () => {
    setTempStartTime('');
    setTempEndTime('');
    setFilterStartTime('');
    setFilterEndTime('');
    setIsTimeFilterModalVisible(false);
  };

  const currentTimeVal = timePickerTarget === 'start' ? tempStartTime : tempEndTime;
  const { hour: currentHour, minute: currentMinute, meridiem: currentMeridiem } = useMemo(
    () => splitTimeString(currentTimeVal),
    [currentTimeVal]
  );

  const handleSelectHour = (h: number) => {
    const newTime = formatTimeString(h, currentMinute, currentMeridiem);
    if (timePickerTarget === 'start') {
      setTempStartTime(newTime);
    } else {
      setTempEndTime(newTime);
    }
  };

  const handleSelectMinute = (m: string) => {
    const newTime = formatTimeString(currentHour, m, currentMeridiem);
    if (timePickerTarget === 'start') {
      setTempStartTime(newTime);
    } else {
      setTempEndTime(newTime);
    }
  };

  const handleSelectMeridiem = (mer: 'AM' | 'PM') => {
    const newTime = formatTimeString(currentHour, currentMinute, mer);
    if (timePickerTarget === 'start') {
      setTempStartTime(newTime);
    } else {
      setTempEndTime(newTime);
    }
  };

  const filteredVisits = useMemo(() => {
    if (!filterStartTime && !filterEndTime) return visits;
    const startMin = filterStartTime ? parseTimeToMinutes(filterStartTime) : null;
    const endMin = filterEndTime ? parseTimeToMinutes(filterEndTime) : null;

    return visits.filter(v => {
      if (!v.scheduledTime) return false;
      const vMin = parseTimeToMinutes(v.scheduledTime);
      if (vMin === null) return true;
      if (startMin !== null && vMin < startMin) return false;
      if (endMin !== null && vMin > endMin) return false;
      return true;
    });
  }, [visits, filterStartTime, filterEndTime]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isTimeFilterModalVisible) {
        setIsTimeFilterModalVisible(false);
        return true;
      }
      if (isFeedbackModalVisible) {
        setIsFeedbackModalVisible(false);
        return true;
      }
      if (isRescheduleModalVisible) {
        setIsRescheduleModalVisible(false);
        return true;
      }
      if (onBack) {
        onBack();
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [isTimeFilterModalVisible, isFeedbackModalVisible, isRescheduleModalVisible, onBack]);

  // ── Status Handlers ──

  const handleUpdateStatus = async (visit: ISiteVisitItem, newStatus: string) => {
    try {
      await visitService.updateStatus(visit.uid, newStatus);
      fetchVisits();
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to update status.');
    }
  };

  // ── Reschedule Handlers ──

  const handleOpenReschedule = (visit: ISiteVisitItem) => {
    setRescheduleTarget(visit);
    setRescheduleDate(visit.scheduledDate || todayStr);
    setRescheduleTime(visit.scheduledTime || '11:00 AM');
    setRescheduleNotes(visit.notes || '');
    setIsRescheduleModalVisible(true);
  };

  const handleSubmitReschedule = async () => {
    if (!rescheduleTarget) return;
    try {
      setIsSubmittingReschedule(true);
      await visitService.updateVisit(rescheduleTarget.uid, {
        scheduledDate: rescheduleDate,
        scheduledTime: rescheduleTime,
        notes: rescheduleNotes.trim() || undefined,
        status: 'scheduled',
      });
      setIsRescheduleModalVisible(false);
      const targetTab: FilterTab =
        rescheduleDate > todayStr
          ? 'upcoming'
          : rescheduleDate === todayStr
          ? 'today'
          : 'all';

      if (activeTab !== 'all' && activeTab !== targetTab) {
        setActiveTab(targetTab);
      } else {
        fetchVisits();
      }
      Swal.alert('Rescheduled', 'The site visit has been rescheduled.');
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to reschedule visit.');
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  // ── Feedback Handlers ──

  const handleOpenFeedback = (visit: ISiteVisitItem) => {
    setActiveVisitForFeedback(visit);
    setFeedbackRating(visit.rating || 5);
    setClientFeedbackText(visit.clientFeedback || '');
    setFollowUpActionText(visit.followUpAction || 'Second Visit with Family');
    const tomorrow = new Date(Date.now() + 86400000);
    const y = tomorrow.getFullYear();
    const m = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const d = String(tomorrow.getDate()).padStart(2, '0');
    setFeedbackFollowUpDate(`${y}-${m}-${d}`);
    setFeedbackFollowUpTime('11:00 AM');
    setIsFeedbackModalVisible(true);
  };

  const handleSubmitFeedback = async () => {
    if (!activeVisitForFeedback) return;
    try {
      setIsSubmittingFeedback(true);
      await visitService.recordFeedback(activeVisitForFeedback.uid, {
        rating: feedbackRating,
        clientFeedback: clientFeedbackText.trim() || undefined,
        followUpAction: followUpActionText.trim() || undefined,
        followUpDate: feedbackFollowUpDate || undefined,
        followUpTime: feedbackFollowUpTime || '11:00 AM',
        scheduleFollowUp: followUpActionText !== 'Not Interested',
      });
      setIsFeedbackModalVisible(false);
      fetchVisits();
      Swal.alert('Outcome Saved', 'Site visit completed, follow-up scheduled and synced to lead history.');
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to record feedback.');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  // ── Delete Handler ──

  const handleDeleteVisit = (visit: ISiteVisitItem) => {
    Swal.alert(
      'Cancel Visit',
      `Are you sure you want to cancel the site visit for ${visit.leadName}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel Visit',
          style: 'destructive',
          onPress: async () => {
            try {
              await visitService.deleteVisit(visit.uid);
              fetchVisits();
            } catch (err: any) {
              Swal.alert('Error', err?.message || 'Failed to delete visit.');
            }
          },
        },
      ]
    );
  };

  // ── Filter tabs ──

  const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
    { key: 'today', label: 'Today' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'completed', label: 'Completed' },
    { key: 'all', label: 'All' },
  ];

  const getTabCount = (key: FilterTab): number => {
    if (key === 'today') return tabCounts.today;
    if (key === 'upcoming') return tabCounts.upcoming;
    if (key === 'completed') return tabCounts.completed;
    return tabCounts.all;
  };

  // ── Render ──

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredVisits}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchVisits(true)}
            tintColor={colors.primary}
          />
        }

        // ═══════════════════════════════════════════════════════════════════
        // ListHeaderComponent — matches Leads / Properties header pattern
        // ═══════════════════════════════════════════════════════════════════
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Top Row: Back + Title + Bell */}
            <View style={styles.topHeaderRow}>
              <View style={styles.titleWithBackRow}>
                {onBack && (
                  <TouchableOpacity
                    onPress={onBack}
                    style={styles.backIconButton}
                    activeOpacity={0.7}
                  >
                    <Icon name="chevron-left" size={20} color="#0F172A" />
                  </TouchableOpacity>
                )}
                <Text style={styles.screenTitle}>Site Visits</Text>
              </View>

              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() =>
                  Swal.alert(
                    'Visits Summary',
                    `Today: ${tabCounts.today}\nUpcoming: ${tabCounts.upcoming}\nCompleted: ${tabCounts.completed}\nTotal: ${tabCounts.all}`
                  )
                }
              >
                <Icon name="bell" size={20} color="#0F172A" />
                {tabCounts.today > 0 && <View style={styles.bellBadgeDot} />}
              </TouchableOpacity>
            </View>

            {/* Search Bar + Time Filter */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search visitor, phone, property..."
                  placeholderTextColor="#94A3B8"
                  value={search}
                  onChangeText={setSearch}
                  returnKeyType="search"
                />
                {search.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setSearch('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.clearSearchText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Filter Button — matching PropertiesScreen layout & icon */}
              <TouchableOpacity
                style={[
                  styles.filterIconButton,
                  isTimeFilterActive && styles.filterIconButtonActive,
                ]}
                activeOpacity={0.8}
                onPress={handleOpenTimeFilter}
              >
                <Icon name="filter" size={20} color="#FFFFFF" />
                {isTimeFilterActive && <View style={styles.filterActiveDot} />}
              </TouchableOpacity>
            </View>

            {/* Active Time Filter Indicator Bar */}
            {isTimeFilterActive && (
              <View style={styles.activeTimeFilterStrip}>
                <TouchableOpacity
                  style={styles.activeTimeFilterPill}
                  onPress={handleOpenTimeFilter}
                  activeOpacity={0.8}
                >
                  <Icon name="clock" size={13} color="#0D9488" />
                  <Text style={styles.activeTimeFilterText}>
                    {filterStartTime && filterEndTime
                      ? `${filterStartTime} – ${filterEndTime}`
                      : filterStartTime
                      ? `From ${filterStartTime}`
                      : `Until ${filterEndTime}`}
                  </Text>
                  <Text style={styles.activeTimeFilterCount}>
                    ({filteredVisits.length} {filteredVisits.length === 1 ? 'visit' : 'visits'})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.clearTimeFilterBtn}
                  onPress={handleClearTimeFilter}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.clearTimeFilterText}>Clear ✕</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersScrollContent}
            >
              {FILTER_TABS.map(f => {
                const isSelected = activeTab === f.key;
                const count = getTabCount(f.key);
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterPill, isSelected && styles.filterPillActive]}
                    onPress={() => setActiveTab(f.key)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                      {f.label}
                    </Text>
                    <View style={[styles.filterCountBadge, isSelected && styles.filterCountBadgeActive]}>
                      <Text style={[styles.filterCountText, isSelected && styles.filterCountTextActive]}>
                        {count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }

        // ═══════════════════════════════════════════════════════════════════
        // Visit Card — clean, scannable, action-focused
        // ═══════════════════════════════════════════════════════════════════
        renderItem={({ item }) => {
          const statusBadge = getStatusBadge(item.status);
          const isCompleted = item.status === 'completed';
          const isScheduled = item.status === 'scheduled';
          const isCancelled = item.status === 'cancelled';
          const dateLabel = friendlyDate(item.scheduledDate);

          return (
            <View style={styles.visitCard}>
              {/* Row 1: Time badge + Visitor info + Quick actions */}
              <View style={styles.cardRow1}>
                {/* Time/Date Capsule */}
                <View style={styles.timeCapsule}>
                  <Text style={styles.timeCapsuleTime}>{item.scheduledTime || '—'}</Text>
                  <Text style={styles.timeCapsuleDate}>{dateLabel}</Text>
                </View>

                {/* Visitor Details */}
                <View style={styles.visitorCol}>
                  <View style={styles.visitorNameRow}>
                    <Text style={styles.visitorName} numberOfLines={1}>{item.leadName}</Text>
                    <View style={[styles.statusPill, { backgroundColor: statusBadge.bg }]}>
                      <Text style={[styles.statusPillText, { color: statusBadge.text }]}>
                        {statusBadge.label}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.visitorSubRow}>
                    {item.visitCode ? (
                      <Text style={styles.visitCode}>{item.visitCode}</Text>
                    ) : null}
                    {item.leadPhone ? (
                      <Text style={styles.visitorPhone}>{item.leadPhone}</Text>
                    ) : null}
                  </View>
                </View>

                {/* 1-Tap Quick Contact */}
                {item.leadPhone ? (
                  <View style={styles.quickActions}>
                    <TouchableOpacity
                      style={styles.quickBtn}
                      activeOpacity={0.7}
                      onPress={() => {
                        const clean = item.leadPhone.replace(/[^0-9+]/g, '');
                        Linking.openURL(`tel:${clean}`).catch(e => console.error(e));
                      }}
                    >
                      <Icon name="phone" size={13} color="#0D9488" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.quickBtn, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
                      activeOpacity={0.7}
                      onPress={() => {
                        const clean = item.leadPhone.replace(/[^0-9]/g, '');
                        Linking.openURL(`whatsapp://send?phone=${clean}`).catch(() => {
                          Linking.openURL(`https://wa.me/${clean}`).catch(e => console.error(e));
                        });
                      }}
                    >
                      <Icon name="whatsapp" size={13} color="#16A34A" />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {/* Row 2: Property Strip */}
              <View style={styles.propertyStrip}>
                <Icon name="home" size={14} color="#0D9488" />
                <Text style={styles.propertyStripTitle} numberOfLines={1}>
                  {item.propertyTitle}{item.propertyBhk ? ` · ${item.propertyBhk}` : ''}
                </Text>
                <Text style={styles.propertyStripLocation} numberOfLines={1}>
                  {[item.propertyLocality, item.propertyCity].filter(Boolean).join(', ') || '—'}
                </Text>
              </View>

              {/* Row 3: Agent & Price */}
              <View style={styles.metaRow}>
                <Text style={styles.agentText} numberOfLines={1}>
                  👤 {item.assignedAgentName || 'Team'}
                </Text>
                {item.propertyPrice ? (
                  <Text style={styles.priceTag}>{formatPriceINR(item.propertyPrice)}</Text>
                ) : null}
              </View>

              {/* Row 4: Action Strip */}
              {!isCancelled && (
                <View style={styles.cardActions}>
                  {/* Confirm — only for scheduled */}
                  {isScheduled && (
                    <TouchableOpacity
                      style={styles.actionConfirm}
                      activeOpacity={0.7}
                      onPress={() => handleUpdateStatus(item, 'confirmed')}
                    >
                      <Icon name="check" size={13} color="#059669" />
                      <Text style={styles.actionConfirmText}>Confirm</Text>
                    </TouchableOpacity>
                  )}

                  {/* Record / Update Outcome */}
                  <TouchableOpacity
                    style={styles.actionPrimary}
                    activeOpacity={0.7}
                    onPress={() => handleOpenFeedback(item)}
                  >
                    <Icon name="sparkle" size={13} color="#0D9488" />
                    <Text style={styles.actionPrimaryText}>
                      {isCompleted ? 'Update' : 'Outcome'}
                    </Text>
                  </TouchableOpacity>

                  {/* Reschedule — only for non-completed */}
                  {!isCompleted && (
                    <TouchableOpacity
                      style={styles.actionEdit}
                      activeOpacity={0.7}
                      onPress={() => handleOpenReschedule(item)}
                    >
                      <Icon name="clock" size={13} color="#2563EB" />
                      <Text style={styles.actionEditText}>Reschedule</Text>
                    </TouchableOpacity>
                  )}

                  {/* Cancel / Delete */}
                  <TouchableOpacity
                    style={styles.actionDelete}
                    activeOpacity={0.7}
                    onPress={() => handleDeleteVisit(item)}
                  >
                    <Icon name="trash" size={13} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        }}

        // ═══════════════════════════════════════════════════════════════════
        // Empty / Loading State
        // ═══════════════════════════════════════════════════════════════════
        ListEmptyComponent={
          isLoading ? (
            <LoadingState message="Loading site visits..." accentColor="#0D9488" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="calendar" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>
                {isTimeFilterActive ? 'No Visits In Time Window' : 'No Site Visits Found'}
              </Text>
              <Text style={styles.emptySub}>
                {isTimeFilterActive
                  ? `No site visits are scheduled between ${filterStartTime || 'start'} and ${filterEndTime || 'end'}.`
                  : search
                  ? 'No visits match your search query.'
                  : 'Site visits are scheduled directly from the client’s lead profile under the Site Visits tab.'}
              </Text>
              {isTimeFilterActive && (
                <TouchableOpacity
                  style={styles.emptyResetTimeBtn}
                  onPress={handleClearTimeFilter}
                >
                  <Text style={styles.emptyResetTimeBtnText}>Reset Time Filter</Text>
                </TouchableOpacity>
              )}
            </View>
          )
        }
      />





      {/* ════════════════════════════════════════════════════════════════════
          MODAL: Time Range Filter (Start Time - End Time)
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isTimeFilterModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsTimeFilterModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Filter by Visit Time</Text>
                <Text style={styles.modalSubtitle}>
                  Show visits scheduled between a start and end time
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsTimeFilterModalVisible(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.modalFormScroll}
              contentContainerStyle={{ paddingBottom: 24 }}
            >
              {/* Dual Target Selection Cards: Start Time vs End Time */}
              <View style={styles.timeTargetCardsRow}>
                <TouchableOpacity
                  style={[
                    styles.timeTargetCard,
                    timePickerTarget === 'start' && styles.timeTargetCardActive,
                  ]}
                  onPress={() => setTimePickerTarget('start')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.timeTargetLabel, timePickerTarget === 'start' && styles.timeTargetLabelActive]}>
                    START TIME
                  </Text>
                  <View style={styles.timeTargetValueRow}>
                    <Icon name="clock" size={14} color={timePickerTarget === 'start' ? '#0D9488' : '#64748B'} />
                    <Text style={[styles.timeTargetValue, timePickerTarget === 'start' && styles.timeTargetValueActive]}>
                      {tempStartTime || '10:00 AM'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.timeTargetCard,
                    timePickerTarget === 'end' && styles.timeTargetCardActive,
                  ]}
                  onPress={() => setTimePickerTarget('end')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.timeTargetLabel, timePickerTarget === 'end' && styles.timeTargetLabelActive]}>
                    END TIME
                  </Text>
                  <View style={styles.timeTargetValueRow}>
                    <Icon name="clock" size={14} color={timePickerTarget === 'end' ? '#0D9488' : '#64748B'} />
                    <Text style={[styles.timeTargetValue, timePickerTarget === 'end' && styles.timeTargetValueActive]}>
                      {tempEndTime || '02:00 PM'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Interactive Visual Time Picker Panel */}
              <View style={styles.pickerPanel}>
                <View style={styles.digitalClockDisplay}>
                  <Text style={styles.digitalClockSub}>
                    SELECTING {timePickerTarget === 'start' ? 'START TIME' : 'END TIME'}
                  </Text>
                  <View style={styles.digitalClockNumbersRow}>
                    <Text style={styles.digitalClockText}>
                      {String(currentHour).padStart(2, '0')} : {currentMinute}
                    </Text>
                    <View style={styles.digitalClockMeridiemBadge}>
                      <Text style={styles.digitalClockMeridiemText}>{currentMeridiem}</Text>
                    </View>
                  </View>
                </View>

                {/* Hour Selection (1 to 12) */}
                <Text style={styles.pickerSectionTitle}>SELECT HOUR</Text>
                <View style={styles.hoursContainer}>
                  <View style={styles.hoursRow}>
                    {[1, 2, 3, 4, 5, 6].map(h => {
                      const isSel = currentHour === h;
                      return (
                        <TouchableOpacity
                          key={`hour-${h}`}
                          style={[styles.hourBtn, isSel && styles.hourBtnActive]}
                          onPress={() => handleSelectHour(h)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.hourBtnText, isSel && styles.hourBtnTextActive]}>
                            {h}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={styles.hoursRow}>
                    {[7, 8, 9, 10, 11, 12].map(h => {
                      const isSel = currentHour === h;
                      return (
                        <TouchableOpacity
                          key={`hour-${h}`}
                          style={[styles.hourBtn, isSel && styles.hourBtnActive]}
                          onPress={() => handleSelectHour(h)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.hourBtnText, isSel && styles.hourBtnTextActive]}>
                            {h}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Minute Selection (00, 15, 30, 45) */}
                <Text style={styles.pickerSectionTitle}>SELECT MINUTE</Text>
                <View style={styles.minutesRow}>
                  {['00', '15', '30', '45'].map(m => {
                    const isSel = currentMinute === m;
                    return (
                      <TouchableOpacity
                        key={`min-${m}`}
                        style={[styles.minuteBtn, isSel && styles.minuteBtnActive]}
                        onPress={() => handleSelectMinute(m)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.minuteBtnText, isSel && styles.minuteBtnTextActive]}>
                          :{m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* AM / PM Selection */}
                <Text style={styles.pickerSectionTitle}>PERIOD (AM / PM)</Text>
                <View style={styles.meridiemRow}>
                  {(['AM', 'PM'] as const).map(mer => {
                    const isSel = currentMeridiem === mer;
                    return (
                      <TouchableOpacity
                        key={`mer-${mer}`}
                        style={[styles.meridiemBtn, isSel && styles.meridiemBtnActive]}
                        onPress={() => handleSelectMeridiem(mer)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.meridiemBtnText, isSel && styles.meridiemBtnTextActive]}>
                          {mer}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Quick Shift Presets */}
              <Text style={styles.formSectionLabel}>POPULAR TIME WINDOWS</Text>
              <View style={styles.presetsWrap}>
                {[
                  { label: '🌅 Morning (9 AM – 12 PM)', start: '09:00 AM', end: '12:00 PM' },
                  { label: '☀️ Afternoon (12 PM – 4 PM)', start: '12:00 PM', end: '04:00 PM' },
                  { label: '🌇 Evening (4 PM – 8 PM)', start: '04:00 PM', end: '08:00 PM' },
                  { label: '🔄 Full Day (8 AM – 8 PM)', start: '08:00 AM', end: '08:00 PM' },
                ].map(preset => {
                  const sel = tempStartTime === preset.start && tempEndTime === preset.end;
                  return (
                    <TouchableOpacity
                      key={preset.label}
                      style={[styles.presetChip, sel && styles.presetChipActive]}
                      onPress={() => {
                        setTempStartTime(preset.start);
                        setTempEndTime(preset.end);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={handleClearTimeFilter}
              >
                <Text style={styles.modalCancelBtnText}>Reset</Text>
              </TouchableOpacity>
              <Button
                title="Apply Filter"
                onPress={handleApplyTimeFilter}
                style={{ flex: 1, marginLeft: 10 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: Reschedule
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isRescheduleModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsRescheduleModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Reschedule Showing</Text>
                <Text style={styles.modalSubtitle}>
                  {rescheduleTarget?.leadName} · {rescheduleTarget?.propertyTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsRescheduleModalVisible(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.modalFormScroll}
              contentContainerStyle={{ paddingBottom: 24 }}
            >
              <Text style={styles.formSectionLabel}>NEW DATE *</Text>
              <View style={styles.presetsWrap}>
                {[
                  { label: 'Today', val: todayStr },
                  { label: 'Tomorrow', val: new Date(Date.now() + 86400000).toISOString().split('T')[0] ?? '' },
                  { label: 'In 2 Days', val: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0] ?? '' },
                ].map(d => {
                  const sel = rescheduleDate === d.val;
                  return (
                    <TouchableOpacity
                      key={d.label}
                      style={[styles.presetChip, sel && styles.presetChipActive]}
                      onPress={() => setRescheduleDate(d.val)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <DatePickerField
                label="Date"
                value={rescheduleDate}
                onChange={setRescheduleDate}
                placeholder="Select date"
                accentColor="#0D9488"
              />

              <Text style={styles.formSectionLabel}>NEW TIME SLOT *</Text>
              <View style={styles.presetsWrap}>
                {['10:00 AM', '11:30 AM', '02:00 PM', '04:00 PM', '05:30 PM'].map(slot => {
                  const sel = rescheduleTime === slot;
                  return (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.presetChip, sel && styles.presetChipActive]}
                      onPress={() => setRescheduleTime(slot)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Input
                label="Notes"
                placeholder="e.g. Client preferred morning slot..."
                value={rescheduleNotes}
                onChangeText={setRescheduleNotes}
                multiline
                numberOfLines={3}
              />
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsRescheduleModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <Button
                title="Confirm Reschedule"
                onPress={handleSubmitReschedule}
                loading={isSubmittingReschedule}
                style={{ flex: 1, marginLeft: 10 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: Record Outcome & Feedback
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isFeedbackModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsFeedbackModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Visit Outcome</Text>
                <Text style={styles.modalSubtitle}>
                  {activeVisitForFeedback?.leadName} · {activeVisitForFeedback?.propertyTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsFeedbackModalVisible(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.modalFormScroll}
              contentContainerStyle={{ paddingBottom: 24 }}
            >
              {/* Star Rating */}
              <Text style={styles.formSectionLabel}>CLIENT INTEREST RATING *</Text>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map(star => {
                  const on = feedbackRating >= star;
                  return (
                    <TouchableOpacity
                      key={`star-${star}`}
                      onPress={() => setFeedbackRating(star)}
                      style={styles.starBtn}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.starIcon, on && styles.starIconOn]}>★</Text>
                    </TouchableOpacity>
                  );
                })}
                <Text style={styles.starLabel}>{feedbackRating}/5</Text>
              </View>

              {/* Remarks */}
              <Text style={styles.formSectionLabel}>CLIENT REMARKS</Text>
              <TextInput
                style={styles.textArea}
                placeholder="e.g. Loved the balcony view, asked about payment schedule..."
                placeholderTextColor="#94A3B8"
                value={clientFeedbackText}
                onChangeText={setClientFeedbackText}
                multiline
                numberOfLines={3}
              />

              {/* Follow-up chips */}
              <Text style={styles.formSectionLabel}>NEXT FOLLOW-UP ACTION</Text>
              <View style={styles.presetsWrap}>
                {[
                  'Second Visit with Family',
                  'Price Negotiation',
                  'Token / Advance',
                  'Draft Agreement',
                  'Show Other Options',
                  'Follow-up in 3 Days',
                  'Not Interested',
                ].map(action => {
                  const sel = followUpActionText === action;
                  return (
                    <TouchableOpacity
                      key={action}
                      style={[styles.presetChip, sel && styles.presetChipActive]}
                      onPress={() => setFollowUpActionText(action)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                        {action}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Follow-Up Date */}
              {followUpActionText !== 'Not Interested' && (
                <>
                  <Text style={styles.formSectionLabel}>FOLLOW-UP DUE DATE *</Text>
                  <View style={styles.presetsWrap}>
                    {[
                      {
                        label: 'Tomorrow',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                      {
                        label: 'In 2 Days',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000 * 2);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                      {
                        label: 'In 1 Week',
                        val: (() => {
                          const d = new Date(Date.now() + 86400000 * 7);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        })(),
                      },
                    ].map(preset => {
                      const sel = feedbackFollowUpDate === preset.val;
                      return (
                        <TouchableOpacity
                          key={preset.label}
                          style={[styles.presetChip, sel && styles.presetChipActive]}
                          onPress={() => setFeedbackFollowUpDate(preset.val)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                            {preset.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <DatePickerField
                    label="Date"
                    value={feedbackFollowUpDate}
                    onChange={setFeedbackFollowUpDate}
                    placeholder="Select follow-up date"
                    accentColor="#0D9488"
                    allowClear
                  />

                  <Text style={styles.formSectionLabel}>FOLLOW-UP TIME</Text>
                  <View style={styles.presetsWrap}>
                    {['10:00 AM', '11:30 AM', '02:00 PM', '04:00 PM', '05:30 PM'].map(slot => {
                      const sel = feedbackFollowUpTime === slot;
                      return (
                        <TouchableOpacity
                          key={slot}
                          style={[styles.presetChip, sel && styles.presetChipActive]}
                          onPress={() => setFeedbackFollowUpTime(slot)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.presetChipText, sel && styles.presetChipTextActive]}>
                            {slot}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsFeedbackModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <Button
                title="Save"
                onPress={handleSubmitFeedback}
                loading={isSubmittingFeedback}
                style={{ flex: 1, marginLeft: 10 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 90,
  },

  // ══════════════════════════════════════════════════════════════════════
  // Header Section — identical pattern to LeadsScreen / PropertiesScreen
  // ══════════════════════════════════════════════════════════════════════
  headerSection: {
    paddingBottom: 12,
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleWithBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIconButton: {
    marginRight: 10,
    padding: 4,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },

  // Search & Filter Row — matching PropertiesScreen
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchBoxContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearSearchText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  filterIconButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#132B45',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    shadowColor: '#132B45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  filterIconButtonActive: {
    backgroundColor: '#0D9488',
    shadowColor: '#0D9488',
  },
  filterActiveDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  // Filter Pills — rounded capsule style matching Leads/Properties
  filtersScrollContent: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
    marginRight: 6,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterCountTextActive: {
    color: '#FFFFFF',
  },

  // ══════════════════════════════════════════════════════════════════════
  // Visit Card
  // ══════════════════════════════════════════════════════════════════════
  visitCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },

  // Row 1: Time + Visitor + Quick Contact
  cardRow1: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  timeCapsule: {
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    marginRight: 10,
    minWidth: 58,
  },
  timeCapsuleTime: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0D9488',
  },
  timeCapsuleDate: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  visitorCol: {
    flex: 1,
  },
  visitorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  visitorName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  visitorSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  visitCode: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  visitorPhone: {
    fontSize: 12,
    color: '#64748B',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 6,
  },
  quickBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Row 2: Property Strip
  propertyStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    gap: 6,
    marginBottom: 8,
  },
  propertyStripTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  propertyStripLocation: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 1,
  },

  // Row 3: Meta
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingBottom: 4,
  },
  agentText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '500',
    flexShrink: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  ratingStar: {
    color: '#F59E0B',
    fontSize: 12,
  },
  ratingVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  priceTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D9488',
  },

  // Feedback quote
  feedbackBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#0D9488',
    marginTop: 4,
    marginBottom: 4,
  },
  feedbackText: {
    fontSize: 12,
    color: '#334155',
    fontStyle: 'italic',
    lineHeight: 16,
  },
  followUpTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    marginTop: 3,
  },

  // Row 4: Action strip
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 4,
  },
  actionConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
  },
  actionConfirmText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
  },
  actionPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 8,
    paddingVertical: 7,
    gap: 4,
  },
  actionPrimaryText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D9488',
  },
  actionEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 4,
  },
  actionEditText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  actionDelete: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ══════════════════════════════════════════════════════════════════════
  // Empty / Loading States
  // ══════════════════════════════════════════════════════════════════════
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    maxWidth: 280,
  },
  emptyAddBtn: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 12,
  },

  // ══════════════════════════════════════════════════════════════════════
  // Floating Action Button
  // ══════════════════════════════════════════════════════════════════════
  fab: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 28 : 20,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D9488',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    gap: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  // ══════════════════════════════════════════════════════════════════════
  // Modals (bottom sheet style)
  // ══════════════════════════════════════════════════════════════════════
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '700',
  },
  modalFormScroll: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },

  // Form fields
  formSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  pickerChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
    maxWidth: 160,
  },
  pickerChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  pickerChipTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerChipTitleActive: {
    color: '#FFFFFF',
  },
  pickerChipSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  pickerChipSubActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  noDataHint: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
    marginBottom: 6,
  },
  fieldError: {
    fontSize: 11,
    color: '#DC2626',
    marginBottom: 4,
  },
  presetsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  presetChipTextActive: {
    color: '#FFFFFF',
  },

  // Star Rating
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  starBtn: {
    padding: 4,
  },
  starIcon: {
    fontSize: 28,
    color: '#CBD5E1',
  },
  starIconOn: {
    color: '#F59E0B',
  },
  starLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
    marginLeft: 6,
  },
  textArea: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: 10,
  },

  // ── Time Filter Active Indicator Strip ──
  activeTimeFilterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  activeTimeFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  activeTimeFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
  activeTimeFilterCount: {
    fontSize: 11,
    color: '#14B8A6',
    fontWeight: '600',
  },
  clearTimeFilterBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#CCFBF1',
  },
  clearTimeFilterText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F766E',
  },
  emptyResetTimeBtn: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#0D9488',
    borderRadius: 8,
  },
  emptyResetTimeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ── Interactive Time Picker Styles ──
  timeTargetCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  timeTargetCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  timeTargetCardActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  timeTargetLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  timeTargetLabelActive: {
    color: '#0D9488',
  },
  timeTargetValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  timeTargetValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeTargetValueActive: {
    color: '#0D9488',
  },
  pickerPanel: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  digitalClockDisplay: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  digitalClockSub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  digitalClockNumbersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  digitalClockText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1.5,
  },
  digitalClockMeridiemBadge: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  digitalClockMeridiemText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  pickerSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 8,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  hoursContainer: {
    marginBottom: 14,
  },
  hoursRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  hourBtn: {
    flex: 1,
    height: 42,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourBtnActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  hourBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  hourBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  minutesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  minuteBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  minuteBtnActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  minuteBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  minuteBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  meridiemRow: {
    flexDirection: 'row',
    gap: 8,
  },
  meridiemBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meridiemBtnActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  meridiemBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  meridiemBtnTextActive: {
    color: '#FFFFFF',
  },
});

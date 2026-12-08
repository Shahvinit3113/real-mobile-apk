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
  Alert,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView } from '../../../components/common';
import { colors } from '../../../theme';
import {
  IFollowUpItem,
  ICreateFollowUpPayload,
  IUpdateFollowUpPayload,
  ICompleteFollowUpPayload,
} from '../../followups/interfaces/followup.interface';
import { followUpService } from '../../followups/services/followup.service';
import { leadService } from '../../leads/services/lead.service';
import { propertyService } from '../../properties/services/property.service';
import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { IPropertyItem } from '../../properties/interfaces/property.interface';
import { AssignedUserPicker } from '../components/AssignedUserPicker';

// ─── Types & Helpers ────────────────────────────────────────────────────────

interface FollowUpsScreenProps {
  onBack?: () => void;
  initialLeadUid?: string;
}

type FilterTab = 'today' | 'overdue' | 'upcoming' | 'completed' | 'all';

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

function friendlyDueDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const diff = d.getTime() - today.getTime();
  const dayMs = 86400000;
  if (diff === 0) return 'Today';
  if (diff === dayMs) return 'Tomorrow';
  if (diff === -dayMs) return 'Yesterday';
  if (diff < -dayMs) {
    const daysAgo = Math.round(Math.abs(diff) / dayMs);
    return `${daysAgo}d overdue`;
  }
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

function getLocalDateString(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const PRIORITY_MAP: Record<string, { bg: string; text: string; border: string; label: string }> = {
  urgent: { bg: '#FEF2F2', text: '#DC2626', border: '#FECACA', label: '🔴 URGENT' },
  high:   { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A', label: '🟠 HIGH' },
  medium: { bg: '#F0FDFA', text: '#0D9488', border: '#CCFBF1', label: '🟢 MEDIUM' },
  low:    { bg: '#F1F5F9', text: '#64748B', border: '#E2E8F0', label: '❄️ LOW' },
};

function getPriorityBadge(priority: string) {
  return PRIORITY_MAP[(priority || '').toLowerCase()] || PRIORITY_MAP.medium;
}

const TYPE_MAP: Record<string, { icon: string; label: string; color: string }> = {
  call:         { icon: 'phone', label: 'Call', color: '#10B981' },
  whatsapp:     { icon: 'whatsapp', label: 'WhatsApp', color: '#22C55E' },
  meeting:      { icon: 'users', label: 'Meeting', color: '#6366F1' },
  document:     { icon: 'box', label: 'Document', color: '#3B82F6' },
  visit_review: { icon: 'home', label: 'Visit Review', color: '#0D9488' },
  other:        { icon: 'clock', label: 'Task', color: '#64748B' },
};

function getTypeMeta(type: string) {
  return TYPE_MAP[(type || '').toLowerCase()] || TYPE_MAP.call;
}

// ─── Component ──────────────────────────────────────────────────────────────

export const FollowUpsScreen: React.FC<FollowUpsScreenProps> = ({ onBack, initialLeadUid }) => {
  // ── Data ──
  const [tasks, setTasks] = useState<IFollowUpItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState<string>('');
  const [tabCounts, setTabCounts] = useState({ all: 0, today: 0, overdue: 0, upcoming: 0, completed: 0 });

  // ── Pickers Data ──
  const [leadsList, setLeadsList] = useState<ILeadItem[]>([]);
  const [propertiesList, setPropertiesList] = useState<IPropertyItem[]>([]);

  // ── Searchable Pickers Modals ──
  const [isLeadPickerVisible, setIsLeadPickerVisible] = useState<boolean>(false);
  const [leadPickerSearch, setLeadPickerSearch] = useState<string>('');

  const [isPropertyPickerVisible, setIsPropertyPickerVisible] = useState<boolean>(false);
  const [propertyPickerSearch, setPropertyPickerSearch] = useState<string>('');

  // ── Create Modal ──
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState<ICreateFollowUpPayload>({
    leadUid: initialLeadUid || '',
    propertyUid: null,
    title: '',
    type: 'call',
    priority: 'high',
    dueDate: getLocalDateString(0),
    dueTime: '02:00 PM',
    assignedAgentName: '',
    notes: '',
  });
  const [isSubmittingCreate, setIsSubmittingCreate] = useState<boolean>(false);
  const [hasAttemptedCreate, setHasAttemptedCreate] = useState<boolean>(false);

  // ── Complete / Outcome Modal ──
  const [isCompleteModalVisible, setIsCompleteModalVisible] = useState<boolean>(false);
  const [taskToComplete, setTaskToComplete] = useState<IFollowUpItem | null>(null);
  const [completeOutcome, setCompleteOutcome] = useState<string>('');
  const [isSubmittingComplete, setIsSubmittingComplete] = useState<boolean>(false);

  // ── Reschedule Modal ──
  const [isRescheduleModalVisible, setIsRescheduleModalVisible] = useState<boolean>(false);
  const [taskToReschedule, setTaskToReschedule] = useState<IFollowUpItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleTime, setRescheduleTime] = useState<string>('');
  const [rescheduleNotes, setRescheduleNotes] = useState<string>('');
  const [isSubmittingReschedule, setIsSubmittingReschedule] = useState<boolean>(false);

  // ── Selected Entity Memos & Search Filters ──
  const selectedLead = useMemo(() => {
    return leadsList.find(l => l.uid === createForm.leadUid) || null;
  }, [leadsList, createForm.leadUid]);

  const selectedProperty = useMemo(() => {
    return propertiesList.find(p => p.uid === createForm.propertyUid) || null;
  }, [propertiesList, createForm.propertyUid]);

  const filteredLeadsForPicker = useMemo(() => {
    if (!leadPickerSearch.trim()) return leadsList;
    const q = leadPickerSearch.toLowerCase().trim();
    return leadsList.filter(l => {
      const name = (l.name || '').toLowerCase();
      const phone = (l.phone || '').toLowerCase();
      const email = (l.email || '').toLowerCase();
      const code = (l.leadCode || '').toLowerCase();
      const loc = (l.preferredLocality || l.preferredCity || '').toLowerCase();
      const stage = (l.stage || '').toLowerCase();
      return (
        name.includes(q) ||
        phone.includes(q) ||
        email.includes(q) ||
        code.includes(q) ||
        loc.includes(q) ||
        stage.includes(q)
      );
    });
  }, [leadsList, leadPickerSearch]);

  const filteredPropertiesForPicker = useMemo(() => {
    if (!propertyPickerSearch.trim()) return propertiesList;
    const q = propertyPickerSearch.toLowerCase().trim();
    return propertiesList.filter(p => {
      const title = (p.title || '').toLowerCase();
      const bhk = (p.bhk || '').toLowerCase();
      const loc = (p.locality || '').toLowerCase();
      const city = (p.city || '').toLowerCase();
      const code = (p.propertyCode || '').toLowerCase();
      const cat = (p.propertyCategory || '').toLowerCase();
      return (
        title.includes(q) ||
        bhk.includes(q) ||
        loc.includes(q) ||
        city.includes(q) ||
        code.includes(q) ||
        cat.includes(q)
      );
    });
  }, [propertiesList, propertyPickerSearch]);

  // ── Fetch Follow-ups ──

  // ── Fetch Follow-ups ──

  const fetchFollowUps = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setIsRefreshing(true);
      else setIsLoading(true);

      const res = await followUpService.listFollowUps({
        filter: activeTab,
        leadUid: initialLeadUid || undefined,
        search: search.trim() || undefined,
        limit: 100,
      });

      setTasks(res.data);
      if (res.counts) setTabCounts(res.counts);
    } catch (err: any) {
      console.error('Error fetching follow-ups:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTab, search, initialLeadUid]);

  useEffect(() => {
    fetchFollowUps();
  }, [fetchFollowUps]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isLeadPickerVisible) {
        setIsLeadPickerVisible(false);
        return true;
      }
      if (isPropertyPickerVisible) {
        setIsPropertyPickerVisible(false);
        return true;
      }
      if (isCompleteModalVisible) {
        setIsCompleteModalVisible(false);
        return true;
      }
      if (isRescheduleModalVisible) {
        setIsRescheduleModalVisible(false);
        return true;
      }
      if (isCreateModalVisible) {
        setIsCreateModalVisible(false);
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
  }, [
    isLeadPickerVisible,
    isPropertyPickerVisible,
    isCompleteModalVisible,
    isRescheduleModalVisible,
    isCreateModalVisible,
    onBack,
  ]);

  // Load pickers for create modal
  const loadPickerData = useCallback(async () => {
    try {
      const [leadsResult, propsResult] = await Promise.allSettled([
        leadService.listLeads({ limit: 100 }),
        propertyService.listProperties({ limit: 100 }),
      ]);

      if (leadsResult.status === 'fulfilled') {
        setLeadsList(leadsResult.value?.data || []);
      } else {
        console.warn('Could not load leads for picker:', leadsResult.reason?.message || leadsResult.reason);
      }

      if (propsResult.status === 'fulfilled') {
        setPropertiesList(propsResult.value?.data || []);
      } else {
        console.warn('Could not load properties for picker:', propsResult.reason?.message || propsResult.reason);
      }
    } catch (e) {
      console.error('Error loading picker options for follow-ups:', e);
    }
  }, []);

  useEffect(() => {
    loadPickerData();
  }, [loadPickerData]);

  // ── Communication Actions ──

  const handleCall = (phone?: string) => {
    if (!phone) {
      Alert.alert('No Phone', 'No contact phone available for this lead.');
      return;
    }
    const clean = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${clean}`).catch(err => console.error('Call error:', err));
  };

  const handleWhatsApp = (phone?: string, clientName?: string) => {
    if (!phone) {
      Alert.alert('No Phone', 'No contact phone available for this lead.');
      return;
    }
    const clean = phone.replace(/[^0-9]/g, '');
    const greeting = encodeURIComponent(`Hi ${clientName || 'there'}, following up regarding your property requirement.`);
    Linking.openURL(`https://wa.me/${clean}?text=${greeting}`).catch(err =>
      console.error('WhatsApp error:', err)
    );
  };

  // ── Create Handlers ──

  const handleOpenCreate = () => {
    const initLead = initialLeadUid
      ? leadsList.find(l => l.uid === initialLeadUid)
      : null;

    setCreateForm({
      leadUid: initialLeadUid || '',
      propertyUid: null,
      title: '',
      type: 'call',
      priority: 'high',
      dueDate: getLocalDateString(0),
      dueTime: '02:00 PM',
      assignedAgentName: initLead?.assignedAgentName || '',
      notes: '',
    });
    setLeadPickerSearch('');
    setPropertyPickerSearch('');
    setHasAttemptedCreate(false);
    setIsCreateModalVisible(true);
  };

  const handleSubmitCreate = async () => {
    setHasAttemptedCreate(true);
    if (!createForm.leadUid) {
      Alert.alert('Select Client', 'Please choose a client/lead for this follow-up.');
      return;
    }
    if (!createForm.title.trim()) {
      Alert.alert('Task Title', 'Please enter a task title or action description.');
      return;
    }
    if (!createForm.dueDate) {
      Alert.alert('Due Date', 'Please provide a due date.');
      return;
    }

    try {
      setIsSubmittingCreate(true);
      await followUpService.createFollowUp({
        leadUid: createForm.leadUid,
        propertyUid: createForm.propertyUid || null,
        title: createForm.title.trim(),
        type: createForm.type || 'call',
        priority: createForm.priority || 'medium',
        dueDate: createForm.dueDate,
        dueTime: createForm.dueTime || '11:00 AM',
        assignedAgentUid: createForm.assignedAgentUid || undefined,
        assignedAgentName: createForm.assignedAgentName?.trim() || undefined,
        notes: createForm.notes?.trim() || undefined,
      });

      setIsCreateModalVisible(false);
      const todayStr = getLocalDateString(0);
      const targetTab: FilterTab =
        createForm.dueDate > todayStr
          ? 'upcoming'
          : createForm.dueDate < todayStr
          ? 'overdue'
          : 'today';

      if (activeTab !== 'all' && activeTab !== targetTab) {
        setActiveTab(targetTab);
      } else {
        fetchFollowUps();
      }
      Alert.alert('Follow-up Scheduled', 'Follow-up task scheduled and synced to client profile.');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Could not create follow-up.');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  // ── Complete Handlers ──

  const handleOpenComplete = (item: IFollowUpItem) => {
    setTaskToComplete(item);
    setCompleteOutcome('Spoke with client, requested updated quote');
    setIsCompleteModalVisible(true);
  };

  const handleSubmitComplete = async () => {
    if (!taskToComplete) return;
    try {
      setIsSubmittingComplete(true);
      await followUpService.completeFollowUp(taskToComplete.uid, {
        outcome: completeOutcome.trim() || 'Completed',
        logToLeadHistory: true,
      });
      setIsCompleteModalVisible(false);
      fetchFollowUps();
      Alert.alert('Task Completed! 🎉', 'Marked completed and logged to client interaction history.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to complete task.');
    } finally {
      setIsSubmittingComplete(false);
    }
  };

  // ── Reschedule Handlers ──

  const handleOpenReschedule = (item: IFollowUpItem) => {
    setTaskToReschedule(item);
    setRescheduleDate(getLocalDateString(1));
    setRescheduleTime(item.dueTime || '11:00 AM');
    setRescheduleNotes(item.notes || '');
    setIsRescheduleModalVisible(true);
  };

  const handleSubmitReschedule = async () => {
    if (!taskToReschedule) return;
    try {
      setIsSubmittingReschedule(true);
      await followUpService.updateFollowUp(taskToReschedule.uid, {
        dueDate: rescheduleDate,
        dueTime: rescheduleTime,
        notes: rescheduleNotes.trim() || undefined,
        status: 'pending',
      });
      setIsRescheduleModalVisible(false);
      fetchFollowUps();
      Alert.alert('Rescheduled', 'Follow-up task has been rescheduled.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to reschedule task.');
    } finally {
      setIsSubmittingReschedule(false);
    }
  };

  // ── Delete Handler ──

  const handleDelete = (item: IFollowUpItem) => {
    Alert.alert(
      'Delete Follow-up',
      `Delete task "${item.title}" for ${item.leadName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await followUpService.deleteFollowUp(item.uid);
              fetchFollowUps();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to delete follow-up.');
            }
          },
        },
      ]
    );
  };

  // ── Filter Tabs Config ──

  const FILTER_TABS: Array<{ key: FilterTab; label: string; count: number; isWarning?: boolean }> = [
    { key: 'today', label: 'Today', count: tabCounts.today },
    { key: 'overdue', label: 'Overdue', count: tabCounts.overdue, isWarning: tabCounts.overdue > 0 },
    { key: 'upcoming', label: 'Upcoming', count: tabCounts.upcoming },
    { key: 'completed', label: 'Completed', count: tabCounts.completed },
    { key: 'all', label: 'All', count: tabCounts.all },
  ];

  return (
    <View style={styles.container}>
      <FlatList
        data={tasks}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchFollowUps(true)}
            tintColor={colors.primary}
          />
        }

        // ═══════════════════════════════════════════════════════════════════
        // ListHeaderComponent — unified with Leads & Visits pattern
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
                <Text style={styles.screenTitle}>Follow-ups</Text>
              </View>

              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() =>
                  Alert.alert(
                    'Follow-ups Summary',
                    `Today: ${tabCounts.today}\nOverdue: ${tabCounts.overdue}\nUpcoming: ${tabCounts.upcoming}\nCompleted: ${tabCounts.completed}\nTotal: ${tabCounts.all}`
                  )
                }
              >
                <Icon name="bell" size={20} color="#0F172A" />
                {(tabCounts.today > 0 || tabCounts.overdue > 0) && (
                  <View style={[styles.bellBadgeDot, tabCounts.overdue > 0 && { backgroundColor: '#DC2626' }]} />
                )}
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search client, phone, task description..."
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
            </View>

            {/* Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersScrollContent}
            >
              {FILTER_TABS.map(f => {
                const isSelected = activeTab === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.filterPill,
                      isSelected && styles.filterPillActive,
                      f.isWarning && !isSelected && styles.filterPillWarning,
                    ]}
                    onPress={() => setActiveTab(f.key)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        isSelected && styles.filterPillTextActive,
                        f.isWarning && !isSelected && styles.filterPillTextWarning,
                      ]}
                    >
                      {f.label}
                    </Text>
                    <View
                      style={[
                        styles.filterCountBadge,
                        isSelected && styles.filterCountBadgeActive,
                        f.isWarning && !isSelected && styles.filterCountBadgeWarning,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterCountText,
                          isSelected && styles.filterCountTextActive,
                          f.isWarning && !isSelected && styles.filterCountTextWarning,
                        ]}
                      >
                        {f.count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }

        // ═══════════════════════════════════════════════════════════════════
        // Task Item Card
        // ═══════════════════════════════════════════════════════════════════
        renderItem={({ item }) => {
          const priorityBadge = getPriorityBadge(item.priority);
          const typeMeta = getTypeMeta(item.type);
          const isCompleted = item.status === 'completed';
          const isOverdue = item.isOverdue && !isCompleted;
          const dueLabel = friendlyDueDate(item.dueDate);

          return (
            <View style={[styles.taskCard, isCompleted && styles.taskCardCompleted]}>
              {/* Row 1: Priority + Channel + Due Time Badge */}
              <View style={styles.cardHeaderRow}>
                <View style={styles.headerLeftTags}>
                  <View
                    style={[
                      styles.priorityPill,
                      { backgroundColor: priorityBadge.bg, borderColor: priorityBadge.border },
                    ]}
                  >
                    <Text style={[styles.priorityPillText, { color: priorityBadge.text }]}>
                      {priorityBadge.label}
                    </Text>
                  </View>

                  <View style={styles.channelBadge}>
                    <Icon name={typeMeta.icon} size={12} color={typeMeta.color} />
                    <Text style={[styles.channelBadgeText, { color: typeMeta.color }]}>
                      {typeMeta.label}
                    </Text>
                  </View>
                </View>

                {/* Due Time Badge */}
                <View
                  style={[
                    styles.dueBadge,
                    isOverdue && styles.dueBadgeOverdue,
                    isCompleted && styles.dueBadgeCompleted,
                  ]}
                >
                  <Icon
                    name="clock"
                    size={11}
                    color={isCompleted ? '#15803D' : isOverdue ? '#DC2626' : '#0D9488'}
                  />
                  <Text
                    style={[
                      styles.dueBadgeText,
                      isOverdue && styles.dueBadgeTextOverdue,
                      isCompleted && styles.dueBadgeTextCompleted,
                    ]}
                  >
                    {isCompleted ? 'Done' : `${dueLabel} · ${item.dueTime}`}
                  </Text>
                </View>
              </View>

              {/* Row 2: Client Info & Direct Contact Actions */}
              <View style={styles.clientRow}>
                <View style={styles.clientAvatar}>
                  <Text style={styles.clientAvatarText}>
                    {(item.leadName || 'C').charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.clientNameText} numberOfLines={1}>
                    {item.leadName}
                  </Text>
                  <Text style={styles.clientPhoneText}>
                    {item.leadPhone || 'No phone'}
                    {item.leadStage ? ` · ${(item.leadStage).toUpperCase()}` : ''}
                  </Text>
                </View>

                {/* Direct 1-tap Actions */}
                {item.leadPhone ? (
                  <View style={styles.contactIconsGroup}>
                    <TouchableOpacity
                      style={styles.contactCallBtn}
                      onPress={() => handleCall(item.leadPhone)}
                      activeOpacity={0.7}
                    >
                      <Icon name="phone" size={13} color="#15803D" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.contactWaBtn}
                      onPress={() => handleWhatsApp(item.leadPhone, item.leadName)}
                      activeOpacity={0.7}
                    >
                      <Icon name="whatsapp" size={13} color="#16A34A" />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>

              {/* Row 3: Task Description */}
              <View style={styles.taskTitleBox}>
                <Text
                  style={[styles.taskTitleText, isCompleted && styles.taskTitleCompleted]}
                  numberOfLines={3}
                >
                  {item.title}
                </Text>
              </View>

              {/* Row 4: Linked Property & Agent info (if available) */}
              {(item.propertyTitle || item.assignedAgentName || item.notes) && (
                <View style={styles.metaRow}>
                  {item.propertyTitle && (
                    <View style={styles.propertyMetaPill}>
                      <Icon name="home" size={12} color="#0D9488" />
                      <Text style={styles.propertyMetaText} numberOfLines={1}>
                        {item.propertyTitle}{item.propertyBhk ? ` (${item.propertyBhk})` : ''}
                      </Text>
                    </View>
                  )}
                  {item.assignedAgentName && (
                    <Text style={styles.agentMetaText} numberOfLines={1}>
                      👤 {item.assignedAgentName}
                    </Text>
                  )}
                </View>
              )}

              {/* Row 5: Completed Outcome Quote */}
              {isCompleted && item.outcome ? (
                <View style={styles.outcomeBox}>
                  <Text style={styles.outcomeLabel}>✓ Outcome:</Text>
                  <Text style={styles.outcomeText} numberOfLines={2}>
                    "{item.outcome}"
                  </Text>
                </View>
              ) : null}

              {/* Row 6: Action Strip */}
              <View style={styles.cardActions}>
                {!isCompleted ? (
                  <TouchableOpacity
                    style={styles.actionCompleteBtn}
                    activeOpacity={0.7}
                    onPress={() => handleOpenComplete(item)}
                  >
                    <Icon name="check" size={13} color="#FFFFFF" />
                    <Text style={styles.actionCompleteBtnText}>Mark Done</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.completedTag}>
                    <Icon name="check" size={12} color="#15803D" />
                    <Text style={styles.completedTagText}>Completed</Text>
                  </View>
                )}

                {!isCompleted && (
                  <TouchableOpacity
                    style={styles.actionRescheduleBtn}
                    activeOpacity={0.7}
                    onPress={() => handleOpenReschedule(item)}
                  >
                    <Icon name="clock" size={12} color="#2563EB" />
                    <Text style={styles.actionRescheduleBtnText}>Reschedule</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.actionDeleteBtn}
                  activeOpacity={0.7}
                  onPress={() => handleDelete(item)}
                >
                  <Icon name="trash" size={13} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}

        // ═══════════════════════════════════════════════════════════════════
        // Empty State
        // ═══════════════════════════════════════════════════════════════════
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.loadingText}>Loading follow-up tasks...</Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Icon name="follow-ups" size={32} color="#0D9488" />
              </View>
              <Text style={styles.emptyTitle}>
                {search ? 'No tasks found' : 'All Follow-ups Completed! 🎉'}
              </Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No task matches your search query.'
                  : 'You are all caught up on call and meeting reminders. Schedule a new task to stay proactive.'}
              </Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={handleOpenCreate}>
                <Icon name="plus" size={15} color="#FFFFFF" />
                <Text style={styles.emptyAddBtnText}>Schedule New Task</Text>
              </TouchableOpacity>
            </View>
          )
        }
      />

      {/* ════════════════════════════════════════════════════════════════════
          Floating Action Button — matches Design System FAB pattern
      ════════════════════════════════════════════════════════════════════ */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={handleOpenCreate}
      >
        <Icon name="plus" size={18} color="#FFFFFF" />
        <Text style={styles.fabText}>Add Task</Text>
      </TouchableOpacity>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: CREATE / SCHEDULE FOLLOW-UP
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isCreateModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsCreateModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Schedule Follow-up</Text>
                <Text style={styles.modalSubtitle}>Create client call or task reminder</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsCreateModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              style={styles.modalFormScroll}
              keyboardShouldPersistTaps="handled"
            >
              {/* Select Client / Lead */}
              <View style={styles.formSectionHeaderRow}>
                <Text style={styles.formSectionLabel}>CLIENT / LEAD *</Text>
                {selectedLead && (
                  <TouchableOpacity
                    onPress={() => {
                      setLeadPickerSearch('');
                      setIsLeadPickerVisible(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.formSectionChangeLink}>Change</Text>
                  </TouchableOpacity>
                )}
              </View>

              {selectedLead ? (
                <TouchableOpacity
                  style={styles.selectedLeadCard}
                  onPress={() => {
                    setLeadPickerSearch('');
                    setIsLeadPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.selectedLeadAvatar}>
                    <Text style={styles.selectedLeadAvatarText}>
                      {(selectedLead.name || 'C').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.selectedLeadTopRow}>
                      <Text style={styles.selectedLeadName} numberOfLines={1}>
                        {selectedLead.name}
                      </Text>
                      {selectedLead.stage && (
                        <View style={styles.stageTagSmall}>
                          <Text style={styles.stageTagSmallText}>
                            {selectedLead.stage.toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.selectedLeadPhone}>
                      {selectedLead.phone || 'No phone'}
                      {selectedLead.email ? ` · ${selectedLead.email}` : ''}
                    </Text>
                    {(selectedLead.bhkPreference || selectedLead.preferredLocality || selectedLead.preferredCity) && (
                      <Text style={styles.selectedLeadPref} numberOfLines={1}>
                        Pref: {[selectedLead.bhkPreference, selectedLead.preferredLocality || selectedLead.preferredCity].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                  </View>
                  <View style={styles.selectedCardArrow}>
                    <Icon name="chevron-right" size={14} color="#0D9488" />
                  </View>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.pickerTriggerEmpty,
                    hasAttemptedCreate && !createForm.leadUid && styles.pickerTriggerError,
                  ]}
                  onPress={() => {
                    setLeadPickerSearch('');
                    setIsLeadPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.pickerTriggerIconWrap}>
                    <Icon name="search" size={16} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTriggerEmptyTitle}>Search & Select Client</Text>
                    <Text style={styles.pickerTriggerEmptySub}>
                      {leadsList.length > 0
                        ? `Choose from ${leadsList.length} clients in system`
                        : 'Tap to search client list'}
                    </Text>
                  </View>
                  <View style={styles.selectArrowWrap}>
                    <Icon name="chevron-right" size={16} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              )}
              {hasAttemptedCreate && !createForm.leadUid && (
                <Text style={styles.fieldError}>Please select a client</Text>
              )}

              {/* Task Title & Quick Presets */}
              <Text style={styles.formSectionLabel}>TASK TITLE / ACTION *</Text>
              <View style={styles.quickPresetsWrap}>
                {[
                  'Call to discuss budget & options',
                  'Send project brochure & pricing',
                  'Confirm token deposit terms',
                  'Follow-up post site visit',
                  'Review loan pre-approval',
                ].map(preset => (
                  <TouchableOpacity
                    key={preset}
                    style={styles.quickPresetChip}
                    onPress={() => setCreateForm(prev => ({ ...prev, title: preset }))}
                  >
                    <Text style={styles.quickPresetText}>+ {preset}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Call to finalize payment terms"
                placeholderTextColor="#94A3B8"
                value={createForm.title}
                onChangeText={t => setCreateForm(prev => ({ ...prev, title: t }))}
              />
              {hasAttemptedCreate && !createForm.title.trim() && (
                <Text style={styles.fieldError}>Please enter a task title</Text>
              )}

              {/* Channel / Type Selector */}
              <Text style={styles.formSectionLabel}>COMMUNICATION TYPE</Text>
              <View style={styles.channelRow}>
                {[
                  { key: 'call', label: 'Call', icon: 'phone' },
                  { key: 'whatsapp', label: 'WhatsApp', icon: 'whatsapp' },
                  { key: 'meeting', label: 'Meeting', icon: 'users' },
                  { key: 'document', label: 'Document', icon: 'box' },
                ].map(c => {
                  const isSelected = createForm.type === c.key;
                  return (
                    <TouchableOpacity
                      key={c.key}
                      style={[styles.channelChip, isSelected && styles.channelChipActive]}
                      onPress={() => setCreateForm(prev => ({ ...prev, type: c.key }))}
                    >
                      <Icon name={c.icon} size={14} color={isSelected ? '#FFFFFF' : '#475569'} />
                      <Text style={[styles.channelChipText, isSelected && styles.channelChipTextActive]}>
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Priority Selector */}
              <Text style={styles.formSectionLabel}>PRIORITY LEVEL</Text>
              <View style={styles.channelRow}>
                {[
                  { key: 'urgent', label: 'Urgent', color: '#DC2626' },
                  { key: 'high', label: 'High', color: '#D97706' },
                  { key: 'medium', label: 'Medium', color: '#0D9488' },
                  { key: 'low', label: 'Low', color: '#64748B' },
                ].map(p => {
                  const isSelected = createForm.priority === p.key;
                  return (
                    <TouchableOpacity
                      key={p.key}
                      style={[styles.prioritySelectChip, isSelected && { backgroundColor: p.color, borderColor: p.color }]}
                      onPress={() => setCreateForm(prev => ({ ...prev, priority: p.key }))}
                    >
                      <Text style={[styles.prioritySelectText, isSelected && { color: '#FFFFFF', fontWeight: '800' }]}>
                        {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Due Date & Time */}
              <Text style={styles.formSectionLabel}>DUE DATE & TIME *</Text>
              <View style={styles.quickPresetsWrap}>
                {[
                  { label: 'Today 2 PM', d: getLocalDateString(0), t: '02:00 PM' },
                  { label: 'Today 5 PM', d: getLocalDateString(0), t: '05:00 PM' },
                  { label: 'Tomorrow 11 AM', d: getLocalDateString(1), t: '11:00 AM' },
                  { label: 'In 2 Days', d: getLocalDateString(2), t: '11:00 AM' },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.label}
                    style={styles.quickPresetChip}
                    onPress={() => setCreateForm(prev => ({ ...prev, dueDate: opt.d, dueTime: opt.t }))}
                  >
                    <Text style={styles.quickPresetText}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.dateTimeInputRow}>
                <TextInput
                  style={[styles.formInput, { flex: 1 }]}
                  placeholder="2026-10-21"
                  placeholderTextColor="#94A3B8"
                  value={createForm.dueDate}
                  onChangeText={d => setCreateForm(prev => ({ ...prev, dueDate: d }))}
                />
                <TextInput
                  style={[styles.formInput, { width: 120 }]}
                  placeholder="02:00 PM"
                  placeholderTextColor="#94A3B8"
                  value={createForm.dueTime}
                  onChangeText={t => setCreateForm(prev => ({ ...prev, dueTime: t }))}
                />
              </View>

              {/* Optional Property Link */}
              <View style={styles.formSectionHeaderRow}>
                <Text style={styles.formSectionLabel}>LINK TO PROPERTY (OPTIONAL)</Text>
                {selectedProperty && (
                  <TouchableOpacity
                    onPress={() => {
                      setPropertyPickerSearch('');
                      setIsPropertyPickerVisible(true);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.formSectionChangeLink}>Change</Text>
                  </TouchableOpacity>
                )}
              </View>

              {selectedProperty ? (
                <View style={styles.selectedPropertyCard}>
                  <View style={styles.selectedPropertyIconWrap}>
                    <Icon name="building" size={18} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1, marginRight: 6 }}>
                    <Text style={styles.selectedPropertyName} numberOfLines={1}>
                      {selectedProperty.title}
                    </Text>
                    <Text style={styles.selectedPropertySub} numberOfLines={1}>
                      {[selectedProperty.bhk, selectedProperty.locality, selectedProperty.city].filter(Boolean).join(' · ')}
                    </Text>
                    {selectedProperty.price ? (
                      <Text style={styles.selectedPropertyPrice}>
                        {formatPriceINR(selectedProperty.price)}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.selectedPropertyActions}>
                    <TouchableOpacity
                      style={styles.propertyActionIconBtn}
                      onPress={() => {
                        setPropertyPickerSearch('');
                        setIsPropertyPickerVisible(true);
                      }}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Icon name="edit" size={14} color="#0D9488" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.propertyActionIconBtn, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}
                      onPress={() => setCreateForm(prev => ({ ...prev, propertyUid: null }))}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Icon name="x" size={14} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.pickerTriggerEmpty}
                  onPress={() => {
                    setPropertyPickerSearch('');
                    setIsPropertyPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.pickerTriggerIconWrap, { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' }]}>
                    <Icon name="building" size={16} color="#64748B" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTriggerEmptyTitle}>Link a Property (Optional)</Text>
                    <Text style={styles.pickerTriggerEmptySub}>
                      {propertiesList.length > 0
                        ? `Choose from ${propertiesList.length} properties in catalog`
                        : 'Tap to browse and link'}
                    </Text>
                  </View>
                  <View style={styles.selectArrowWrap}>
                    <Icon name="chevron-right" size={16} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              )}

              {/* Assigned Agent */}
              <AssignedUserPicker
                label="ASSIGNED AGENT"
                placeholder="Select agent or Self"
                selectedUid={createForm.assignedAgentUid}
                selectedName={createForm.assignedAgentName}
                onSelect={({ uid, name }) => {
                  setCreateForm(prev => ({
                    ...prev,
                    assignedAgentUid: uid,
                    assignedAgentName: name,
                  }));
                }}
                onClear={() => {
                  setCreateForm(prev => ({
                    ...prev,
                    assignedAgentUid: undefined,
                    assignedAgentName: '',
                  }));
                }}
              />
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsCreateModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingCreate && { opacity: 0.6 }]}
                onPress={handleSubmitCreate}
                disabled={isSubmittingCreate}
              >
                {isSubmittingCreate ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Create Follow-up</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: COMPLETE / RECORD OUTCOME
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isCompleteModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsCompleteModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Complete Follow-up</Text>
                <Text style={styles.modalSubtitle}>
                  {taskToComplete?.leadName} · {taskToComplete?.title}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsCompleteModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={styles.modalFormScroll}>
              <Text style={styles.formSectionLabel}>OUTCOME / RESOLUTION NOTES</Text>
              <View style={styles.quickPresetsWrap}>
                {[
                  'Spoke with client, confirmed next step',
                  'Sent property documents via WhatsApp',
                  'Scheduled second walkthrough',
                  'Client postponed to next week',
                  'Token amount discussed & agreed',
                ].map(note => (
                  <TouchableOpacity
                    key={note}
                    style={styles.quickPresetChip}
                    onPress={() => setCompleteOutcome(note)}
                  >
                    <Text style={styles.quickPresetText}>{note}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={[styles.formInput, { height: 85, textAlignVertical: 'top' }]}
                placeholder="e.g. Client requested callback"
                placeholderTextColor="#94A3B8"
                value={completeOutcome}
                onChangeText={setCompleteOutcome}
                multiline
                numberOfLines={3}
              />
              <Text style={styles.leadSyncTip}>
                ✓ This resolution will automatically be added to {taskToComplete?.leadName}'s contact history.
              </Text>
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsCompleteModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingComplete && { opacity: 0.6 }]}
                onPress={handleSubmitComplete}
                disabled={isSubmittingComplete}
              >
                {isSubmittingComplete ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Save & Complete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: RESCHEDULE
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
                <Text style={styles.modalTitle}>Reschedule Task</Text>
                <Text style={styles.modalSubtitle}>
                  {taskToReschedule?.leadName} · {taskToReschedule?.title}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsRescheduleModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={styles.modalFormScroll}>
              <Text style={styles.formSectionLabel}>NEW DATE (YYYY-MM-DD) *</Text>
              <View style={styles.quickPresetsWrap}>
                {[
                  { label: 'Tomorrow', d: getLocalDateString(1) },
                  { label: 'In 2 Days', d: getLocalDateString(2) },
                  { label: 'In 3 Days', d: getLocalDateString(3) },
                  { label: 'Next Week', d: getLocalDateString(7) },
                ].map(opt => (
                  <TouchableOpacity
                    key={opt.label}
                    style={styles.quickPresetChip}
                    onPress={() => setRescheduleDate(opt.d)}
                  >
                    <Text style={styles.quickPresetText}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.formInput}
                value={rescheduleDate}
                onChangeText={setRescheduleDate}
              />

              <Text style={styles.formSectionLabel}>NEW TIME</Text>
              <TextInput
                style={styles.formInput}
                value={rescheduleTime}
                onChangeText={setRescheduleTime}
              />

              <Text style={styles.formSectionLabel}>REASON / NOTES</Text>
              <TextInput
                style={[styles.formInput, { height: 75, textAlignVertical: 'top' }]}
                placeholder="Client requested callback on Friday..."
                placeholderTextColor="#94A3B8"
                value={rescheduleNotes}
                onChangeText={setRescheduleNotes}
                multiline
              />
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsRescheduleModalVisible(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, isSubmittingReschedule && { opacity: 0.6 }]}
                onPress={handleSubmitReschedule}
                disabled={isSubmittingReschedule}
              >
                {isSubmittingReschedule ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Save Reschedule</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: SEARCH & SELECT LEAD / CLIENT (SEARCHABLE PICKER)
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isLeadPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsLeadPickerVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.pickerModalOverlay}
        >
          <View style={styles.pickerModalContainer}>
            {/* Header */}
            <View style={styles.pickerModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pickerModalTitle}>Select Client / Lead</Text>
                <Text style={styles.pickerModalSubtitle}>
                  Showing {filteredLeadsForPicker.length} of {leadsList.length} clients
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsLeadPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Live Search Bar */}
            <View style={styles.pickerSearchContainer}>
              <Icon name="search" size={16} color="#0D9488" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.pickerSearchInput}
                placeholder="Search client name or phone..."
                placeholderTextColor="#94A3B8"
                value={leadPickerSearch}
                onChangeText={setLeadPickerSearch}
                autoCorrect={false}
              />
              {leadPickerSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setLeadPickerSearch('')}
                  style={styles.searchClearBtn}
                >
                  <Text style={styles.searchClearBtnText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Leads List */}
            <FlatList
              data={filteredLeadsForPicker}
              keyExtractor={item => item.uid}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerListContent}
              renderItem={({ item }) => {
                const isSelected = createForm.leadUid === item.uid;
                return (
                  <TouchableOpacity
                    style={[styles.leadPickerRow, isSelected && styles.leadPickerRowActive]}
                    onPress={() => {
                      setCreateForm(prev => ({
                        ...prev,
                        leadUid: item.uid,
                        assignedAgentName: prev.assignedAgentName || item.assignedAgentName || '',
                      }));
                      setIsLeadPickerVisible(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.leadPickerAvatar, isSelected && styles.leadPickerAvatarActive]}>
                      <Text style={[styles.leadPickerAvatarText, isSelected && styles.leadPickerAvatarTextActive]}>
                        {(item.name || 'C').charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.leadPickerNameRow}>
                        <Text style={[styles.leadPickerName, isSelected && styles.leadPickerNameActive]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {item.stage && (
                          <View style={styles.leadPickerStagePill}>
                            <Text style={styles.leadPickerStageText}>{item.stage.toUpperCase()}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.leadPickerPhone}>
                        {item.phone || 'No phone'}
                        {item.email ? ` · ${item.email}` : ''}
                      </Text>
                      {(item.bhkPreference || item.preferredLocality || item.preferredCity) && (
                        <Text style={styles.leadPickerPref} numberOfLines={1}>
                          {[item.bhkPreference, item.preferredLocality || item.preferredCity].filter(Boolean).join(' · ')}
                        </Text>
                      )}
                    </View>

                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.pickerEmptyWrap}>
                  <Icon name="search" size={28} color="#94A3B8" />
                  <Text style={styles.pickerEmptyTitle}>No clients found</Text>
                  <Text style={styles.pickerEmptySub}>
                    No client matches "{leadPickerSearch}"
                  </Text>
                  {leadPickerSearch.length > 0 && (
                    <TouchableOpacity
                      style={styles.pickerClearBtn}
                      onPress={() => setLeadPickerSearch('')}
                    >
                      <Text style={styles.pickerClearBtnText}>Clear Search</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: SEARCH & LINK PROPERTY (SEARCHABLE PICKER)
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isPropertyPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPropertyPickerVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.pickerModalOverlay}
        >
          <View style={styles.pickerModalContainer}>
            {/* Header */}
            <View style={styles.pickerModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pickerModalTitle}>Link Property</Text>
                <Text style={styles.pickerModalSubtitle}>
                  Showing {filteredPropertiesForPicker.length} of {propertiesList.length} properties
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsPropertyPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Live Search Bar */}
            <View style={styles.pickerSearchContainer}>
              <Icon name="search" size={16} color="#0D9488" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.pickerSearchInput}
                placeholder="Search property or location..."
                placeholderTextColor="#94A3B8"
                value={propertyPickerSearch}
                onChangeText={setPropertyPickerSearch}
                autoCorrect={false}
              />
              {propertyPickerSearch.length > 0 && (
                <TouchableOpacity
                  onPress={() => setPropertyPickerSearch('')}
                  style={styles.searchClearBtn}
                >
                  <Text style={styles.searchClearBtnText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* "None" Option Row */}
            <TouchableOpacity
              style={[
                styles.propertyPickerNoneRow,
                !createForm.propertyUid && styles.propertyPickerNoneRowActive,
              ]}
              onPress={() => {
                setCreateForm(prev => ({ ...prev, propertyUid: null }));
                setIsPropertyPickerVisible(false);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.propertyPickerNoneIcon}>
                <Text style={{ fontSize: 14 }}>🚫</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.propertyPickerNoneTitle, !createForm.propertyUid && styles.propertyPickerNoneTitleActive]}>
                  No Property Link (General Follow-up)
                </Text>
                <Text style={styles.propertyPickerNoneSub}>
                  Keep this task unattached to a specific unit
                </Text>
              </View>
              <View style={[styles.radioCircle, !createForm.propertyUid && styles.radioCircleActive]}>
                {!createForm.propertyUid && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>

            {/* Properties List */}
            <FlatList
              data={filteredPropertiesForPicker}
              keyExtractor={item => item.uid}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerListContent}
              renderItem={({ item }) => {
                const isSelected = createForm.propertyUid === item.uid;
                return (
                  <TouchableOpacity
                    style={[styles.propertyPickerRow, isSelected && styles.propertyPickerRowActive]}
                    onPress={() => {
                      setCreateForm(prev => ({ ...prev, propertyUid: item.uid }));
                      setIsPropertyPickerVisible(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.propertyPickerThumb, isSelected && styles.propertyPickerThumbActive]}>
                      <Icon name="building" size={16} color={isSelected ? '#0D9488' : '#64748B'} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.propertyPickerTitle, isSelected && styles.propertyPickerTitleActive]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.propertyPickerSub} numberOfLines={1}>
                        {[item.bhk, item.locality, item.city].filter(Boolean).join(' · ')}
                      </Text>
                      {item.price ? (
                        <View style={styles.propertyPickerPriceRow}>
                          <Text style={styles.propertyPickerPrice}>
                            {formatPriceINR(item.price)}
                          </Text>
                          {item.listingType && (
                            <Text style={styles.propertyPickerListingType}>
                              {item.listingType.toUpperCase()}
                            </Text>
                          )}
                        </View>
                      ) : null}
                    </View>

                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.pickerEmptyWrap}>
                  <Icon name="search" size={28} color="#94A3B8" />
                  <Text style={styles.pickerEmptyTitle}>No properties found</Text>
                  <Text style={styles.pickerEmptySub}>
                    No property matches "{propertyPickerSearch}"
                  </Text>
                  {propertyPickerSearch.length > 0 && (
                    <TouchableOpacity
                      style={styles.pickerClearBtn}
                      onPress={() => setPropertyPickerSearch('')}
                    >
                      <Text style={styles.pickerClearBtnText}>Clear Search</Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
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
    paddingBottom: 100,
  },

  /* Header Section */
  headerSection: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: '#F8FAFC',
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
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
    letterSpacing: -0.3,
  },
  bellButton: {
    position: 'relative',
    padding: 6,
    borderRadius: 8,
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0D9488',
  },

  /* Search */
  searchRow: {
    marginTop: 6,
    marginBottom: 10,
  },
  searchBoxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    marginLeft: 8,
    paddingVertical: 0,
  },
  clearSearchText: {
    fontSize: 14,
    color: '#94A3B8',
    paddingHorizontal: 6,
  },

  /* Filter Pills */
  filtersScrollContent: {
    flexDirection: 'row',
    paddingVertical: 2,
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  filterPillWarning: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterPillTextWarning: {
    color: '#DC2626',
    fontWeight: '700',
  },
  filterCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterCountBadgeWarning: {
    backgroundColor: '#FEE2E2',
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterCountTextActive: {
    color: '#FFFFFF',
  },
  filterCountTextWarning: {
    color: '#DC2626',
  },

  /* Task Card */
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  taskCardCompleted: {
    opacity: 0.75,
    backgroundColor: '#F8FAFC',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerLeftTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  priorityPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  channelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  channelBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dueBadgeOverdue: {
    backgroundColor: '#FEF2F2',
  },
  dueBadgeCompleted: {
    backgroundColor: '#DCFCE7',
  },
  dueBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  dueBadgeTextOverdue: {
    color: '#DC2626',
  },
  dueBadgeTextCompleted: {
    color: '#15803D',
  },

  /* Client Row */
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  clientAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  clientNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  clientPhoneText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  contactIconsGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  contactCallBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactWaBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Task Description */
  taskTitleBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  taskTitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 18,
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#64748B',
  },

  /* Meta Row */
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  propertyMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  propertyMetaText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0D9488',
    maxWidth: 180,
  },
  agentMetaText: {
    fontSize: 11,
    color: '#64748B',
  },

  /* Outcome Box */
  outcomeBox: {
    backgroundColor: '#DCFCE7',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
  outcomeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  outcomeText: {
    fontSize: 12,
    color: '#166534',
    fontStyle: 'italic',
    marginTop: 2,
  },

  /* Card Actions */
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionCompleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionCompleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  completedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  completedTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  actionRescheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionRescheduleBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  actionDeleteBtn: {
    marginLeft: 'auto',
    padding: 6,
  },

  /* Empty State */
  emptyContainer: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 12,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  emptyAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 10,
  },

  /* Floating Action Button */
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  fabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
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
    fontSize: 15,
    color: '#475569',
    fontWeight: '700',
  },
  modalFormScroll: {
    maxHeight: 450,
  },
  formSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#64748B',
    marginTop: 12,
    marginBottom: 6,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  dateTimeInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  pickerChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    maxWidth: 200,
  },
  pickerChipActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  pickerChipTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  pickerChipTitleActive: {
    color: '#0D9488',
  },
  pickerChipSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  pickerChipSubActive: {
    color: '#0F766E',
  },
  quickPresetsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  quickPresetChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickPresetText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  channelRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  channelChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 8,
  },
  channelChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  channelChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  channelChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  prioritySelectChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingVertical: 8,
  },
  prioritySelectText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  leadSyncTip: {
    fontSize: 11,
    color: '#059669',
    marginTop: 8,
    fontWeight: '600',
  },
  fieldError: {
    fontSize: 11,
    color: '#DC2626',
    marginTop: 4,
  },
  noDataHint: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
    paddingVertical: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  modalSubmitBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Form Section Headers & Selected Trigger Cards */
  formSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  formSectionChangeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  pickerTriggerEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 12,
    marginBottom: 4,
    gap: 12,
  },
  pickerTriggerError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  pickerTriggerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTriggerEmptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerTriggerEmptySub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  selectArrowWrap: {
    padding: 4,
  },
  selectedLeadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 12,
    padding: 12,
    marginBottom: 4,
    gap: 12,
  },
  selectedLeadAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLeadAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  selectedLeadTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  selectedLeadName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  stageTagSmall: {
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stageTagSmallText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.4,
  },
  selectedLeadPhone: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  selectedLeadPref: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  selectedCardArrow: {
    padding: 4,
  },
  selectedPropertyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 4,
    gap: 12,
  },
  selectedPropertyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedPropertyName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  selectedPropertySub: {
    fontSize: 11,
    color: '#64748B',
  },
  selectedPropertyPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
    marginTop: 2,
  },
  selectedPropertyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  propertyActionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Searchable Picker Bottom Sheet Modals */
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  pickerModalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '88%',
    minHeight: '65%',
  },
  pickerModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerModalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pickerSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 8,
  },
  searchClearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchClearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  pickerListContent: {
    paddingBottom: 24,
  },
  leadPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  leadPickerRowActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  leadPickerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadPickerAvatarActive: {
    backgroundColor: '#0D9488',
  },
  leadPickerAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#475569',
  },
  leadPickerAvatarTextActive: {
    color: '#FFFFFF',
  },
  leadPickerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  leadPickerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  leadPickerNameActive: {
    color: '#0D9488',
  },
  leadPickerStagePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  leadPickerStageText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  leadPickerPhone: {
    fontSize: 12,
    color: '#475569',
  },
  leadPickerPref: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: '#0D9488',
    backgroundColor: '#F0FDFA',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0D9488',
  },
  propertyPickerNoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 10,
    gap: 12,
  },
  propertyPickerNoneRowActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  propertyPickerNoneIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyPickerNoneTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  propertyPickerNoneTitleActive: {
    color: '#0D9488',
  },
  propertyPickerNoneSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  propertyPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  propertyPickerRowActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0D9488',
  },
  propertyPickerThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyPickerThumbActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  propertyPickerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  propertyPickerTitleActive: {
    color: '#0D9488',
  },
  propertyPickerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  propertyPickerPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  propertyPickerPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D9488',
  },
  propertyPickerListingType: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  pickerEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  pickerEmptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  pickerEmptySub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  pickerClearBtn: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#0D9488',
    borderRadius: 8,
  },
  pickerClearBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

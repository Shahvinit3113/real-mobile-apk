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
  Alert,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { KeyboardAwareScrollView } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import {
  IDealItem,
  IDealSummary,
  DealStage,
  DealType,
  CommissionType,
  PaymentMode,
} from '../../deals/interfaces/deal.interface';
import { dealService } from '../../deals/services/deal.service';
import { leadService } from '../../leads/services/lead.service';
import { propertyService } from '../../properties/services/property.service';
import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { IPropertyItem } from '../../properties/interfaces/property.interface';
import { AssignedUserPicker } from '../components/AssignedUserPicker';
import { useAuth } from '../../auth/hooks/useAuth';

interface DealsScreenProps {
  onBack?: () => void;
}

type FilterKey =
  | 'all'
  | 'token_received'
  | 'agreement_signed'
  | 'loan_in_process'
  | 'registered'
  | 'payout_pending';

const STAGE_META: Record<DealStage, { label: string; bg: string; text: string; next?: DealStage; nextLabel?: string }> = {
  token_received:   { label: 'Token Received', bg: '#FEF3C7', text: '#B45309', next: 'agreement_signed', nextLabel: 'Mark Agreement' },
  agreement_signed: { label: 'Agreement Signed', bg: '#DCFCE7', text: '#15803D', next: 'loan_in_process', nextLabel: 'Move to Loan' },
  loan_in_process:  { label: 'Loan In Process', bg: '#DBEAFE', text: '#1D4ED8', next: 'registered', nextLabel: 'Mark Registered' },
  registered:       { label: 'Registered', bg: '#F0FDFA', text: '#0D9488' },
  cancelled:        { label: 'Cancelled', bg: '#FEE2E2', text: '#DC2626' },
};

const PAYOUT_META: Record<string, { label: string; bg: string; text: string }> = {
  pending: { label: 'Payout Pending', bg: '#FEF2F2', text: '#DC2626' },
  partial: { label: 'Partial Paid', bg: '#FFFBEB', text: '#D97706' },
  paid:    { label: 'Paid', bg: '#DCFCE7', text: '#15803D' },
};

function formatINR(amount: number | string | undefined | null): string {
  const val = Number(amount || 0);
  if (isNaN(val)) return '₹0';
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export const DealsScreen: React.FC<DealsScreenProps> = ({ onBack }) => {
  const { user: currentUser } = useAuth();
  const currentUserName = useMemo(
    () => [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') || 'Myself',
    [currentUser]
  );

  // ── Data State ──
  const [deals, setDeals] = useState<IDealItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [search, setSearch] = useState<string>('');
  const [summary, setSummary] = useState<IDealSummary>({
    totalPipeline: 0,
    totalCommission: 0,
    collectedCommission: 0,
    outstandingCommission: 0,
    counts: {
      all: 0,
      token_received: 0,
      agreement_signed: 0,
      loan_in_process: 0,
      registered: 0,
      payout_pending: 0,
    },
  });

  // ── Picker Data ──
  const [leadsList, setLeadsList] = useState<ILeadItem[]>([]);
  const [propertiesList, setPropertiesList] = useState<IPropertyItem[]>([]);
  const [isLeadPickerVisible, setIsLeadPickerVisible] = useState(false);
  const [leadPickerSearch, setLeadPickerSearch] = useState('');
  const [isPropertyPickerVisible, setIsPropertyPickerVisible] = useState(false);
  const [propertyPickerSearch, setPropertyPickerSearch] = useState('');

  // ── Create Deal Modal ──
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [hasAttemptedCreate, setHasAttemptedCreate] = useState(false);
  const [leadUid, setLeadUid] = useState('');
  const [propertyUid, setPropertyUid] = useState('');
  const [sellerName, setSellerName] = useState('');
  const [dealType, setDealType] = useState<DealType>('sale');
  const [dealValueText, setDealValueText] = useState('');
  const [commissionType, setCommissionType] = useState<CommissionType>('percentage');
  const [commissionRateText, setCommissionRateText] = useState('2.0');
  const [fixedCommissionText, setFixedCommissionText] = useState('');
  const [gstPercentText, setGstPercentText] = useState('0');
  const [agentSplitText, setAgentSplitText] = useState('50');
  const [assignedAgentUid, setAssignedAgentUid] = useState<string | undefined>(currentUser?.uid || undefined);
  const [assignedAgentName, setAssignedAgentName] = useState<string>(currentUser?.uid ? currentUserName : '');
  const [dealNotes, setDealNotes] = useState('');
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // ── Record Payment Modal ──
  const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
  const [paymentDeal, setPaymentDeal] = useState<IDealItem | null>(null);
  const [paymentAmountText, setPaymentAmountText] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('bank_transfer');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // ── Fetch Deals ──
  const fetchDeals = useCallback(
    async (showRefresh = false) => {
      try {
        if (showRefresh) setIsRefreshing(true);
        else setIsLoading(true);

        const res = await dealService.listDeals({
          stage: activeFilter,
          search: search.trim() || undefined,
          limit: 100,
        });
        setDeals(res.data || []);
        setSummary(res.summary);
      } catch (err: any) {
        console.error('Failed to fetch deals:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeFilter, search]
  );

  useEffect(() => {
    fetchDeals();
  }, [fetchDeals]);

  // ── Load Pickers Once ──
  const loadPickers = useCallback(async () => {
    const [leadsRes, propsRes] = await Promise.allSettled([
      leadService.listLeads({ limit: 100 }),
      propertyService.listProperties({ limit: 100 }),
    ]);
    if (leadsRes.status === 'fulfilled') setLeadsList(leadsRes.value?.data || []);
    if (propsRes.status === 'fulfilled') setPropertiesList(propsRes.value?.data || []);
  }, []);

  useEffect(() => {
    loadPickers();
  }, [loadPickers]);

  // ── Hardware Back Handler ──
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
      if (isPaymentModalVisible) {
        setIsPaymentModalVisible(false);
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
  }, [isLeadPickerVisible, isPropertyPickerVisible, isPaymentModalVisible, isCreateModalVisible, onBack]);

  // ── Derived Memos ──
  const selectedLead = useMemo(() => leadsList.find(l => l.uid === leadUid) || null, [leadsList, leadUid]);
  const selectedProperty = useMemo(() => propertiesList.find(p => p.uid === propertyUid) || null, [propertiesList, propertyUid]);

  const filteredLeads = useMemo(() => {
    const q = leadPickerSearch.trim().toLowerCase();
    if (!q) return leadsList;
    return leadsList.filter(
      l =>
        (l.name || '').toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (l.leadCode || '').toLowerCase().includes(q)
    );
  }, [leadsList, leadPickerSearch]);

  const filteredProperties = useMemo(() => {
    const q = propertyPickerSearch.trim().toLowerCase();
    if (!q) return propertiesList;
    return propertiesList.filter(
      p =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.locality || '').toLowerCase().includes(q) ||
        (p.city || '').toLowerCase().includes(q) ||
        (p.propertyCode || '').toLowerCase().includes(q)
    );
  }, [propertiesList, propertyPickerSearch]);

  const livePreview = useMemo(() => {
    const dealValue = Math.max(0, Number(dealValueText) || 0);
    const rate = Math.max(0, Number(commissionRateText) || 0);
    const fixed = Math.max(0, Number(fixedCommissionText) || 0);
    const gstPct = Math.max(0, Number(gstPercentText) || 0);
    const splitPct = Math.min(100, Math.max(0, Number(agentSplitText) || 0));

    const gross = commissionType === 'fixed' ? fixed : (dealValue * rate) / 100;
    const gst = (gross * gstPct) / 100;
    const net = gross + gst;
    const agent = (gross * splitPct) / 100;
    const agency = gross - agent;
    return { gross, gst, net, agent, agency };
  }, [dealValueText, commissionType, commissionRateText, fixedCommissionText, gstPercentText, agentSplitText]);

  // ── Actions ──
  const handleOpenCreate = () => {
    setHasAttemptedCreate(false);
    setLeadUid('');
    setPropertyUid('');
    setSellerName('');
    setDealType('sale');
    setDealValueText('');
    setCommissionType('percentage');
    setCommissionRateText('2.0');
    setFixedCommissionText('');
    setGstPercentText('0');
    setAgentSplitText('50');
    setAssignedAgentUid(currentUser?.uid || undefined);
    setAssignedAgentName(currentUser?.uid ? currentUserName : '');
    setDealNotes('');
    setLeadPickerSearch('');
    setPropertyPickerSearch('');
    setIsCreateModalVisible(true);
  };

  const handleSelectLead = (lead: ILeadItem) => {
    setLeadUid(lead.uid);
    if (lead.assignedAgentUid) {
      setAssignedAgentUid(lead.assignedAgentUid);
      setAssignedAgentName(lead.assignedAgentName || '');
    }
    setIsLeadPickerVisible(false);
  };

  const handleSelectProperty = (prop: IPropertyItem) => {
    setPropertyUid(prop.uid);
    if (prop.price) {
      setDealValueText(String(prop.price));
    }
    if (prop.ownerName) {
      setSellerName(prop.ownerName);
    }
    setIsPropertyPickerVisible(false);
  };

  const handleCreateDeal = async () => {
    setHasAttemptedCreate(true);
    if (!leadUid) {
      Alert.alert('Select Buyer', 'Please select a buyer / lead.');
      return;
    }
    if (!propertyUid) {
      Alert.alert('Select Property', 'Please select a property.');
      return;
    }
    const dealValue = Number(dealValueText);
    if (!dealValue || dealValue <= 0) {
      Alert.alert('Invalid Deal Value', 'Please enter a valid deal value.');
      return;
    }

    try {
      setIsSubmittingCreate(true);
      await dealService.createDeal({
        leadUid,
        propertyUid,
        sellerName: sellerName.trim() || null,
        dealType,
        dealValue,
        commissionType,
        commissionRate: commissionType === 'percentage' ? Number(commissionRateText) || 2 : 0,
        grossCommission: commissionType === 'fixed' ? Number(fixedCommissionText) || 0 : undefined,
        gstPercent: Number(gstPercentText) || 0,
        agentSplitPercent: Number(agentSplitText) || 50,
        assignedAgentUid: assignedAgentUid || null,
        assignedAgentName: assignedAgentName.trim() || null,
        notes: dealNotes.trim() || null,
      });

      setIsCreateModalVisible(false);
      if (activeFilter !== 'all' && activeFilter !== 'token_received') {
        setActiveFilter('all');
      } else {
        fetchDeals();
      }
      Alert.alert('Deal Created', 'Deal and commission schedule saved.');
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to create deal.');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleAdvanceStage = async (deal: IDealItem) => {
    const meta = STAGE_META[deal.stage];
    if (!meta?.next) return;
    try {
      await dealService.updateDeal(deal.uid, { stage: meta.next });
      fetchDeals();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update deal stage.');
    }
  };

  const handleOpenPayment = (deal: IDealItem) => {
    setPaymentDeal(deal);
    setPaymentAmountText(deal.outstandingAmount > 0 ? String(Math.round(deal.outstandingAmount)) : '');
    setPaymentMode('bank_transfer');
    setPaymentRef('');
    setPaymentNotes('');
    setIsPaymentModalVisible(true);
  };

  const handleSubmitPayment = async () => {
    if (!paymentDeal) return;
    const amount = Number(paymentAmountText);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid payment amount.');
      return;
    }
    try {
      setIsSubmittingPayment(true);
      await dealService.recordPayment(paymentDeal.uid, {
        amount,
        paymentMode,
        referenceNo: paymentRef.trim() || null,
        notes: paymentNotes.trim() || null,
      });
      setIsPaymentModalVisible(false);
      fetchDeals();
      Alert.alert('Payment Recorded', `${formatINR(amount)} recorded against ${paymentDeal.propertyTitle}.`);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to record payment.');
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleDeleteDeal = (deal: IDealItem) => {
    Alert.alert('Delete Deal', `Remove deal for ${deal.propertyTitle}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await dealService.deleteDeal(deal.uid);
            fetchDeals();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete deal.');
          }
        },
      },
    ]);
  };

  const FILTER_TABS: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: 'all', label: 'All', count: summary.counts.all },
    { key: 'token_received', label: 'Token', count: summary.counts.token_received },
    { key: 'agreement_signed', label: 'Agreement', count: summary.counts.agreement_signed },
    { key: 'loan_in_process', label: 'Loan', count: summary.counts.loan_in_process },
    { key: 'registered', label: 'Registered', count: summary.counts.registered },
    { key: 'payout_pending', label: 'Due', count: summary.counts.payout_pending },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Deals & Commissions</Text>
          <Text style={styles.headerSub}>
            {summary.counts.all} {summary.counts.all === 1 ? 'deal' : 'deals'} · {formatINR(summary.outstandingCommission)} due
          </Text>
        </View>
      </View>

      <FlatList
        data={deals}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchDeals(true)} colors={['#0D9488']} />
        }
        ListHeaderComponent={
          <View>
            {/* Summary KPI Banner */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>PIPELINE</Text>
                <Text style={styles.kpiValue}>{formatINR(summary.totalPipeline)}</Text>
              </View>
              <View style={styles.kpiDivider} />
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>COMMISSION</Text>
                <Text style={[styles.kpiValue, { color: '#16A34A' }]}>{formatINR(summary.totalCommission)}</Text>
              </View>
              <View style={styles.kpiDivider} />
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>COLLECTED</Text>
                <Text style={[styles.kpiValue, { color: '#0284C7' }]}>{formatINR(summary.collectedCommission)}</Text>
              </View>
            </View>

            {/* Search */}
            <View style={styles.searchBar}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search property, buyer, seller, agent..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Text style={styles.clearText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
              {FILTER_TABS.map(tab => {
                const active = activeFilter === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setActiveFilter(tab.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>{tab.label}</Text>
                    <View style={[styles.countBadge, active && styles.countBadgeActive]}>
                      <Text style={[styles.countText, active && styles.countTextActive]}>{tab.count}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.loadingText}>Loading deals & commissions...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Icon name="deals" size={32} color="#0D9488" />
              </View>
              <Text style={styles.emptyTitle}>No Deals Found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No deal matches your search query.'
                  : 'Create a deal to calculate brokerage, agent splits, and track commission payouts.'}
              </Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={handleOpenCreate} activeOpacity={0.8}>
                <Icon name="plus" size={15} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Create New Deal</Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item }) => {
          const stageMeta = STAGE_META[item.stage] || STAGE_META.token_received;
          const payoutMeta = PAYOUT_META[item.payoutStatus] || PAYOUT_META.pending;

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.detailsWrap}>
                  {Boolean(item.dealCode) && <Text style={styles.dealCodeText}>{item.dealCode}</Text>}
                  <Text style={styles.propertyName}>{item.propertyTitle}</Text>
                  <Text style={styles.partyText}>Buyer: {item.leadName}</Text>
                  {Boolean(item.sellerName) && <Text style={styles.partyText}>Seller: {item.sellerName}</Text>}
                  {Boolean(item.assignedAgentName) && (
                    <Text style={styles.partyText}>Agent: {item.assignedAgentName}</Text>
                  )}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.stageBadge, { backgroundColor: stageMeta.bg }]}>
                    <Text style={[styles.stageText, { color: stageMeta.text }]}>{stageMeta.label}</Text>
                  </View>
                  <View style={[styles.stageBadge, { backgroundColor: payoutMeta.bg }]}>
                    <Text style={[styles.stageText, { color: payoutMeta.text }]}>{payoutMeta.label}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardBottom}>
                <View>
                  <Text style={styles.bottomLabel}>DEAL VALUE</Text>
                  <Text style={styles.dealValueText}>{formatINR(item.dealValue)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.bottomLabel}>
                    BROKERAGE ({item.commissionType === 'fixed' ? 'FIXED' : `${item.commissionRate}%`})
                  </Text>
                  <Text style={styles.commissionText}>{formatINR(item.netCommission)}</Text>
                </View>
              </View>

              <View style={styles.splitRow}>
                <Text style={styles.splitText}>
                  Agent ({item.agentSplitPercent}%): {formatINR(item.agentCommission)}
                </Text>
                <Text style={styles.splitText}>
                  Collected: {formatINR(item.collectedAmount)} · Due: {formatINR(item.outstandingAmount)}
                </Text>
              </View>

              <View style={styles.actionsRow}>
                {stageMeta.next && (
                  <TouchableOpacity
                    style={styles.actionBtnSecondary}
                    onPress={() => handleAdvanceStage(item)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.actionBtnSecondaryText}>{stageMeta.nextLabel}</Text>
                  </TouchableOpacity>
                )}
                {item.outstandingAmount > 0 && item.stage !== 'cancelled' && (
                  <TouchableOpacity
                    style={styles.actionBtnPrimary}
                    onPress={() => handleOpenPayment(item)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.actionBtnPrimaryText}>+ Record Payout</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.actionDeleteBtn}
                  onPress={() => handleDeleteDeal(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="trash" size={14} color="#DC2626" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Floating Action Button — matches FollowUpsScreen / LeadsScreen */}
      <TouchableOpacity style={styles.fab} activeOpacity={0.85} onPress={handleOpenCreate}>
        <Icon name="plus" size={18} color="#FFFFFF" />
        <Text style={styles.fabText}>New Deal</Text>
      </TouchableOpacity>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: CREATE DEAL & COMMISSION (matches FollowUpsScreen design)
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isCreateModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsCreateModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Create Deal</Text>
                <Text style={styles.modalSubtitle}>Link buyer, property & brokerage terms</Text>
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
              {/* Select Buyer / Lead */}
              <View style={styles.formSectionHeaderRow}>
                <Text style={styles.formSectionLabel}>BUYER / LEAD *</Text>
                {selectedLead && (
                  <TouchableOpacity
                    onPress={() => {
                      setLeadPickerSearch('');
                      setIsLeadPickerVisible(true);
                    }}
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
                          <Text style={styles.stageTagSmallText}>{selectedLead.stage.toUpperCase()}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.selectedLeadPhone}>
                      {selectedLead.phone || 'No phone'}
                      {selectedLead.email ? ` · ${selectedLead.email}` : ''}
                    </Text>
                  </View>
                  <View style={styles.selectedCardArrow}>
                    <Icon name="chevron-right" size={14} color="#0D9488" />
                  </View>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.pickerTriggerEmpty,
                    hasAttemptedCreate && !leadUid && styles.pickerTriggerError,
                  ]}
                  onPress={() => {
                    setLeadPickerSearch('');
                    setIsLeadPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.pickerTriggerIconWrap}>
                    <Icon name="users" size={16} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTriggerEmptyTitle}>Select Buyer / Lead</Text>
                    <Text style={styles.pickerTriggerEmptySub}>
                      {leadsList.length > 0
                        ? `Choose from ${leadsList.length} leads in CRM`
                        : 'Tap to browse leads'}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}

              {/* Select Property */}
              <View style={styles.formSectionHeaderRow}>
                <Text style={styles.formSectionLabel}>PROPERTY *</Text>
                {selectedProperty && (
                  <TouchableOpacity
                    onPress={() => {
                      setPropertyPickerSearch('');
                      setIsPropertyPickerVisible(true);
                    }}
                  >
                    <Text style={styles.formSectionChangeLink}>Change</Text>
                  </TouchableOpacity>
                )}
              </View>

              {selectedProperty ? (
                <TouchableOpacity
                  style={styles.selectedPropertyCard}
                  onPress={() => {
                    setPropertyPickerSearch('');
                    setIsPropertyPickerVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.selectedPropertyIconWrap}>
                    <Icon name="building" size={18} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedPropertyName} numberOfLines={1}>
                      {selectedProperty.title}
                    </Text>
                    <Text style={styles.selectedPropertySub} numberOfLines={1}>
                      {[selectedProperty.bhk, selectedProperty.locality, selectedProperty.city]
                        .filter(Boolean)
                        .join(' · ') || 'Property'}
                    </Text>
                    {selectedProperty.price ? (
                      <Text style={styles.selectedPropertyPrice}>{formatINR(selectedProperty.price)}</Text>
                    ) : null}
                  </View>
                  <View style={styles.selectedCardArrow}>
                    <Icon name="chevron-right" size={14} color="#0D9488" />
                  </View>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.pickerTriggerEmpty,
                    hasAttemptedCreate && !propertyUid && styles.pickerTriggerError,
                  ]}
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
                    <Text style={styles.pickerTriggerEmptyTitle}>Select Property</Text>
                    <Text style={styles.pickerTriggerEmptySub}>
                      {propertiesList.length > 0
                        ? `Choose from ${propertiesList.length} properties`
                        : 'Tap to browse properties'}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}

              {/* Deal Type & Value */}
              <Text style={styles.formSectionLabel}>DEAL TYPE & VALUE *</Text>
              <View style={styles.chipsWrap}>
                {(['sale', 'rent'] as DealType[]).map(t => {
                  const active = dealType === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[styles.chipPill, active && styles.chipPillActive]}
                      onPress={() => setDealType(t)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {t === 'sale' ? 'Sale / Purchase' : 'Rental / Lease'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={[
                  styles.formInput,
                  hasAttemptedCreate && !(Number(dealValueText) > 0) && styles.formInputError,
                ]}
                value={dealValueText}
                onChangeText={setDealValueText}
                keyboardType="numeric"
                placeholder="Deal Value in ₹ (e.g. 25000000)"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.formSectionLabel}>SELLER / DEVELOPER</Text>
              <TextInput
                style={styles.formInput}
                value={sellerName}
                onChangeText={setSellerName}
                placeholder="Optional seller or developer name"
                placeholderTextColor="#94A3B8"
              />

              {/* Commission & Split */}
              <Text style={styles.formSectionLabel}>COMMISSION RULE</Text>
              <View style={styles.chipsWrap}>
                {(['percentage', 'fixed'] as CommissionType[]).map(ct => {
                  const active = commissionType === ct;
                  return (
                    <TouchableOpacity
                      key={ct}
                      style={[styles.chipPill, active && styles.chipPillActive]}
                      onPress={() => setCommissionType(ct)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {ct === 'percentage' ? 'Percentage (%)' : 'Fixed Fee (₹)'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {commissionType === 'percentage' ? (
                <View>
                  <View style={styles.quickPresetsWrap}>
                    {['1.0', '1.5', '2.0', '2.5', '3.0'].map(rate => (
                      <TouchableOpacity
                        key={rate}
                        style={[
                          styles.quickPresetChip,
                          commissionRateText === rate && styles.quickPresetChipActive,
                        ]}
                        onPress={() => setCommissionRateText(rate)}
                      >
                        <Text
                          style={[
                            styles.quickPresetText,
                            commissionRateText === rate && styles.quickPresetTextActive,
                          ]}
                        >
                          {rate}%
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.formInput}
                    value={commissionRateText}
                    onChangeText={setCommissionRateText}
                    keyboardType="numeric"
                    placeholder="Custom rate % (e.g. 2.0)"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              ) : (
                <TextInput
                  style={styles.formInput}
                  value={fixedCommissionText}
                  onChangeText={setFixedCommissionText}
                  keyboardType="numeric"
                  placeholder="Fixed Brokerage Amount in ₹"
                  placeholderTextColor="#94A3B8"
                />
              )}

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.formSectionLabel}>GST (%)</Text>
                  <View style={styles.quickPresetsWrap}>
                    {['0', '18'].map(g => (
                      <TouchableOpacity
                        key={g}
                        style={[styles.quickPresetChip, gstPercentText === g && styles.quickPresetChipActive]}
                        onPress={() => setGstPercentText(g)}
                      >
                        <Text style={[styles.quickPresetText, gstPercentText === g && styles.quickPresetTextActive]}>
                          {g}%
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.formInput}
                    value={gstPercentText}
                    onChangeText={setGstPercentText}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.formSectionLabel}>AGENT SPLIT (%)</Text>
                  <View style={styles.quickPresetsWrap}>
                    {['40', '50', '60'].map(s => (
                      <TouchableOpacity
                        key={s}
                        style={[styles.quickPresetChip, agentSplitText === s && styles.quickPresetChipActive]}
                        onPress={() => setAgentSplitText(s)}
                      >
                        <Text style={[styles.quickPresetText, agentSplitText === s && styles.quickPresetTextActive]}>
                          {s}%
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.formInput}
                    value={agentSplitText}
                    onChangeText={setAgentSplitText}
                    keyboardType="numeric"
                    placeholder="50"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* Live Commission Breakdown */}
              <View style={styles.previewCard}>
                <Text style={styles.previewTitle}>COMMISSION BREAKDOWN</Text>
                <View style={styles.previewRow}>
                  <Text style={styles.previewLabel}>Gross Brokerage</Text>
                  <Text style={styles.previewVal}>{formatINR(livePreview.gross)}</Text>
                </View>
                {livePreview.gst > 0 && (
                  <View style={styles.previewRow}>
                    <Text style={styles.previewLabel}>GST ({gstPercentText}%)</Text>
                    <Text style={styles.previewVal}>{formatINR(livePreview.gst)}</Text>
                  </View>
                )}
                <View style={styles.previewRow}>
                  <Text style={styles.previewLabel}>Net Receivable</Text>
                  <Text style={[styles.previewVal, { color: '#0D9488' }]}>{formatINR(livePreview.net)}</Text>
                </View>
                <View style={styles.previewDivider} />
                <View style={styles.previewRow}>
                  <Text style={styles.previewLabel}>Agent ({agentSplitText || 0}%)</Text>
                  <Text style={styles.previewVal}>{formatINR(livePreview.agent)}</Text>
                </View>
                <View style={styles.previewRow}>
                  <Text style={styles.previewLabel}>Agency Share</Text>
                  <Text style={styles.previewVal}>{formatINR(livePreview.agency)}</Text>
                </View>
              </View>

              <View style={{ marginTop: 10 }}>
                <AssignedUserPicker
                  label="CLOSING AGENT"
                  selectedUid={assignedAgentUid}
                  selectedName={assignedAgentName}
                  onSelect={u => {
                    setAssignedAgentUid(u.uid);
                    setAssignedAgentName(u.name);
                  }}
                  onClear={() => {
                    setAssignedAgentUid(undefined);
                    setAssignedAgentName('');
                  }}
                />
              </View>

              <Text style={styles.formSectionLabel}>NOTES</Text>
              <TextInput
                style={[styles.formInput, { height: 72, textAlignVertical: 'top' }]}
                value={dealNotes}
                onChangeText={setDealNotes}
                multiline
                placeholder="Deal terms, token details, or milestone notes..."
                placeholderTextColor="#94A3B8"
              />
            </KeyboardAwareScrollView>

            {/* Sticky Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsCreateModalVisible(false)}
                disabled={isSubmittingCreate}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, isSubmittingCreate && { opacity: 0.7 }]}
                onPress={handleCreateDeal}
                disabled={isSubmittingCreate}
              >
                <Text style={styles.modalPrimaryBtnText}>
                  {isSubmittingCreate ? 'Saving...' : 'Create Deal'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          MODAL: RECORD COMMISSION PAYOUT
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isPaymentModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsPaymentModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Record Payout</Text>
                {paymentDeal && (
                  <Text style={styles.modalSubtitle}>
                    {paymentDeal.propertyTitle} · Due: {formatINR(paymentDeal.outstandingAmount)}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => setIsPaymentModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalFormScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.formSectionLabel}>AMOUNT RECEIVED (₹) *</Text>
              <TextInput
                style={styles.formInput}
                value={paymentAmountText}
                onChangeText={setPaymentAmountText}
                keyboardType="numeric"
                placeholder="Enter amount"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.formSectionLabel}>PAYMENT MODE</Text>
              <View style={styles.chipsWrap}>
                {(
                  [
                    { key: 'bank_transfer', label: 'Bank / NEFT' },
                    { key: 'upi', label: 'UPI' },
                    { key: 'cheque', label: 'Cheque' },
                    { key: 'cash', label: 'Cash' },
                  ] as Array<{ key: PaymentMode; label: string }>
                ).map(m => {
                  const active = paymentMode === m.key;
                  return (
                    <TouchableOpacity
                      key={m.key}
                      style={[styles.chipPill, active && styles.chipPillActive]}
                      onPress={() => setPaymentMode(m.key)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{m.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.formSectionLabel}>REFERENCE / UTR / CHEQUE NO.</Text>
              <TextInput
                style={styles.formInput}
                value={paymentRef}
                onChangeText={setPaymentRef}
                placeholder="Optional transaction reference"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.formSectionLabel}>NOTES</Text>
              <TextInput
                style={styles.formInput}
                value={paymentNotes}
                onChangeText={setPaymentNotes}
                placeholder="Optional milestone notes"
                placeholderTextColor="#94A3B8"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsPaymentModalVisible(false)}
                disabled={isSubmittingPayment}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, isSubmittingPayment && { opacity: 0.7 }]}
                onPress={handleSubmitPayment}
                disabled={isSubmittingPayment}
              >
                <Text style={styles.modalPrimaryBtnText}>
                  {isSubmittingPayment ? 'Saving...' : 'Save Payment'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          PICKER MODAL: LEAD / BUYER
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isLeadPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsLeadPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { height: '75%' }]}>
            <View style={styles.pickerModalHeader}>
              <Text style={styles.modalTitle}>Select Buyer / Lead</Text>
              <TouchableOpacity onPress={() => setIsLeadPickerVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerSearchBox}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.pickerSearchInput}
                value={leadPickerSearch}
                onChangeText={setLeadPickerSearch}
                placeholder="Search by name, phone, code..."
                placeholderTextColor="#94A3B8"
              />
            </View>
            <FlatList
              data={filteredLeads}
              keyExtractor={item => item.uid}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.pickerRow} onPress={() => handleSelectLead(item)}>
                  <View style={styles.pickerRowAvatar}>
                    <Text style={styles.pickerRowAvatarText}>{(item.name || 'C').charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerRowTitle}>{item.name}</Text>
                    <Text style={styles.pickerRowSub}>
                      {item.phone || 'No phone'} · {(item.stage || 'new').toUpperCase()}
                    </Text>
                  </View>
                  {leadUid === item.uid && <Icon name="check" size={16} color="#0D9488" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* ════════════════════════════════════════════════════════════════════
          PICKER MODAL: PROPERTY
      ════════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={isPropertyPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsPropertyPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { height: '75%' }]}>
            <View style={styles.pickerModalHeader}>
              <Text style={styles.modalTitle}>Select Property</Text>
              <TouchableOpacity onPress={() => setIsPropertyPickerVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerSearchBox}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.pickerSearchInput}
                value={propertyPickerSearch}
                onChangeText={setPropertyPickerSearch}
                placeholder="Search by title, locality, city..."
                placeholderTextColor="#94A3B8"
              />
            </View>
            <FlatList
              data={filteredProperties}
              keyExtractor={item => item.uid}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.pickerRow} onPress={() => handleSelectProperty(item)}>
                  <View style={[styles.pickerRowAvatar, { backgroundColor: '#F0FDFA' }]}>
                    <Icon name="building" size={16} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerRowTitle}>{item.title}</Text>
                    <Text style={styles.pickerRowSub}>
                      {[item.locality, item.city].filter(Boolean).join(', ') || 'Location N/A'} ·{' '}
                      {formatINR(item.price)}
                    </Text>
                  </View>
                  {propertyUid === item.uid && <Icon name="check" size={16} color="#0D9488" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { marginRight: 10, padding: 4 },
  titleWrap: { flex: 1 },
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { ...typography.caption, color: '#64748B', marginTop: 1 },

  kpiCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginBottom: 12,
  },
  kpiItem: { flex: 1, alignItems: 'center' },
  kpiLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.6 },
  kpiValue: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginTop: 4 },
  kpiDivider: { width: 1, height: 32, backgroundColor: '#E2E8F0' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  clearText: { fontSize: 14, color: '#94A3B8', fontWeight: '700' },

  filtersRow: { gap: 8, paddingBottom: 12 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  filterPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  countBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10 },
  countBadgeActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  countText: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  countTextActive: { color: '#FFFFFF' },

  listContent: { padding: spacing.md, paddingBottom: 96 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  detailsWrap: { flex: 1, paddingRight: 10 },
  dealCodeText: { fontSize: 10, fontWeight: '800', color: '#0D9488', letterSpacing: 0.5, marginBottom: 2 },
  propertyName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  partyText: { fontSize: 12, color: '#475569', marginTop: 2 },
  stageBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  stageText: { fontSize: 10, fontWeight: '800' },

  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  bottomLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8', letterSpacing: 0.4 },
  dealValueText: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  commissionText: { fontSize: 14, fontWeight: '800', color: '#16A34A', marginTop: 2 },

  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  splitText: { fontSize: 11, color: '#64748B', fontWeight: '600' },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 12,
    gap: 8,
  },
  actionBtnSecondary: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  actionBtnSecondaryText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  actionBtnPrimary: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#0D9488',
  },
  actionBtnPrimaryText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  actionDeleteBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },

  centerBox: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 18 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    backgroundColor: '#0D9488',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#0D9488',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  fabText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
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
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalFormScroll: { maxHeight: 450 },

  formSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 6,
  },
  formSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#64748B',
    marginTop: 12,
    marginBottom: 6,
  },
  formSectionChangeLink: { fontSize: 12, fontWeight: '700', color: '#0D9488' },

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
  formInputError: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },

  pickerTriggerEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  pickerTriggerError: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  pickerTriggerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTriggerEmptyTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  pickerTriggerEmptySub: { fontSize: 11, color: '#64748B', marginTop: 1 },

  selectedLeadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  selectedLeadAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLeadAvatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  selectedLeadTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selectedLeadName: { fontSize: 14, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  stageTagSmall: { backgroundColor: '#CCFBF1', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  stageTagSmallText: { fontSize: 9, fontWeight: '800', color: '#0F766E' },
  selectedLeadPhone: { fontSize: 12, color: '#475569', marginTop: 2 },
  selectedCardArrow: { padding: 4 },

  selectedPropertyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  selectedPropertyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedPropertyName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  selectedPropertySub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  selectedPropertyPrice: { fontSize: 12, fontWeight: '800', color: '#0D9488', marginTop: 2 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chipPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  chipPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },

  quickPresetsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  quickPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickPresetChipActive: { backgroundColor: '#F0FDFA', borderColor: '#0D9488' },
  quickPresetText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  quickPresetTextActive: { color: '#0D9488' },

  twoColRow: { flexDirection: 'row', gap: 10 },
  previewCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 4,
  },
  previewTitle: { fontSize: 10, fontWeight: '800', color: '#0D9488', letterSpacing: 0.7, marginBottom: 4 },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between' },
  previewLabel: { fontSize: 12, color: '#475569' },
  previewVal: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  previewDivider: { height: 1, backgroundColor: '#CCFBF1', marginVertical: 4 },

  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalCancelBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalPrimaryBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
  },
  modalPrimaryBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },

  pickerModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
    gap: 8,
  },
  pickerSearchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerRowAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerRowAvatarText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  pickerRowTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  pickerRowSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
});

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Linking,
  BackHandler,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { ILeadItem, ICreateLeadPayload } from '../../leads/interfaces/lead.interface';
import { leadService } from '../../leads/services/lead.service';
import { LeadDetailScreen } from './LeadDetailScreen';

interface LeadsScreenProps {
  onBack?: () => void;
}

function formatPriceINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '—';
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

export const LeadsScreen: React.FC<LeadsScreenProps> = ({ onBack }) => {
  const [leads, setLeads] = useState<ILeadItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [stageFilter, setStageFilter] = useState<string>('all');

  // View detail page state
  const [viewingLead, setViewingLead] = useState<ILeadItem | null>(null);

  // Floating Speed Dial & Modal state
  const [isFabMenuOpen, setIsFabMenuOpen] = useState<boolean>(false);
  const [leadFormMode, setLeadFormMode] = useState<'quick' | 'full'>('quick');
  const [isFormModalVisible, setIsFormModalVisible] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [selectedLead, setSelectedLead] = useState<ILeadItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);

  const defaultForm: ICreateLeadPayload = {
    name: '',
    phone: '',
    email: '',
    stage: 'new',
    priority: 'warm',
    source: 'direct',
    purpose: 'buy',
    propertyCategory: 'residential',
    propertySubType: 'apartment',
    bhkPreference: '2 BHK',
    preferredCity: '',
    preferredLocality: '',
    budgetMin: undefined,
    budgetMax: undefined,
    notes: '',
  };

  const [form, setForm] = useState<ICreateLeadPayload>(defaultForm);

  const PIPELINE_STAGES = [
    { key: 'all', label: 'All' },
    { key: 'new', label: 'New' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'qualified', label: 'Qualified' },
    { key: 'site_visit', label: 'Site Visit' },
    { key: 'negotiation', label: 'Negotiation' },
    { key: 'won', label: 'Won' },
    { key: 'lost', label: 'Lost' },
  ];

  // Fetch leads from backend API
  const fetchLeads = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const res = await leadService.listLeads({
        page: 1,
        limit: 100,
        stage: 'all',
      });
      setLeads(res.data);
    } catch (err: any) {
      console.error('Error fetching leads:', err);
      Alert.alert('Error', err?.message || 'Unable to load leads catalog.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isFabMenuOpen) {
        setIsFabMenuOpen(false);
        return true;
      }
      if (isFormModalVisible) {
        setIsFormModalVisible(false);
        return true;
      }
      if (viewingLead) {
        setViewingLead(null);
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
  }, [isFabMenuOpen, isFormModalVisible, viewingLead, onBack]);

  // Stage counts for filter pills
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: leads.length };
    for (const l of leads) {
      const s = (l.stage || 'new').toLowerCase();
      c[s] = (c[s] || 0) + 1;
    }
    return c;
  }, [leads]);

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const s = (l.stage || 'new').toLowerCase();
      if (stageFilter !== 'all' && s !== stageFilter) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;

      return (
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        (l.leadCode && l.leadCode.toLowerCase().includes(q)) ||
        (l.bhkPreference && l.bhkPreference.toLowerCase().includes(q)) ||
        (l.preferredLocality && l.preferredLocality.toLowerCase().includes(q)) ||
        (l.preferredCity && l.preferredCity.toLowerCase().includes(q))
      );
    });
  }, [leads, search, stageFilter]);

  // Open Form directly with specified mode (from floating speed dial)
  const handleOpenFormWithMode = (mode: 'quick' | 'full') => {
    setIsEditing(false);
    setSelectedLead(null);
    setForm(defaultForm);
    setHasAttemptedSubmit(false);
    setLeadFormMode(mode);
    setIsFabMenuOpen(false);
    setIsFormModalVisible(true);
  };

  // Open Edit Form
  const handleOpenEdit = (item: ILeadItem) => {
    setIsEditing(true);
    setSelectedLead(item);
    setLeadFormMode('full');
    setForm({
      name: item.name || '',
      phone: item.phone || '',
      email: item.email || '',
      stage: item.stage || 'new',
      priority: item.priority || 'warm',
      source: item.source || 'direct',
      purpose: item.purpose || 'buy',
      propertyCategory: item.propertyCategory || 'residential',
      propertySubType: item.propertySubType || 'apartment',
      bhkPreference: item.bhkPreference || '2 BHK',
      preferredCity: item.preferredCity || '',
      preferredLocality: item.preferredLocality || '',
      budgetMin: item.budgetMin ? Number(item.budgetMin) : undefined,
      budgetMax: item.budgetMax ? Number(item.budgetMax) : undefined,
      notes: item.notes || '',
    });
    setHasAttemptedSubmit(false);
    setViewingLead(null);
    setIsFormModalVisible(true);
  };

  // Delete Lead
  const handleDeleteLead = (item: ILeadItem, onSuccess?: () => void) => {
    Alert.alert(
      'Remove Lead',
      `Are you sure you want to remove "${item.name}" from your leads pipeline?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await leadService.deleteLead(item.uid);
              Alert.alert('Removed', 'Lead removed from CRM.');
              onSuccess?.();
              fetchLeads();
            } catch (err: any) {
              console.error('Failed to delete lead:', err);
              Alert.alert('Error', err?.message || 'Failed to remove lead.');
            }
          },
        },
      ]
    );
  };

  // Lead Updated Callback from Detail Screen
  const handleLeadUpdated = (updated: ILeadItem) => {
    setLeads(prev => prev.map(l => (l.uid === updated.uid ? updated : l)));
  };

  // Submit Lead Form
  const isFormValid = Boolean(
    form.name && form.name.trim().length >= 2 && form.phone && form.phone.trim().length >= 8
  );

  const handleSubmitForm = async () => {
    if (!isFormValid) {
      setHasAttemptedSubmit(true);
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: ICreateLeadPayload = {
        ...form,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email?.trim() ? form.email.trim() : undefined,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : undefined,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : undefined,
        notes: form.notes?.trim() ? form.notes.trim() : undefined,
      };

      if (isEditing && selectedLead) {
        await leadService.updateLead(selectedLead.uid, payload);
        Alert.alert('Success', 'Lead updated successfully!');
      } else {
        await leadService.createLead(payload);
        Alert.alert(
          'Success',
          leadFormMode === 'quick'
            ? 'Quick lead added to pipeline!'
            : 'New lead added to pipeline!'
        );
      }
      setIsFormModalVisible(false);
      fetchLeads();
    } catch (err: any) {
      console.error('Failed to save lead:', err);
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Could not save lead.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPriorityStyle = (priority: string) => {
    const p = (priority || '').toLowerCase();
    if (p === 'hot') return { bg: '#FEE2E2', text: '#DC2626', label: 'HOT' };
    if (p === 'warm') return { bg: '#FEF3C7', text: '#D97706', label: 'WARM' };
    return { bg: '#E0F2FE', text: '#0284C7', label: 'COLD' };
  };

  const getStageColor = (stage: string) => {
    const s = (stage || '').toLowerCase();
    if (s === 'new') return { bg: '#E0F2FE', text: '#0284C7' };
    if (s === 'contacted') return { bg: '#FEF3C7', text: '#D97706' };
    if (s === 'qualified') return { bg: '#EDE9FE', text: '#7C3AED' };
    if (s === 'site_visit') return { bg: '#FCE7F3', text: '#DB2777' };
    if (s === 'negotiation') return { bg: '#FFEDD5', text: '#EA580C' };
    if (s === 'won') return { bg: '#DCFCE7', text: '#15803D' };
    if (s === 'lost') return { bg: '#F1F5F9', text: '#64748B' };
    return { bg: '#F1F5F9', text: '#64748B' };
  };

  // If a lead is selected for full-page viewing:
  if (viewingLead) {
    return (
      <LeadDetailScreen
        lead={viewingLead}
        onBack={() => setViewingLead(null)}
        onEdit={item => {
          handleOpenEdit(item);
        }}
        onDelete={item => {
          handleDeleteLead(item, () => {
            setViewingLead(null);
          });
        }}
        onLeadUpdated={updated => {
          handleLeadUpdated(updated);
          setViewingLead(updated);
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredLeads}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchLeads(true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Top Row with Back & Screen Title */}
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
                <Text style={styles.screenTitle}>Leads Pipeline</Text>
              </View>

              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() =>
                  Alert.alert(
                    'Leads Portfolio',
                    `Total Leads: ${leads.length}\nNew: ${counts.new || 0}\nSite Visits: ${counts.site_visit || 0}\nWon: ${counts.won || 0}`
                  )
                }
              >
                <Icon name="bell" size={20} color="#0F172A" />
                <View style={styles.bellBadgeDot} />
              </TouchableOpacity>
            </View>

            {/* Search Bar & Filter Row */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search name, phone, locality..."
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

              <TouchableOpacity
                style={styles.filterIconButton}
                activeOpacity={0.8}
                onPress={() =>
                  Alert.alert(
                    'Leads Summary',
                    `Total Leads: ${leads.length}\nNew: ${counts.new || 0}\nContacted: ${counts.contacted || 0}\nQualified: ${counts.qualified || 0}\nSite Visit: ${counts.site_visit || 0}\nNegotiation: ${counts.negotiation || 0}\nWon: ${counts.won || 0}\nLost: ${counts.lost || 0}`
                  )
                }
              >
                <Icon name="filter" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterPillsScroll}
            >
              {PIPELINE_STAGES.map(f => {
                const isSelected = stageFilter === f.key;
                const count = f.key === 'all' ? counts.all || 0 : counts[f.key] || 0;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.filterChip,
                      isSelected && styles.filterChipActive,
                    ]}
                    onPress={() => setStageFilter(f.key)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isSelected && styles.filterChipTextActive,
                      ]}
                    >
                      {f.label} ({count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => {
          const priority = getPriorityStyle(item.priority);
          const stage = getStageColor(item.stage);

          return (
            <TouchableOpacity
              style={styles.leadCard}
              activeOpacity={0.85}
              onPress={() => setViewingLead(item)}
            >
              <View style={styles.leadCardTop}>
                <View style={styles.cardAvatar}>
                  <Text style={styles.cardAvatarText}>
                    {(item.name || 'L').charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.leadCardCodeRow}>
                    <Text style={styles.leadCardCode}>{item.leadCode || 'LEAD'}</Text>
                    <View style={[styles.priorityTag, { backgroundColor: priority.bg }]}>
                      <Text style={[styles.priorityTagText, { color: priority.text }]}>
                        {priority.label}
                      </Text>
                    </View>
                    <View style={[styles.stageTag, { backgroundColor: stage.bg }]}>
                      <Text style={[styles.stageTagText, { color: stage.text }]}>
                        {(item.stage || 'new').toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.leadCardName}>{item.name}</Text>
                  <Text style={styles.leadCardPhone}>{item.phone}</Text>
                </View>
              </View>

              {/* Requirement Strip */}
              <View style={styles.requirementBox}>
                <Text style={styles.requirementText} numberOfLines={2}>
                  {(item.purpose || 'Buy').toUpperCase()} · {item.bhkPreference ? `${item.bhkPreference} ` : ''}
                  {item.propertyCategory || 'Residential'}
                  {[item.preferredLocality, item.preferredCity].filter(Boolean).length > 0
                    ? ` in ${[item.preferredLocality, item.preferredCity].filter(Boolean).join(', ')}`
                    : ''}
                </Text>
                <Text style={styles.budgetText}>
                  {item.budgetMin || item.budgetMax
                    ? `${formatPriceINR(item.budgetMin)} - ${formatPriceINR(item.budgetMax)}`
                    : 'Budget Open'}
                </Text>
              </View>

              {/* Bottom Quick Action Strip */}
              <View style={styles.cardFooter}>
                <View style={styles.touchpointInfo}>
                  <Text style={styles.touchpointCountText}>
                    {item.contactCount || 0} touchpoint{item.contactCount === 1 ? '' : 's'}
                  </Text>
                </View>

                <View style={styles.cardQuickBtnsRow}>
                  <TouchableOpacity
                    style={styles.miniCallBtn}
                    onPress={() => {
                      const cleanPhone = item.phone.replace(/[^0-9+]/g, '');
                      Linking.openURL(`tel:${cleanPhone}`).catch(e => console.error(e));
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="phone" size={14} color="#0D9488" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.miniCallBtn, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
                    onPress={() => {
                      const cleanPhone = item.phone.replace(/[^0-9]/g, '');
                      Linking.openURL(`whatsapp://send?phone=${cleanPhone}`).catch(() => {
                        Linking.openURL(`https://wa.me/${cleanPhone}`).catch(e => console.error(e));
                      });
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="whatsapp" size={14} color="#16A34A" />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading leads pipeline...</Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="users" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Leads Found</Text>
              <Text style={styles.emptySub}>
                {search || stageFilter !== 'all'
                  ? 'No leads match your search criteria or stage filters.'
                  : 'Start capturing client inquiries and property leads.'}
              </Text>
            </View>
          )
        }
      />

      {/* ========================================================================= */}
      {/* FLOATING ACTION MENU / SPEED DIAL (Quick Lead vs Full Form Lead) */}
      {/* ========================================================================= */}
      {isFabMenuOpen && (
        <TouchableOpacity
          style={styles.speedDialBackdrop}
          activeOpacity={1}
          onPress={() => setIsFabMenuOpen(false)}
        />
      )}

      {isFabMenuOpen && (
        <>
          {/* Top Option: Full Form Lead */}
          <TouchableOpacity
            style={[styles.speedDialOption, { bottom: 136 }]}
            activeOpacity={0.85}
            onPress={() => handleOpenFormWithMode('full')}
            accessibilityRole="button"
            accessibilityLabel="Open Full Form Lead"
          >
            <View style={[styles.speedDialIconBadge, { backgroundColor: '#EFF6FF' }]}>
              <Icon name="edit" size={15} color="#2563EB" />
            </View>
            <Text style={styles.speedDialText}>Full Form Lead</Text>
          </TouchableOpacity>

          {/* Bottom Option: Quick Lead */}
          <TouchableOpacity
            style={[styles.speedDialOption, { bottom: 80 }]}
            activeOpacity={0.85}
            onPress={() => handleOpenFormWithMode('quick')}
            accessibilityRole="button"
            accessibilityLabel="Open Quick Lead"
          >
            <View style={[styles.speedDialIconBadge, { backgroundColor: '#ECFDF5' }]}>
              <Icon name="sparkle" size={15} color="#059669" />
            </View>
            <Text style={styles.speedDialText}>Quick Lead</Text>
          </TouchableOpacity>
        </>
      )}

      {/* Main Floating Action Button */}
      <TouchableOpacity
        style={[
          styles.floatingActionButton,
          isFabMenuOpen && styles.floatingActionButtonActive,
        ]}
        activeOpacity={0.85}
        onPress={() => setIsFabMenuOpen(prev => !prev)}
        accessibilityRole="button"
        accessibilityLabel={isFabMenuOpen ? 'Close Lead Menu' : 'Add New Lead'}
      >
        <Icon
          name={isFabMenuOpen ? 'close' : 'plus'}
          size={18}
          color="#FFFFFF"
        />
        <Text style={styles.fabText}>{isFabMenuOpen ? 'Close' : 'New Lead'}</Text>
      </TouchableOpacity>

      {/* ========================================================================= */}
      {/* CREATE & EDIT LEAD MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isFormModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsFormModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.formModalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {isEditing
                    ? 'Edit Lead'
                    : leadFormMode === 'quick'
                    ? 'Quick Lead'
                    : 'Full Form Lead'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {isEditing
                    ? 'Update contact & requirement preferences'
                    : leadFormMode === 'quick'
                    ? 'Fast entry with essential contact & requirements'
                    : 'Comprehensive client profile & stage details'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsFormModalVisible(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Mode Switcher Tabs */}
            <View style={styles.modeSwitcherContainer}>
              <TouchableOpacity
                style={[
                  styles.modeSwitcherTab,
                  leadFormMode === 'quick' && styles.modeSwitcherTabActive,
                ]}
                onPress={() => setLeadFormMode('quick')}
                activeOpacity={0.8}
              >
                <Icon
                  name="sparkle"
                  size={14}
                  color={leadFormMode === 'quick' ? '#FFFFFF' : '#64748B'}
                />
                <Text
                  style={[
                    styles.modeSwitcherText,
                    leadFormMode === 'quick' && styles.modeSwitcherTextActive,
                  ]}
                >
                  Quick Lead
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeSwitcherTab,
                  leadFormMode === 'full' && styles.modeSwitcherTabActive,
                ]}
                onPress={() => setLeadFormMode('full')}
                activeOpacity={0.8}
              >
                <Icon
                  name="edit"
                  size={14}
                  color={leadFormMode === 'full' ? '#FFFFFF' : '#64748B'}
                />
                <Text
                  style={[
                    styles.modeSwitcherText,
                    leadFormMode === 'full' && styles.modeSwitcherTextActive,
                  ]}
                >
                  Full Form Lead
                </Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: 480, flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 28 }}
            >
              {leadFormMode === 'quick' ? (
                <>
                  {/* Quick Client Details */}
                  <Text style={styles.formSectionHeader}>CLIENT DETAILS</Text>
                  <Input
                    label="Client Full Name *"
                    placeholder="e.g. Ramesh Patel"
                    value={form.name}
                    onChangeText={text => setForm(prev => ({ ...prev, name: text }))}
                    error={
                      hasAttemptedSubmit && (!form.name || form.name.trim().length < 2)
                        ? 'Client Name * is required (min 2 chars)'
                        : undefined
                    }
                  />

                  <Input
                    label="Phone Number *"
                    placeholder="e.g. 9820144552"
                    value={form.phone}
                    onChangeText={text => setForm(prev => ({ ...prev, phone: text }))}
                    keyboardType="phone-pad"
                    error={
                      hasAttemptedSubmit && (!form.phone || form.phone.trim().length < 8)
                        ? 'Valid Phone Number * is required'
                        : undefined
                    }
                  />

                  {/* BHK Preference */}
                  <Text style={styles.formSectionHeader}>CONFIGURATION (BHK)</Text>
                  <View style={styles.chipsPickerRow}>
                    {['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Commercial'].map(b => {
                      const isSelected = form.bhkPreference === b;
                      return (
                        <TouchableOpacity
                          key={b}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          onPress={() => setForm(prev => ({ ...prev, bhkPreference: b }))}
                        >
                          <Text style={[styles.filterChipSmallText, isSelected && styles.filterChipSmallTextSelected]}>
                            {b}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Quick Estimated Budget */}
                  <Text style={styles.formSectionHeader}>ESTIMATED BUDGET (INR)</Text>
                  <Input
                    label={form.budgetMax ? `Budget (${formatPriceINR(form.budgetMax)})` : 'Approx. Budget'}
                    placeholder="e.g. 75,00,000"
                    value={form.budgetMax ? String(form.budgetMax) : ''}
                    onChangeText={text => setForm(prev => ({ ...prev, budgetMax: Number(text) || undefined }))}
                    keyboardType="numeric"
                  />

                  {/* Quick Notes */}
                  <Input
                    label="Quick Requirement / Remarks"
                    placeholder="e.g. Ready to move 2 BHK near station, budget flexible..."
                    value={form.notes || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, notes: text }))}
                    multiline
                    numberOfLines={2}
                  />

                  <View style={styles.quickLeadHintBox}>
                    <Icon name="sparkle" size={15} color="#0D9488" />
                    <Text style={styles.quickLeadHintText}>
                      Quick entry assigns pipeline stage as <Text style={{ fontWeight: '700' }}>New</Text> and priority as <Text style={{ fontWeight: '700' }}>Warm</Text>. You can edit anytime.
                    </Text>
                  </View>
                </>
              ) : (
                <>
                  {/* Client Contact Info */}
                  <Text style={styles.formSectionHeader}>CLIENT DETAILS</Text>
                  <Input
                    label="Client Full Name *"
                    placeholder="e.g. Ramesh Patel"
                    value={form.name}
                    onChangeText={text => setForm(prev => ({ ...prev, name: text }))}
                    error={
                      hasAttemptedSubmit && (!form.name || form.name.trim().length < 2)
                        ? 'Client Name * is required (min 2 chars)'
                        : undefined
                    }
                  />

                  <Input
                    label="Phone Number *"
                    placeholder="e.g. 9820144552"
                    value={form.phone}
                    onChangeText={text => setForm(prev => ({ ...prev, phone: text }))}
                    keyboardType="phone-pad"
                    error={
                      hasAttemptedSubmit && (!form.phone || form.phone.trim().length < 8)
                        ? 'Valid Phone Number * is required'
                        : undefined
                    }
                  />

                  <Input
                    label="Email Address"
                    placeholder="e.g. ramesh@example.com"
                    value={form.email || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, email: text }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />

                  {/* Requirement Purpose */}
                  <Text style={styles.formSectionHeader}>REQUIREMENT PURPOSE</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'buy', label: 'Buying' },
                      { key: 'rent', label: 'Renting' },
                      { key: 'lease', label: 'Leasing' },
                    ].map(p => {
                      const isSelected = (form.purpose || 'buy') === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          onPress={() => setForm(prev => ({ ...prev, purpose: p.key }))}
                        >
                          <Text style={[styles.filterChipSmallText, isSelected && styles.filterChipSmallTextSelected]}>
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* BHK Preference */}
                  <Text style={styles.formSectionHeader}>CONFIGURATION (BHK)</Text>
                  <View style={styles.chipsPickerRow}>
                    {['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Commercial'].map(b => {
                      const isSelected = form.bhkPreference === b;
                      return (
                        <TouchableOpacity
                          key={b}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          onPress={() => setForm(prev => ({ ...prev, bhkPreference: b }))}
                        >
                          <Text style={[styles.filterChipSmallText, isSelected && styles.filterChipSmallTextSelected]}>
                            {b}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Budget Range */}
                  <Text style={styles.formSectionHeader}>BUDGET RANGE (INR)</Text>
                  <View style={styles.formTwoColRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Input
                        label={form.budgetMin ? `Min (${formatPriceINR(form.budgetMin)})` : 'Min Budget'}
                        placeholder="e.g. 50,00,000"
                        value={form.budgetMin ? String(form.budgetMin) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, budgetMin: Number(text) || undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label={form.budgetMax ? `Max (${formatPriceINR(form.budgetMax)})` : 'Max Budget'}
                        placeholder="e.g. 1,50,00,000"
                        value={form.budgetMax ? String(form.budgetMax) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, budgetMax: Number(text) || undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  {/* Preferred Location */}
                  <Text style={styles.formSectionHeader}>PREFERRED LOCATION</Text>
                  <View style={styles.formTwoColRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Input
                        label="City"
                        placeholder="e.g. Mumbai"
                        value={form.preferredCity || ''}
                        onChangeText={text => setForm(prev => ({ ...prev, preferredCity: text }))}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Locality / Area"
                        placeholder="e.g. Borivali"
                        value={form.preferredLocality || ''}
                        onChangeText={text => setForm(prev => ({ ...prev, preferredLocality: text }))}
                      />
                    </View>
                  </View>

                  {/* Lead Priority */}
                  <Text style={styles.formSectionHeader}>LEAD PRIORITY</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'hot', label: 'Hot Lead', activeBg: '#FEF2F2', activeBorder: '#FECACA', activeText: '#DC2626' },
                      { key: 'warm', label: 'Warm Lead', activeBg: '#FFFBEB', activeBorder: '#FDE68A', activeText: '#D97706' },
                      { key: 'cold', label: 'Cold Lead', activeBg: '#F0F9FF', activeBorder: '#BAE6FD', activeText: '#0284C7' },
                    ].map(pr => {
                      const isSelected = (form.priority || 'warm') === pr.key;
                      return (
                        <TouchableOpacity
                          key={pr.key}
                          style={[
                            styles.filterChipSmall,
                            isSelected && {
                              backgroundColor: pr.activeBg,
                              borderColor: pr.activeBorder,
                              borderWidth: 1.5,
                            },
                          ]}
                          onPress={() => setForm(prev => ({ ...prev, priority: pr.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && { color: pr.activeText, fontWeight: '800' },
                            ]}
                          >
                            {pr.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Pipeline Stage */}
                  <Text style={styles.formSectionHeader}>PIPELINE STAGE</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'new', label: '1. New' },
                      { key: 'contacted', label: '2. Contacted' },
                      { key: 'qualified', label: '3. Qualified' },
                      { key: 'site_visit', label: '4. Site Visit' },
                      { key: 'negotiation', label: '5. Negotiation' },
                      { key: 'won', label: '6. Won' },
                      { key: 'lost', label: '7. Lost' },
                    ].map(st => {
                      const isSelected = (form.stage || 'new') === st.key;
                      return (
                        <TouchableOpacity
                          key={st.key}
                          style={[styles.filterChipSmall, isSelected && styles.stageChipSelected]}
                          onPress={() => setForm(prev => ({ ...prev, stage: st.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.stageChipTextSelected,
                            ]}
                          >
                            {st.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Input
                    label="Lead Notes & Remarks"
                    placeholder="Requirements, timeline, preferred amenities..."
                    value={form.notes || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, notes: text }))}
                    multiline
                    numberOfLines={3}
                  />
                </>
              )}
            </KeyboardAwareScrollView>

            <View style={styles.formModalFooter}>
              <TouchableOpacity
                style={styles.cancelFormBtn}
                onPress={() => setIsFormModalVisible(false)}
              >
                <Text style={styles.cancelFormBtnText}>Cancel</Text>
              </TouchableOpacity>

              <Button
                title={
                  isEditing
                    ? 'Save Changes'
                    : leadFormMode === 'quick'
                    ? 'Save Quick Lead'
                    : 'Create Full Lead'
                }
                onPress={handleSubmitForm}
                loading={isSubmitting}
                disabled={!isFormValid}
                accessibilityLabel={isEditing ? 'Save Changes' : 'Create Lead'}
                style={{ flex: 1, marginLeft: 10 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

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
  /* Search & Filter Row */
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
  },
  filterPillsScroll: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#132B45',
    borderColor: '#132B45',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  leadCard: {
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
  leadCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  leadCardCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  leadCardCode: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  priorityTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  priorityTagText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  stageTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  stageTagText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  leadCardName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  leadCardPhone: {
    fontSize: 12.5,
    color: '#64748B',
  },
  requirementBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  requirementText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 2,
  },
  budgetText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0D9488',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  touchpointInfo: {
    flex: 1,
  },
  touchpointCountText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
  cardQuickBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniCallBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Empty & Loading States */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
    paddingHorizontal: 24,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    color: '#64748B',
    lineHeight: 18,
  },
  loadingText: {
    fontSize: 13,
    marginTop: spacing.sm,
    color: '#64748B',
  },

  /* Floating Action Button */
  floatingActionButton: {
    position: 'absolute',
    bottom: 22,
    right: 18,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007A78',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    gap: 8,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  formModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '700',
  },
  formSectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.6,
    marginTop: 10,
    marginBottom: 8,
  },
  chipsPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChipSmall: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipSmallSelected: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterChipSmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  filterChipSmallTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stageChipSelected: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  stageChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  formTwoColRow: {
    flexDirection: 'row',
  },
  formModalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelFormBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  cancelFormBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Floating Speed Dial Menu */
  speedDialBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  speedDialOption: {
    position: 'absolute',
    right: 18,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
    gap: 8,
  },
  speedDialIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedDialText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  floatingActionButtonActive: {
    backgroundColor: '#334155',
    shadowColor: '#334155',
  },

  /* Form Mode Switcher Tabs */
  modeSwitcherContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  modeSwitcherTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  modeSwitcherTabActive: {
    backgroundColor: '#007A78',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  modeSwitcherText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modeSwitcherTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  quickLeadHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    marginBottom: 12,
    gap: 8,
  },
  quickLeadHintText: {
    flex: 1,
    fontSize: 11.5,
    color: '#0F766E',
    lineHeight: 16,
  },
});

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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView, LoadingState } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { organizationService } from '../organizations/services/organization.service';
import { IPlanDefinition } from '../organizations/interfaces/organization.interface';

const AGENCY_MODULES = [
  { code: 'HOME', label: 'Dashboard & Overview' },
  { code: 'PROPERTIES', label: 'Properties Catalog' },
  { code: 'LEADS', label: 'Lead Pipeline' },
  { code: 'VISITS', label: 'Site Visits' },
  { code: 'FOLLOW_UPS', label: 'Follow-ups' },
  { code: 'SETTINGS', label: 'Agency Settings' },
  { code: 'CONTACTS', label: 'Contacts' },
  { code: 'DEALS_COMMISSIONS', label: 'Deals & Commission' },
  { code: 'TEAM_MANAGEMENT', label: 'Team & Agents' },
  { code: 'REPORTS_ANALYTICS', label: 'Reports & Analytics' },
  { code: 'NOTIFICATIONS', label: 'Broadcast Alerts' },
];

const PLAN_AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue (Starter)
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple (Growth)
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green (Enterprise)
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange (Custom)
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
];

function getPlanAvatar(name: string, index: number) {
  const palette = PLAN_AVATAR_PALETTES[index % PLAN_AVATAR_PALETTES.length];
  const words = (name || '').trim().split(/\s+/);
  let initials = 'PL';
  if (words.length >= 2 && words[0] && words[1]) {
    initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].slice(0, 2).toUpperCase();
  } else if (words.length === 1 && words[0].length === 1) {
    initials = words[0].toUpperCase();
  }
  return { palette, initials };
}

import { PlanDetailScreen } from './PlanDetailScreen';

interface AdminPlansScreenProps {
  onBack?: () => void;
}

export const AdminPlansScreen: React.FC<AdminPlansScreenProps> = ({ onBack }) => {
  const [plans, setPlans] = useState<IPlanDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewingPlan, setViewingPlan] = useState<IPlanDefinition | null>(null);

  // Modals state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPlan, setEditingPlan] = useState<IPlanDefinition | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxUsers, setMaxUsers] = useState('5');
  const [monthlyPrice, setMonthlyPrice] = useState('1500');
  const [annualPrice, setAnnualPrice] = useState('15000');
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [isActivePlan, setIsActivePlan] = useState<boolean>(true);
  const [formError, setFormError] = useState('');

  const loadPlans = useCallback(async () => {
    try {
      setLoading(true);
      const data = await organizationService.getPlans();
      setPlans(data);
    } catch (err: any) {
      console.error('Failed to load plans:', err);
      Swal.alert('Error', 'Unable to load SaaS plans');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadPlans();
    setRefreshing(false);
  };

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  // Compute status counts for filter pills
  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const p of plans) {
      if (p.isActive === false) {
        inactive++;
      } else {
        active++;
      }
    }
    return { all: plans.length, active, inactive };
  }, [plans]);

  // Filtered plans
  const filteredPlans = useMemo(() => {
    return plans.filter(p => {
      if (statusFilter === 'active' && p.isActive === false) return false;
      if (statusFilter === 'inactive' && p.isActive !== false) return false;
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.code.toLowerCase().includes(search.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(search.toLowerCase()));
      return matchesSearch;
    });
  }, [plans, search, statusFilter]);

  const openCreateModal = () => {
    setEditingPlan(null);
    setCode('');
    setName('');
    setDescription('');
    setMaxUsers('5');
    setMonthlyPrice('1500');
    setAnnualPrice('15000');
    setSelectedModules(['HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS', 'SETTINGS']);
    setIsActivePlan(true);
    setFormError('');
    setModalVisible(true);
  };

  const openEditModal = (plan: IPlanDefinition) => {
    setEditingPlan(plan);
    setCode(plan.code);
    setName(plan.name);
    setDescription(plan.description || '');
    setMaxUsers(String(plan.maxUsers || 5));
    setMonthlyPrice(String(plan.monthlyPrice || 0));
    setAnnualPrice(String(plan.annualPrice || 0));
    setSelectedModules([...(plan.includedMenuCodes || [])]);
    setIsActivePlan(plan.isActive !== false);
    setFormError('');
    setModalVisible(true);
  };

  const toggleModule = (moduleCode: string) => {
    if (selectedModules.includes(moduleCode)) {
      setSelectedModules(selectedModules.filter(m => m !== moduleCode));
    } else {
      setSelectedModules([...selectedModules, moduleCode]);
    }
  };

  const handleSavePlan = async () => {
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');

    if (!trimmedName) {
      setFormError('Plan Name is required');
      return;
    }
    if (!editingPlan && !trimmedCode) {
      setFormError('Plan Code is required');
      return;
    }

    const parsedMaxUsers = parseInt(maxUsers, 10);
    if (isNaN(parsedMaxUsers) || parsedMaxUsers < 1) {
      setFormError('Max users must be at least 1');
      return;
    }

    const parsedMonthly = parseFloat(monthlyPrice);
    const parsedAnnual = parseFloat(annualPrice);
    if (isNaN(parsedMonthly) || parsedMonthly < 0) {
      setFormError('Monthly price must be a valid number');
      return;
    }
    if (isNaN(parsedAnnual) || parsedAnnual < 0) {
      setFormError('Annual price must be a valid number');
      return;
    }

    try {
      setSaving(true);
      setFormError('');

      if (editingPlan) {
        await organizationService.updatePlan(editingPlan.code, {
          name: trimmedName,
          description: description.trim(),
          maxUsers: parsedMaxUsers,
          monthlyPrice: parsedMonthly,
          annualPrice: parsedAnnual,
          includedMenuCodes: selectedModules,
          isActive: isActivePlan,
        });

        if (viewingPlan && viewingPlan.code === editingPlan.code) {
          setViewingPlan({
            code: editingPlan.code,
            name: trimmedName,
            description: description.trim(),
            maxUsers: parsedMaxUsers,
            monthlyPrice: parsedMonthly,
            annualPrice: parsedAnnual,
            includedMenuCodes: selectedModules,
            isActive: isActivePlan,
          });
        }

        Swal.alert('Success', 'Plan updated successfully');
      } else {
        await organizationService.createPlan({
          code: trimmedCode,
          name: trimmedName,
          description: description.trim(),
          maxUsers: parsedMaxUsers,
          monthlyPrice: parsedMonthly,
          annualPrice: parsedAnnual,
          includedMenuCodes: selectedModules,
          isActive: isActivePlan,
        });
        Swal.alert('Success', 'Plan created successfully');
      }

      setModalVisible(false);
      loadPlans();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save plan';
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = (plan: IPlanDefinition) => {
    Swal.alert(
      'Delete Plan',
      `Are you sure you want to delete "${plan.name}"? Existing organization subscriptions will retain their contract terms, but new subscriptions cannot select this tier.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await organizationService.deletePlan(plan.code);
              Swal.alert('Deleted', 'Plan removed successfully');
              setModalVisible(false);
              if (viewingPlan?.code === plan.code) {
                setViewingPlan(null);
              }
              loadPlans();
            } catch (err: any) {
              const msg = err.response?.data?.message || err.message || 'Failed to delete plan';
              Swal.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  const renderPlanItem = ({ item, index }: { item: IPlanDefinition; index: number }) => {
    const { palette, initials } = getPlanAvatar(item.name, index);
    const isFirst = index === 0;
    const isLast = index === filteredPlans.length - 1;
    const modulesCount = item.includedMenuCodes?.length || 0;

    return (
      <View
        style={[
          styles.tableRowContainer,
          isFirst && styles.tableRowFirst,
          isLast && styles.tableRowLast,
        ]}
      >
        <TouchableOpacity
          style={styles.tableRow}
          activeOpacity={0.7}
          onPress={() => setViewingPlan(item)}
        >
          {/* Left: Pastel Avatar Circle */}
          <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
            <Text style={[styles.avatarText, { color: palette.text }]}>{initials}</Text>
          </View>

          {/* Center: Plan Info */}
          <View style={styles.cardCenterCol}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.cardPlanBadgeRow}>
              <View style={styles.planMiniBadge}>
                <Text style={styles.planMiniBadgeText}>{item.code.toUpperCase()}</Text>
              </View>
              <Text style={styles.seatQuotaText}>
                👥 {item.maxUsers} Users Quota
              </Text>
            </View>
            <Text style={styles.cardMeta} numberOfLines={1}>
              ₹{Number(item.monthlyPrice).toLocaleString('en-IN')}/mo · ₹{Number(item.annualPrice).toLocaleString('en-IN')}/yr · {modulesCount} modules
            </Text>
          </View>

          {/* Right: Status Pill & Chevron */}
          <View style={styles.cardRightCol}>
            <View
              style={[
                styles.statusPillBadge,
                item.isActive === false && styles.statusPillBadgeInactive,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  item.isActive === false && styles.statusBadgeTextInactive,
                ]}
              >
                {item.isActive === false ? 'Inactive' : 'Active'}
              </Text>
            </View>

            <View style={styles.chevronWrapper}>
              <Icon name="chevron-right" size={14} color="#94A3B8" />
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderPlanModal = () => (
    <Modal
      visible={modalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setModalVisible(false)}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {editingPlan ? 'Edit Plan' : 'New Plan'}
              </Text>
              <Text style={styles.modalSub}>
                {editingPlan ? 'Update tier terms & module access' : 'Configure seat quotas, pricing & modules'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={styles.closeBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {formError ? (
            <View style={styles.errorAlert}>
              <Text style={styles.errorAlertText}>{formError}</Text>
            </View>
          ) : null}

          <KeyboardAwareScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalScroll}
          >
            <Text style={styles.sectionHeading}>PLAN SPECIFICATIONS</Text>

            <Input
              label="Plan Name *"
              placeholder="e.g. Growth Plan"
              value={name}
              onChangeText={setName}
              containerStyle={styles.inputSpacing}
            />

            <Input
              label="Plan Code *"
              placeholder="e.g. growth"
              value={code}
              onChangeText={setCode}
              editable={!editingPlan}
              autoCapitalize="none"
              containerStyle={styles.inputSpacing}
            />

            <Input
              label="Max Users / Seat Limit *"
              placeholder="e.g. 15"
              keyboardType="numeric"
              value={maxUsers}
              onChangeText={setMaxUsers}
              containerStyle={styles.inputSpacing}
            />

            <View style={styles.twoColumnRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Input
                  label="Monthly (₹) *"
                  placeholder="4500"
                  keyboardType="numeric"
                  value={monthlyPrice}
                  onChangeText={setMonthlyPrice}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Input
                  label="Annual (₹) *"
                  placeholder="45000"
                  keyboardType="numeric"
                  value={annualPrice}
                  onChangeText={setAnnualPrice}
                />
              </View>
            </View>

            <Input
              label="Description"
              placeholder="Short summary of this tier"
              value={description}
              onChangeText={setDescription}
              containerStyle={styles.inputSpacing}
            />

            {/* Status Selection (Active / Inactive) */}
            <View style={styles.statusToggleBlock}>
              <Text style={styles.statusToggleLabel}>PLAN STATUS</Text>
              <View style={styles.statusToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.statusToggleChip,
                    isActivePlan && styles.statusToggleChipActive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => setIsActivePlan(true)}
                >
                  <View
                    style={[
                      styles.statusToggleDot,
                      isActivePlan && styles.statusToggleDotActive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusToggleText,
                      isActivePlan && styles.statusToggleTextActive,
                    ]}
                  >
                    Active
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusToggleChip,
                    !isActivePlan && styles.statusToggleChipInactive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => setIsActivePlan(false)}
                >
                  <View
                    style={[
                      styles.statusToggleDot,
                      !isActivePlan && styles.statusToggleDotInactive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusToggleText,
                      !isActivePlan && styles.statusToggleTextInactive,
                    ]}
                  >
                    Inactive
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.statusToggleHelp}>
                {isActivePlan
                  ? 'Active: Plan is available for new organization onboarding and subscriptions.'
                  : 'Inactive: Plan is archived and hidden from new organization onboarding.'}
              </Text>
            </View>

            {/* Module selection */}
            <View style={styles.moduleSelectSection}>
              <Text style={styles.sectionHeading}>INCLUDED AGENCY MODULES</Text>
              <Text style={styles.moduleSelectHelp}>
                Select modules unlocked for organizations subscribed to this plan:
              </Text>
              <View style={styles.moduleCheckboxes}>
                {AGENCY_MODULES.map(module => {
                  const isSelected = selectedModules.includes(module.code);
                  return (
                    <TouchableOpacity
                      key={module.code}
                      style={[
                        styles.moduleToggleChip,
                        isSelected && styles.moduleToggleChipActive,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => toggleModule(module.code)}
                    >
                      <Text
                        style={[
                          styles.moduleToggleText,
                          isSelected && styles.moduleToggleTextActive,
                        ]}
                      >
                        {isSelected ? '✓ ' : '+ '}
                        {module.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Delete button if editing */}
            {editingPlan && (
              <TouchableOpacity
                style={styles.deletePlanButton}
                activeOpacity={0.8}
                onPress={() => handleDeletePlan(editingPlan)}
              >
                <Text style={styles.deletePlanButtonText}>Delete Plan</Text>
              </TouchableOpacity>
            )}
          </KeyboardAwareScrollView>

          {/* Bottom Actions */}
          <View style={styles.modalActionsRow}>
            <Button
              title="Cancel"
              variant="outline"
              onPress={() => setModalVisible(false)}
              style={styles.actionBtnOutline}
            />
            <Button
              title={saving ? 'Saving...' : editingPlan ? 'Save Changes' : 'Create Plan'}
              variant="primary"
              loading={saving}
              onPress={handleSavePlan}
              style={styles.actionBtnPrimary}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  if (viewingPlan) {
    return (
      <View style={styles.container}>
        <PlanDetailScreen
          plan={viewingPlan}
          onBack={() => setViewingPlan(null)}
          onEdit={() => openEditModal(viewingPlan)}
          onDelete={() => handleDeletePlan(viewingPlan)}
        />
        {renderPlanModal()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Plans & Pricing</Text>
          <Text style={styles.headerSub}>
            {counts.all} plans • {counts.active} active
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={openCreateModal}>
          <Text style={styles.addBtnText}>+ Create</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search plan name or code..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="x" size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'active', label: `Active (${counts.active})` },
              { key: 'inactive', label: `Inactive (${counts.inactive})` },
            ] as const
          ).map(tab => {
            const active = statusFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setStatusFilter(tab.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredPlans}
        keyExtractor={item => item.code}
        renderItem={renderPlanItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#0D9488"
          />
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState message="Loading SaaS plans..." accentColor="#7C3AED" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="briefcase" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Plans Found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No plans match your search query.'
                  : statusFilter === 'inactive'
                  ? 'No inactive plans. All configured subscription tiers are currently active.'
                  : statusFilter === 'active'
                  ? 'No active plans found.'
                  : 'Tap "+ Create" to configure your first subscription plan.'}
              </Text>
            </View>
          )
        }
      />

      {/* Create / Edit Plan Modal */}
      {renderPlanModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  titleWrap: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 1 },
  addBtn: { backgroundColor: '#0D9488', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  commandStrip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  searchBox: {
    height: 38,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 0 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    height: 28,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  filterPillText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filterPillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  listContainer: {
    padding: spacing.md,
    paddingBottom: 32,
  },

  /* Card Styling matching TeamScreen */
  tableRowContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    marginBottom: 12,
    elevation: 1,
  },
  tableRowFirst: {},
  tableRowLast: {},
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  tableDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardCenterCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  cardPlanBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 2,
  },
  planMiniBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginRight: 6,
  },
  planMiniBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338CA',
  },
  seatQuotaText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  cardMeta: {
    fontSize: 11.5,
    color: '#94A3B8',
    fontWeight: '400',
  },
  cardRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 42,
    paddingLeft: 8,
  },
  statusPillBadge: {
    backgroundColor: '#E6F7F2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusPillBadgeInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#00875A',
  },
  statusBadgeTextInactive: {
    color: '#64748B',
  },
  chevronWrapper: {
    padding: 2,
  },

  /* Floating Action Button (FAB) */
  floatingActionButton: {
    position: 'absolute',
    bottom: 22,
    right: 18,
    backgroundColor: '#007A78',
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
    marginLeft: 7,
  },

  /* Empty state */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
    paddingHorizontal: spacing.xl,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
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
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: spacing.sm,
  },

  /* Modal styles matching unified design */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    padding: spacing.lg,
    paddingBottom: Platform.OS === 'android' ? 24 : spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '700',
  },
  errorAlert: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: spacing.sm,
    padding: 8,
  },
  errorAlertText: {
    fontSize: 12,
    color: '#DC2626',
  },
  modalScroll: {
    paddingBottom: 24,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#007A78',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  inputSpacing: {
    marginBottom: spacing.sm,
  },
  twoColumnRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  moduleSelectSection: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  moduleSelectHelp: {
    fontSize: 11.5,
    color: '#64748B',
    marginBottom: spacing.sm,
  },
  moduleCheckboxes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  moduleToggleChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  moduleToggleChipActive: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0284C7',
  },
  moduleToggleText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '500',
  },
  moduleToggleTextActive: {
    color: '#0369A1',
    fontWeight: '700',
  },
  deletePlanButton: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deletePlanButtonText: {
    color: '#DC2626',
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalActionsRow: {
    flexDirection: 'row',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  actionBtnOutline: {
    flex: 1,
    height: 44,
  },
  actionBtnPrimary: {
    flex: 1.5,
    height: 44,
  },

  /* Status Toggle in Modal */
  statusToggleBlock: {
    marginBottom: 16,
  },
  statusToggleLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  statusToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  statusToggleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  statusToggleChipActive: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  statusToggleChipInactive: {
    borderColor: '#94A3B8',
    backgroundColor: '#F1F5F9',
  },
  statusToggleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
    marginRight: 6,
  },
  statusToggleDotActive: {
    backgroundColor: '#10B981',
  },
  statusToggleDotInactive: {
    backgroundColor: '#64748B',
  },
  statusToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  statusToggleTextActive: {
    color: '#065F46',
    fontWeight: '700',
  },
  statusToggleTextInactive: {
    color: '#334155',
    fontWeight: '700',
  },
  statusToggleHelp: {
    fontSize: 11.5,
    color: '#94A3B8',
    lineHeight: 16,
  },
});

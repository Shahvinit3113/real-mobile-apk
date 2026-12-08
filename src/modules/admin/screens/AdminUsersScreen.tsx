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
  BackHandler,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView } from '../../../components/common';
import { colors, spacing, typography } from '../../../theme';
import { organizationService } from '../organizations/services/organization.service';
import { IOrganizationItem } from '../organizations/interfaces/organization.interface';
import { adminUsersService, IAdminUserItem } from '../services/adminUsers.service';

interface AdminUsersScreenProps {
  onBack?: () => void;
}

const AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
];

function getAvatarDetails(name: string, index: number) {
  const palette = AVATAR_PALETTES[index % AVATAR_PALETTES.length];
  const parts = (name || '').trim().split(/\s+/);
  let initials = 'US';
  if (parts.length >= 2 && parts[0] && parts[1]) {
    initials = `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  } else if (parts.length === 1 && parts[0].length >= 2) {
    initials = parts[0].slice(0, 2).toUpperCase();
  } else if (parts.length === 1 && parts[0].length === 1) {
    initials = parts[0].toUpperCase();
  }
  return { palette, initials };
}

export const AdminUsersScreen: React.FC<AdminUsersScreenProps> = ({ onBack }) => {
  // Organizations state
  const [organizations, setOrganizations] = useState<IOrganizationItem[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<IOrganizationItem | null>(null);
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false);
  const [orgSearchText, setOrgSearchText] = useState('');
  const [isLoadingOrgs, setIsLoadingOrgs] = useState(true);

  // Users state
  const [users, setUsers] = useState<IAdminUserItem[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Read (View Details) state
  const [selectedUser, setSelectedUser] = useState<IAdminUserItem | null>(null);
  const [isViewModalVisible, setIsViewModalVisible] = useState(false);

  // Edit state
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<IAdminUserItem | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    isActive: 1,
  });
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // 1. Fetch all organizations on mount
  const fetchOrganizations = useCallback(async () => {
    try {
      setIsLoadingOrgs(true);
      const res = await organizationService.listOrganizations({ page: 1, limit: 100, status: 'all' });
      const orgList = res.data || [];
      setOrganizations(orgList);

      if (orgList.length > 0) {
        setSelectedOrg(prev => prev || orgList[0]);
      }
    } catch (err) {
      console.error('Error fetching organizations:', err);
      Alert.alert('Error', 'Unable to load organizations list.');
    } finally {
      setIsLoadingOrgs(false);
    }
  }, []);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  // 2. Fetch users whenever selected organization changes
  const fetchUsers = useCallback(
    async (showRefreshIndicator = false) => {
      if (!selectedOrg) return;

      try {
        if (showRefreshIndicator) {
          setIsRefreshing(true);
        } else {
          setIsLoadingUsers(true);
        }

        const res = await adminUsersService.listUsers({
          tenantUid: selectedOrg.uid,
          limit: 100,
          status: 'all',
        });
        setUsers(res.data || []);
      } catch (err) {
        console.error('Error fetching users:', err);
        setUsers([]);
      } finally {
        setIsLoadingUsers(false);
        setIsRefreshing(false);
      }
    },
    [selectedOrg]
  );

  useEffect(() => {
    if (selectedOrg) {
      fetchUsers();
    }
  }, [selectedOrg, fetchUsers]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isOrgDropdownOpen) {
        setIsOrgDropdownOpen(false);
        return true;
      }
      if (isViewModalVisible) {
        setIsViewModalVisible(false);
        return true;
      }
      if (isEditModalVisible) {
        setIsEditModalVisible(false);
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
  }, [isOrgDropdownOpen, isViewModalVisible, isEditModalVisible, onBack]);

  // Filtered users by search keyword and status pill
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim().toLowerCase();
      const s = search.toLowerCase();
      const matchSearch =
        !search ||
        fullName.includes(s) ||
        (u.email && u.email.toLowerCase().includes(s)) ||
        (u.roleName && u.roleName.toLowerCase().includes(s)) ||
        (u.phone && u.phone.toLowerCase().includes(s));

      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && u.isActive === 1) ||
        (statusFilter === 'inactive' && u.isActive === 0);

      return matchSearch && matchStatus;
    });
  }, [users, search, statusFilter]);

  // Filtered organizations for dropdown modal
  const filteredOrganizations = useMemo(() => {
    if (!orgSearchText) return organizations;
    const q = orgSearchText.toLowerCase();
    return organizations.filter(
      o => o.name.toLowerCase().includes(q) || (o.code && o.code.toLowerCase().includes(q))
    );
  }, [organizations, orgSearchText]);

  // READ Action: Open View Modal
  const handleOpenUserDetail = (user: IAdminUserItem) => {
    setSelectedUser(user);
    setIsViewModalVisible(true);
  };

  // EDIT Action: Open Edit Modal
  const handleOpenEdit = (user: IAdminUserItem) => {
    setEditingUser(user);
    setEditForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      isActive: user.isActive === 1 ? 1 : 0,
    });
    setIsViewModalVisible(false);
    setIsEditModalVisible(true);
  };

  // EDIT Action: Save Submit
  const handleSaveEdit = async () => {
    if (!editingUser || !selectedOrg) return;

    if (!editForm.firstName.trim()) {
      Alert.alert('Validation Error', 'First name is required.');
      return;
    }

    try {
      setIsSubmittingEdit(true);
      await adminUsersService.updateUser(editingUser.uid, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim() || undefined,
        phone: editForm.phone.trim() || undefined,
        isActive: editForm.isActive,
        tenantUid: selectedOrg.uid,
      });

      Alert.alert('Success', 'User profile updated successfully.');
      setIsEditModalVisible(false);
      setEditingUser(null);
      fetchUsers();
    } catch (err: any) {
      console.error('Error updating user:', err);
      Alert.alert('Update Failed', err?.message || 'Unable to update user.');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // DELETE Action: Confirm & Delete
  const handleDeleteUser = (user: IAdminUserItem) => {
    if (!selectedOrg) return;

    const displayName = `${user.firstName} ${user.lastName || ''}`.trim();
    Alert.alert(
      'Delete User',
      `Are you sure you want to delete ${displayName}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminUsersService.deleteUser(user.uid, selectedOrg.uid);
              Alert.alert('Deleted', `${displayName} has been removed.`);
              setIsViewModalVisible(false);
              fetchUsers();
            } catch (err: any) {
              console.error('Error deleting user:', err);
              Alert.alert('Error', err?.message || 'Failed to delete user.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Users List with Header */}
      <FlatList
        data={filteredUsers}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchUsers(true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Top Screen Title & Notification Bell */}
            <View style={styles.topHeaderRow}>
              <Text style={styles.screenTitle}>Users</Text>
              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() => Alert.alert('Notifications', 'All systems operational. No pending alerts.')}
              >
                <Icon name="bell" size={20} color="#0F172A" />
                <View style={styles.bellBadgeDot} />
              </TouchableOpacity>
            </View>

            {/* Organization Select Filter Dropdown */}
            <View style={styles.orgSelectorWrapper}>
              <Text style={styles.orgSelectorLabel}>SELECT ORGANIZATION</Text>
              <TouchableOpacity
                style={styles.orgDropdownButton}
                activeOpacity={0.8}
                onPress={() => setIsOrgDropdownOpen(true)}
              >
                <View style={styles.orgIconWrapper}>
                  <Icon name="building" size={18} color="#007A78" />
                </View>

                <View style={styles.orgSelectedInfo}>
                  <Text style={styles.orgSelectedName} numberOfLines={1}>
                    {isLoadingOrgs
                      ? 'Loading organizations...'
                      : selectedOrg
                      ? selectedOrg.name
                      : 'No organization available'}
                  </Text>
                  {selectedOrg && (
                    <Text style={styles.orgSelectedSub}>
                      Code: {selectedOrg.code || 'N/A'} · {selectedOrg.userCount ?? users.length} Members
                    </Text>
                  )}
                </View>

                <View style={styles.dropdownChevronBox}>
                  <Icon name="chevron-down" size={14} color="#64748B" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Search Bar & Filter Row */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search name, email or role"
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
                onPress={() => setIsOrgDropdownOpen(true)}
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
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'all' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('all')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  All ({users.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'active' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('active')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'active' && styles.filterChipTextActive,
                  ]}
                >
                  Active ({users.filter(u => u.isActive === 1).length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'inactive' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('inactive')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'inactive' && styles.filterChipTextActive,
                  ]}
                >
                  Inactive ({users.filter(u => u.isActive === 0).length})
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        }
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === filteredUsers.length - 1;
          const fullName = `${item.firstName} ${item.lastName || ''}`.trim();
          const { palette, initials } = getAvatarDetails(fullName, index);
          const isActive = item.isActive === 1;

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
                onPress={() => handleOpenUserDetail(item)}
              >
                {/* Left: Pastel Avatar with Initials */}
                <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.avatarText, { color: palette.text }]}>{initials}</Text>
                </View>

                {/* Center: Info Column */}
                <View style={styles.cardCenterCol}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {fullName}
                  </Text>
                  <Text style={styles.cardSubtitle} numberOfLines={1}>
                    {item.roleName || 'Member'} · {selectedOrg?.name || 'Organization'}
                  </Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {item.email}
                  </Text>
                </View>

                {/* Right: Status Pill & Chevron */}
                <View style={styles.cardRightCol}>
                  <View
                    style={[
                      styles.statusPillBadge,
                      { backgroundColor: isActive ? '#E6F7F2' : '#F1F5F9' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: isActive ? '#00875A' : '#64748B' },
                      ]}
                    >
                      {isActive ? 'Active' : 'Inactive'}
                    </Text>
                  </View>

                  <View style={styles.chevronWrapper}>
                    <Icon name="chevron-right" size={14} color="#94A3B8" />
                  </View>
                </View>
              </TouchableOpacity>

              {!isLast && <View style={styles.tableDivider} />}
            </View>
          );
        }}
        ListEmptyComponent={
          isLoadingUsers ? (
            <View style={styles.emptyContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading organization users...</Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="users" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Users Found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No users match your search criteria.'
                  : `No users currently belong to ${selectedOrg?.name || 'this organization'}.`}
              </Text>
            </View>
          )
        }
      />

      {/* ========================================================================= */}
      {/* MODAL 1: ORGANIZATION SELECTOR DROPDOWN MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isOrgDropdownOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsOrgDropdownOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={{ flex: 1, justifyContent: 'flex-end' }}
            activeOpacity={1}
            onPress={() => setIsOrgDropdownOpen(false)}
          >
            <View
              style={styles.orgModalSheet}
              onStartShouldSetResponder={() => true}
            >
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select Organization</Text>
                <Text style={styles.modalSubtitle}>
                  Choose an organization to view and manage its users
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsOrgDropdownOpen(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Search inside organization modal */}
            <View style={styles.orgModalSearchBox}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.orgModalSearchInput}
                placeholder="Search organizations by name or code..."
                placeholderTextColor="#94A3B8"
                value={orgSearchText}
                onChangeText={setOrgSearchText}
              />
              {orgSearchText.length > 0 && (
                <TouchableOpacity onPress={() => setOrgSearchText('')}>
                  <Text style={styles.clearSearchText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Organizations list */}
            <FlatList
              data={filteredOrganizations}
              keyExtractor={item => item.uid}
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 360 }}
              renderItem={({ item, index }) => {
                const isSelected = selectedOrg?.uid === item.uid;
                const { palette, initials } = getAvatarDetails(item.name, index);

                return (
                  <TouchableOpacity
                    style={[
                      styles.orgOptionRow,
                      isSelected && styles.orgOptionRowSelected,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      setSelectedOrg(item);
                      setIsOrgDropdownOpen(false);
                      setOrgSearchText('');
                    }}
                  >
                    <View style={[styles.avatarCircleSmall, { backgroundColor: palette.bg }]}>
                      <Text style={[styles.avatarTextSmall, { color: palette.text }]}>{initials}</Text>
                    </View>

                    <View style={styles.orgOptionTextCol}>
                      <Text style={[styles.orgOptionName, isSelected && styles.orgOptionNameSelected]}>
                        {item.name}
                      </Text>
                      <Text style={styles.orgOptionMeta}>
                        Code: {item.code || 'N/A'} · {item.userCount ?? 1} Members
                      </Text>
                    </View>

                    {isSelected ? (
                      <View style={styles.selectedCheckBadge}>
                        <Icon name="check" size={14} color="#FFFFFF" />
                      </View>
                    ) : (
                      <Icon name="chevron-right" size={14} color="#CBD5E1" />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>

      {/* ========================================================================= */}
      {/* MODAL 2: USER DETAILS (READ) MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isViewModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsViewModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsViewModalVisible(false)}
        >
          <View
            style={styles.detailModalCard}
            onStartShouldSetResponder={() => true}
          >
            {selectedUser && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>User Details</Text>
                  <TouchableOpacity
                    onPress={() => setIsViewModalVisible(false)}
                    style={styles.closeBtn}
                  >
                    <Text style={styles.closeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>

                {/* User Avatar & Name Banner */}
                <View style={styles.detailUserBanner}>
                  <View style={[styles.detailAvatarCircle, { backgroundColor: '#E0F2FE' }]}>
                    <Text style={styles.detailAvatarText}>
                      {getAvatarDetails(
                        `${selectedUser.firstName} ${selectedUser.lastName || ''}`,
                        0
                      ).initials}
                    </Text>
                  </View>
                  <View style={styles.detailNameCol}>
                    <Text style={styles.detailUserName}>
                      {selectedUser.firstName} {selectedUser.lastName || ''}
                    </Text>
                    <View style={styles.detailRoleRow}>
                      <View style={styles.detailRoleBadge}>
                        <Text style={styles.detailRoleText}>{selectedUser.roleName || 'Member'}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusPillBadge,
                          {
                            backgroundColor:
                              selectedUser.isActive === 1 ? '#E6F7F2' : '#F1F5F9',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            {
                              color:
                                selectedUser.isActive === 1 ? '#00875A' : '#64748B',
                            },
                          ]}
                        >
                          {selectedUser.isActive === 1 ? 'Active' : 'Inactive'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Detail Information Fields */}
                <View style={styles.detailInfoBox}>
                  <View style={styles.detailInfoRow}>
                    <Text style={styles.detailInfoLabel}>Organization</Text>
                    <Text style={styles.detailInfoValue}>{selectedOrg?.name || 'N/A'}</Text>
                  </View>

                  <View style={styles.detailDivider} />

                  <View style={styles.detailInfoRow}>
                    <Text style={styles.detailInfoLabel}>Email</Text>
                    <Text style={styles.detailInfoValue}>{selectedUser.email}</Text>
                  </View>

                  <View style={styles.detailDivider} />

                  <View style={styles.detailInfoRow}>
                    <Text style={styles.detailInfoLabel}>Phone</Text>
                    <Text style={styles.detailInfoValue}>
                      {selectedUser.phone || 'Not specified'}
                    </Text>
                  </View>

                  <View style={styles.detailDivider} />

                  <View style={styles.detailInfoRow}>
                    <Text style={styles.detailInfoLabel}>Member Since</Text>
                    <Text style={styles.detailInfoValue}>
                      {selectedUser.createdAt
                        ? new Date(selectedUser.createdAt).toLocaleDateString()
                        : 'Recent'}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons: Edit and Delete */}
                <View style={styles.detailActionRow}>
                  <TouchableOpacity
                    style={styles.deleteActionBtn}
                    activeOpacity={0.8}
                    onPress={() => handleDeleteUser(selectedUser)}
                  >
                    <Text style={styles.deleteActionBtnText}>Delete User</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editActionBtn}
                    activeOpacity={0.8}
                    onPress={() => handleOpenEdit(selectedUser)}
                  >
                    <Text style={styles.editActionBtnText}>Edit User</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 3: EDIT USER MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.editModalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Edit User</Text>
                <Text style={styles.modalSubtitle}>
                  Update user information for {selectedOrg?.name}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsEditModalVisible(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              <Input
                label="First Name *"
                placeholder="e.g. John"
                value={editForm.firstName}
                onChangeText={text => setEditForm(prev => ({ ...prev, firstName: text }))}
              />

              <Input
                label="Last Name"
                placeholder="e.g. Doe"
                value={editForm.lastName}
                onChangeText={text => setEditForm(prev => ({ ...prev, lastName: text }))}
              />

              <Input
                label="Phone Number"
                placeholder="e.g. +1 555 123 4567"
                value={editForm.phone}
                onChangeText={text => setEditForm(prev => ({ ...prev, phone: text }))}
                keyboardType="phone-pad"
              />

              {/* Status Toggle */}
              <Text style={styles.formSectionLabel}>ACCOUNT STATUS</Text>
              <View style={styles.statusToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.statusToggleBtn,
                    editForm.isActive === 1 && styles.statusToggleBtnActive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => setEditForm(prev => ({ ...prev, isActive: 1 }))}
                >
                  <Text
                    style={[
                      styles.statusToggleBtnText,
                      editForm.isActive === 1 && styles.statusToggleBtnTextActive,
                    ]}
                  >
                    Active
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.statusToggleBtn,
                    editForm.isActive === 0 && styles.statusToggleBtnInactive,
                  ]}
                  activeOpacity={0.7}
                  onPress={() => setEditForm(prev => ({ ...prev, isActive: 0 }))}
                >
                  <Text
                    style={[
                      styles.statusToggleBtnText,
                      editForm.isActive === 0 && styles.statusToggleBtnTextInactive,
                    ]}
                  >
                    Inactive
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Buttons */}
              <View style={styles.formBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.7}
                  onPress={() => setIsEditModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <Button
                  title="Save Changes"
                  onPress={handleSaveEdit}
                  loading={isSubmittingEdit}
                  style={{ flex: 1, marginLeft: spacing.sm }}
                />
              </View>
            </KeyboardAwareScrollView>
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
    paddingBottom: 40,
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
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 11,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },

  /* Organization Selector Dropdown */
  orgSelectorWrapper: {
    marginBottom: 14,
  },
  orgSelectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginLeft: 2,
  },
  orgDropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#007A78',
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  orgIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E6F7F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  orgSelectedInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  orgSelectedName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  orgSelectedSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#007A78',
    marginTop: 2,
  },
  dropdownChevronBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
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

  /* Unified Table Row Styling */
  tableRowContainer: {
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#EAECF0',
  },
  tableRowFirst: {
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  tableRowLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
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
  cardSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 2,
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  chevronWrapper: {
    padding: 2,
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

  /* Modal Base Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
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
    fontWeight: '700',
    color: '#64748B',
  },

  /* Org Dropdown Modal Sheet */
  orgModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  orgModalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 12,
  },
  orgModalSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13.5,
    color: '#0F172A',
  },
  orgOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  orgOptionRowSelected: {
    backgroundColor: '#E6F7F2',
    borderColor: '#007A78',
  },
  avatarCircleSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarTextSmall: {
    fontSize: 12,
    fontWeight: '800',
  },
  orgOptionTextCol: {
    flex: 1,
  },
  orgOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  orgOptionNameSelected: {
    color: '#007A78',
  },
  orgOptionMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  selectedCheckBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#007A78',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* User Detail Modal Card */
  detailModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  detailUserBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  detailAvatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  detailAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0284C7',
  },
  detailNameCol: {
    flex: 1,
  },
  detailUserName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  detailRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailRoleBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  detailRoleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  detailInfoBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 18,
  },
  detailInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  detailInfoLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  detailInfoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  detailDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  detailActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  deleteActionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
  editActionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#007A78',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  editActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Edit Modal Card */
  editModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  formSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 4,
  },
  statusToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statusToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusToggleBtnActive: {
    backgroundColor: '#E6F7F2',
    borderColor: '#007A78',
  },
  statusToggleBtnInactive: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  statusToggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  statusToggleBtnTextActive: {
    color: '#007A78',
    fontWeight: '700',
  },
  statusToggleBtnTextInactive: {
    color: '#DC2626',
    fontWeight: '700',
  },
  formBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
});

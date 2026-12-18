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
  BackHandler,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView, LoadingState } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { useAuth } from '../../auth/hooks/useAuth';
import { adminUsersService, IAdminUserItem } from '../../admin/services/adminUsers.service';
import { roleService } from '../../admin/services/role.service';
import { IRoleItem } from '../../admin/interfaces/role.interface';

interface OrganizationUsersScreenProps {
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

export const OrganizationUsersScreen: React.FC<OrganizationUsersScreenProps> = ({ onBack }) => {
  const { user } = useAuth();
  const maxSeats = user?.tenantMaxUsers !== undefined ? Number(user.tenantMaxUsers) : 5;

  const [users, setUsers] = useState<IAdminUserItem[]>([]);
  const [roles, setRoles] = useState<IRoleItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal states
  const [selectedUser, setSelectedUser] = useState<IAdminUserItem | null>(null);
  const [isViewModalVisible, setIsViewModalVisible] = useState<boolean>(false);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState<boolean>(false);

  // Form states
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    roleUid: '',
  });

  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    roleUid: '',
    isActive: 1,
  });

  // 1. Fetch agency users
  const fetchUsers = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const res = await adminUsersService.listUsers({
        page: 1,
        limit: 100,
        status: 'all',
      });
      setUsers(res.data || []);
    } catch (err: any) {
      console.error('Error fetching agency users:', err);
      Swal.alert('Error', err?.message || 'Unable to load team users.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // 2. Fetch agency roles
  const fetchRoles = useCallback(async () => {
    try {
      const fetchedRoles = await roleService.getAllRoles('active');
      setRoles(fetchedRoles);
    } catch (e) {
      console.log('Failed to fetch agency roles:', e);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchRoles();
  }, [fetchUsers, fetchRoles]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isViewModalVisible) {
        setIsViewModalVisible(false);
        return true;
      }
      if (isCreateModalVisible) {
        setIsCreateModalVisible(false);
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
  }, [isViewModalVisible, isCreateModalVisible, isEditModalVisible, onBack]);

  // Quota calculation
  const activeUsersCount = useMemo(() => {
    return users.filter(u => u.isActive === 1 && u.isDeleted === 0).length;
  }, [users]);

  const isQuotaFull = activeUsersCount >= maxSeats;

  // Filter counts matching AdminUsersScreen & AdminPlansScreen
  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const u of users) {
      if (u.isActive === 0 || u.isDeleted === 1) {
        inactive++;
      } else {
        active++;
      }
    }
    return { all: users.length, active, inactive };
  }, [users]);

  // Filtered users matching search keyword & status filter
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

      const isInactive = u.isActive === 0 || u.isDeleted === 1;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && !isInactive) ||
        (statusFilter === 'inactive' && isInactive);

      return matchSearch && matchStatus;
    });
  }, [users, search, statusFilter]);

  // Handle open view modal
  const handleOpenUserDetail = (targetUser: IAdminUserItem) => {
    setSelectedUser(targetUser);
    setIsViewModalVisible(true);
  };

  // Handle open edit modal
  const handleOpenEdit = (targetUser: IAdminUserItem) => {
    setSelectedUser(targetUser);
    setEditForm({
      firstName: targetUser.firstName || '',
      lastName: targetUser.lastName || '',
      phone: targetUser.phone || '',
      roleUid: targetUser.roleUid || '',
      isActive: targetUser.isActive === 1 ? 1 : 0,
    });
    setIsViewModalVisible(false);
    setIsEditModalVisible(true);
  };

  // Handle open create modal
  const handleOpenCreateModal = () => {
    if (isQuotaFull) {
      Swal.alert(
        'Seat Limit Reached',
        `Your agency has utilized all ${maxSeats} user seats (${activeUsersCount}/${maxSeats}). Please contact platform admin to upgrade your subscription plan.`,
        [{ text: 'OK' }]
      );
      return;
    }

    const defaultRole =
      roles.find(r => r.name.toLowerCase() === 'agent' || r.name.toLowerCase() === 'user') ||
      roles[0];

    setCreateForm({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      roleUid: defaultRole ? defaultRole.uid : '',
    });
    setIsCreateModalVisible(true);
  };

  // Submit Create
  const handleCreateSubmit = async () => {
    if (!createForm.firstName.trim()) {
      Swal.alert('Validation Error', 'First name is required.');
      return;
    }
    if (!createForm.email.trim()) {
      Swal.alert('Validation Error', 'Email address is required.');
      return;
    }
    if (!createForm.password || createForm.password.length < 6) {
      Swal.alert('Validation Error', 'Password must be at least 6 characters.');
      return;
    }
    if (!createForm.roleUid) {
      Swal.alert('Validation Error', 'Please select a role.');
      return;
    }

    try {
      setIsSubmitting(true);
      await adminUsersService.createUser({
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim() || undefined,
        email: createForm.email.trim().toLowerCase(),
        password: createForm.password,
        phone: createForm.phone.trim() || undefined,
        roleUid: createForm.roleUid,
      });

      Swal.alert('Success', 'Team member added successfully!');
      setIsCreateModalVisible(false);
      fetchUsers();
    } catch (err: any) {
      console.error('Error creating user:', err);
      Swal.alert('Failed to Add User', err?.response?.data?.message || err?.message || 'Could not add team member.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Edit
  const handleEditSubmit = async () => {
    if (!selectedUser) return;
    if (!editForm.firstName.trim()) {
      Swal.alert('Validation Error', 'First name is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      await adminUsersService.updateUser(selectedUser.uid, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim() || undefined,
        phone: editForm.phone.trim() || undefined,
        roleUid: editForm.roleUid || undefined,
        isActive: editForm.isActive,
      });

      Swal.alert('Success', 'User profile updated successfully.');
      setIsEditModalVisible(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (err: any) {
      console.error('Error updating user:', err);
      Swal.alert('Update Failed', err?.response?.data?.message || err?.message || 'Unable to update user profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete User
  const handleDeleteUser = (targetUser: IAdminUserItem) => {
    if (targetUser.uid === user?.uid) {
      Swal.alert('Action Denied', 'You cannot remove your own active account.');
      return;
    }

    const displayName = `${targetUser.firstName} ${targetUser.lastName || ''}`.trim();
    Swal.alert(
      'Remove Member',
      `Are you sure you want to remove "${displayName}" from your agency?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await adminUsersService.deleteUser(targetUser.uid);
              Swal.alert('Removed', `${displayName} has been removed from your team.`);
              setIsViewModalVisible(false);
              fetchUsers();
            } catch (err: any) {
              console.error('Error deleting user:', err);
              Swal.alert('Error', err?.response?.data?.message || err?.message || 'Failed to remove user.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Users</Text>
          <Text style={styles.headerSub}>
            {counts.all} members • {activeUsersCount}/{maxSeats} seats
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, isQuotaFull && styles.addBtnDisabled]}
          activeOpacity={0.8}
          onPress={handleOpenCreateModal}
        >
          <Text style={styles.addBtnText}>+ New Member</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search name, email or role..."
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
        data={filteredUsers}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchUsers(true)}
            tintColor="#0D9488"
          />
        }
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === filteredUsers.length - 1;
          const fullName = `${item.firstName} ${item.lastName || ''}`.trim();
          const { palette, initials } = getAvatarDetails(fullName, index);
          const isActive = item.isActive === 1 && item.isDeleted === 0;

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
                  <View style={styles.cardRoleRow}>
                    <View style={styles.planMiniBadge}>
                      <Text style={styles.planMiniBadgeText}>
                        {(item.roleName || 'MEMBER').toUpperCase()}
                      </Text>
                    </View>
                    {item.phone ? (
                      <Text style={styles.phoneMetaText} numberOfLines={1}>
                        📞 {item.phone}
                      </Text>
                    ) : null}
                  </View>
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
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <LoadingState message="Loading team users..." accentColor="#0D9488" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="users" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Members Found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No members match your search criteria.'
                  : `No team members currently belong to ${user?.tenantName || 'your agency'}.`}
              </Text>
            </View>
          )
        }
      />

      {/* ========================================================================= */}
      {/* MODAL 1: USER DETAILS (READ) MODAL */}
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
                        <Text style={styles.detailRoleText}>
                          {(selectedUser.roleName || 'Member').toUpperCase()}
                        </Text>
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
                    <Text style={styles.detailInfoLabel}>Agency</Text>
                    <Text style={styles.detailInfoValue}>{user?.tenantName || 'Agency'}</Text>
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
      {/* MODAL 2: EDIT USER MODAL */}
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
                  Update user profile for {user?.tenantName || 'Agency'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsEditModalVisible(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }}>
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

              {/* Role Selection */}
              <Text style={styles.formSectionLabel}>ASSIGN ROLE *</Text>
              <View style={styles.rolePickerRow}>
                {roles.map(r => {
                  const isSelected = editForm.roleUid === r.uid;
                  return (
                    <TouchableOpacity
                      key={r.uid}
                      style={[
                        styles.roleChip,
                        isSelected && styles.roleChipSelected,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => setEditForm(prev => ({ ...prev, roleUid: r.uid }))}
                    >
                      <Text
                        style={[
                          styles.roleChipText,
                          isSelected && styles.roleChipTextSelected,
                        ]}
                      >
                        {r.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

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
                  onPress={handleEditSubmit}
                  loading={isSubmitting}
                  style={{ flex: 1, marginLeft: spacing.sm }}
                />
              </View>
            </KeyboardAwareScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 3: CREATE USER MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isCreateModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsCreateModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.editModalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>New Member</Text>
                <Text style={styles.modalSubtitle}>
                  Add a new member to {user?.tenantName || 'your agency'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsCreateModalVisible(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }}>
              <Input
                label="First Name *"
                placeholder="e.g. John"
                value={createForm.firstName}
                onChangeText={text => setCreateForm(prev => ({ ...prev, firstName: text }))}
              />

              <Input
                label="Last Name"
                placeholder="e.g. Doe"
                value={createForm.lastName}
                onChangeText={text => setCreateForm(prev => ({ ...prev, lastName: text }))}
              />

              <Input
                label="Email Address *"
                placeholder="e.g. john.doe@agency.com"
                value={createForm.email}
                onChangeText={text => setCreateForm(prev => ({ ...prev, email: text }))}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Input
                label="Password *"
                placeholder="Minimum 6 characters"
                value={createForm.password}
                onChangeText={text => setCreateForm(prev => ({ ...prev, password: text }))}
                secureTextEntry
              />

              <Input
                label="Phone Number"
                placeholder="e.g. +1 555 123 4567"
                value={createForm.phone}
                onChangeText={text => setCreateForm(prev => ({ ...prev, phone: text }))}
                keyboardType="phone-pad"
              />

              {/* Role Selection */}
              <Text style={styles.formSectionLabel}>ASSIGN ROLE *</Text>
              <View style={styles.rolePickerRow}>
                {roles.map(r => {
                  const isSelected = createForm.roleUid === r.uid;
                  return (
                    <TouchableOpacity
                      key={r.uid}
                      style={[
                        styles.roleChip,
                        isSelected && styles.roleChipSelected,
                      ]}
                      activeOpacity={0.7}
                      onPress={() => setCreateForm(prev => ({ ...prev, roleUid: r.uid }))}
                    >
                      <Text
                        style={[
                          styles.roleChipText,
                          isSelected && styles.roleChipTextSelected,
                        ]}
                      >
                        {r.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Buttons */}
              <View style={styles.formBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.7}
                  onPress={() => setIsCreateModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <Button
                  title="Add Member"
                  onPress={handleCreateSubmit}
                  loading={isSubmitting}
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
  addBtnDisabled: { backgroundColor: '#94A3B8' },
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
    marginBottom: 3,
  },
  cardRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 3,
  },
  planMiniBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  planMiniBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.4,
  },
  phoneMetaText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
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
  fabDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0.1,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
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

  /* Edit & Create Modal Card */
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
  rolePickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleChipSelected: {
    backgroundColor: '#132B45',
    borderColor: '#132B45',
  },
  roleChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  roleChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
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

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { useAuth } from '../../auth/hooks/useAuth';
import { adminUsersService, IAdminUserItem } from '../../admin/services/adminUsers.service';

export interface AssignedUserPickerProps {
  label?: string;
  placeholder?: string;
  selectedUid?: string | null;
  selectedName?: string | null;
  onSelect: (user: { uid: string; name: string }) => void;
  onClear?: () => void;
  required?: boolean;
}

const AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky
  { bg: '#F3E8FF', text: '#9333EA' }, // Purple
  { bg: '#DCFCE7', text: '#16A34A' }, // Green
  { bg: '#FFEDD5', text: '#EA580C' }, // Orange
  { bg: '#FEF3C7', text: '#D97706' }, // Amber
];

function getAvatarDetails(name: string, index: number) {
  const palette = AVATAR_PALETTES[index % AVATAR_PALETTES.length];
  const parts = (name || '').trim().split(/\s+/);
  let initials = 'AG';
  if (parts.length >= 2 && parts[0] && parts[1]) {
    initials = `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  } else if (parts.length === 1 && parts[0].length >= 2) {
    initials = parts[0].slice(0, 2).toUpperCase();
  } else if (parts.length === 1 && parts[0].length === 1) {
    initials = parts[0].toUpperCase();
  }
  return { palette, initials };
}

export const AssignedUserPicker: React.FC<AssignedUserPickerProps> = ({
  label = 'ASSIGNED AGENT',
  placeholder = 'Select agent or staff member',
  selectedUid,
  selectedName,
  onSelect,
  onClear,
  required = false,
}) => {
  const { user: currentUser } = useAuth();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [usersList, setUsersList] = useState<IAdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Fetch users from organization
  const loadUsers = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await adminUsersService.listUsers({ status: 'active', limit: 100 });
      if (res && Array.isArray(res.data)) {
        setUsersList(res.data);
      }
    } catch (err) {
      console.warn('Failed to load organization users for picker:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Compute users list: puts current user at top with isSelf flag
  const combinedUsers = useMemo(() => {
    const list: Array<{
      uid: string;
      displayName: string;
      actualName: string;
      email?: string;
      phone?: string | null;
      roleName?: string;
      isSelf: boolean;
    }> = [];

    const currentUid = currentUser?.uid;
    const currentFullName = [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') || 'User';

    // Ensure current user is present at the very top as "Myself"
    list.push({
      uid: currentUid || 'self',
      displayName: currentFullName ? `Myself (${currentFullName})` : 'Myself',
      actualName: 'Myself',
      email: currentUser?.email,
      phone: currentUser?.phone,
      roleName: currentUser?.roleName || 'Current User',
      isSelf: true,
    });

    // Add other active members from API (excluding current user to avoid duplicates)
    usersList.forEach(u => {
      if (currentUid && u.uid === currentUid) return;
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email || 'Team Member';
      list.push({
        uid: u.uid,
        displayName: fullName,
        actualName: fullName,
        email: u.email,
        phone: u.phone,
        roleName: u.roleName || 'Team Member',
        isSelf: false,
      });
    });

    return list;
  }, [currentUser, usersList]);

  // Filter by search text
  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return combinedUsers;
    return combinedUsers.filter(u => {
      const matchName = u.displayName.toLowerCase().includes(q) || u.actualName.toLowerCase().includes(q);
      const matchEmail = (u.email || '').toLowerCase().includes(q);
      const matchPhone = (u.phone || '').includes(q);
      const matchRole = (u.roleName || '').toLowerCase().includes(q);
      return matchName || matchEmail || matchPhone || matchRole;
    });
  }, [combinedUsers, search]);

  // Check if selected is current user
  const isSelectedSelf = useMemo(() => {
    if (!selectedUid && !selectedName) return false;
    if (selectedName && selectedName.toLowerCase().includes('myself')) return true;
    if (selectedUid && currentUser?.uid && selectedUid === currentUser.uid) return true;
    return false;
  }, [selectedUid, selectedName, currentUser]);

  const displaySelectedLabel = useMemo(() => {
    if (isSelectedSelf) {
      const fullName = [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ');
      return fullName ? `Myself (${fullName})` : 'Myself';
    }
    return selectedName || '';
  }, [isSelectedSelf, selectedName, currentUser]);

  const handleSelectUser = (item: (typeof combinedUsers)[0]) => {
    if (item.isSelf) {
      onSelect({
        uid: currentUser?.uid || '',
        name: 'Myself',
      });
    } else {
      onSelect({
        uid: item.uid,
        name: item.actualName,
      });
    }
    setIsModalVisible(false);
  };

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      onSelect({ uid: '', name: '' });
    }
  };

  const hasSelection = Boolean(selectedUid || selectedName);

  return (
    <View style={styles.container}>
      {/* Label Row */}
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label} {required && <Text style={styles.requiredStar}>*</Text>}
        </Text>
        {hasSelection && (
          <TouchableOpacity
            onPress={() => {
              setSearch('');
              setIsModalVisible(true);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.changeLink}>Change</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Selected Card or Empty Trigger */}
      {hasSelection ? (
        <View style={styles.selectedCard}>
          <View style={[styles.avatarBox, isSelectedSelf && styles.avatarBoxSelf]}>
            <Text style={[styles.avatarText, isSelectedSelf && styles.avatarTextSelf]}>
              {isSelectedSelf ? 'ME' : (selectedName || 'A').slice(0, 2).toUpperCase()}
            </Text>
          </View>

          <View style={{ flex: 1, marginRight: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.selectedName} numberOfLines={1}>
                {displaySelectedLabel}
              </Text>
              {isSelectedSelf && (
                <View style={styles.selfBadge}>
                  <Text style={styles.selfBadgeText}>YOU</Text>
                </View>
              )}
            </View>
            <Text style={styles.selectedSub}>Assigned representative</Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtnEdit}
              onPress={() => {
                setSearch('');
                setIsModalVisible(true);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Icon name="edit" size={13} color="#0D9488" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtnClear}
              onPress={handleClear}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Icon name="x" size={13} color="#EF4444" />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.triggerEmpty}
          onPress={() => {
            setSearch('');
            setIsModalVisible(true);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.triggerIconBox}>
            <Icon name="user" size={16} color="#64748B" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.triggerTitle} numberOfLines={1}>{placeholder}</Text>
            <Text style={styles.triggerSub} numberOfLines={1}>Tap to assign to yourself or a team member</Text>
          </View>
          <Icon name="chevron-right" size={16} color="#94A3B8" />
        </TouchableOpacity>
      )}

      {/* User Selection Modal */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Assigned Agent</Text>
                <Text style={styles.modalSubtitle}>
                  Assign tasks or property handling to yourself or team members
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Search Input */}
            <View style={styles.searchWrap}>
              <Icon name="search" size={16} color="#0D9488" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search user by name, role, or email..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')} style={styles.searchClearBtn}>
                  <Text style={styles.searchClearText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Users List */}
            {isLoading && usersList.length === 0 ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="small" color="#0D9488" />
                <Text style={styles.loadingText}>Loading organization members...</Text>
              </View>
            ) : (
              <FlatList
                data={filteredUsers}
                keyExtractor={item => item.uid}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                renderItem={({ item, index }) => {
                  const isCurrentSelected =
                    (item.isSelf && isSelectedSelf) ||
                    (selectedUid && item.uid === selectedUid) ||
                    (selectedName && item.actualName === selectedName);

                  const { palette, initials } = getAvatarDetails(item.actualName, index);

                  return (
                    <TouchableOpacity
                      style={[
                        styles.userRow,
                        isCurrentSelected && styles.userRowSelected,
                        item.isSelf && styles.userRowSelf,
                      ]}
                      onPress={() => handleSelectUser(item)}
                      activeOpacity={0.7}
                    >
                      {/* Avatar */}
                      <View
                        style={[
                          styles.rowAvatar,
                          item.isSelf
                            ? { backgroundColor: '#CCFBF1' }
                            : { backgroundColor: palette.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.rowAvatarText,
                            item.isSelf ? { color: '#0F766E' } : { color: palette.text },
                          ]}
                        >
                          {item.isSelf ? 'ME' : initials}
                        </Text>
                      </View>

                      {/* Info */}
                      <View style={{ flex: 1 }}>
                        <View style={styles.rowNameWrap}>
                          <Text
                            style={[
                              styles.rowName,
                              isCurrentSelected && styles.rowNameSelected,
                              item.isSelf && styles.rowNameSelf,
                            ]}
                            numberOfLines={1}
                          >
                            {item.isSelf ? 'Myself' : item.displayName}
                          </Text>

                          {item.isSelf && (
                            <View style={styles.myselfPill}>
                              <Text style={styles.myselfPillText}>YOU</Text>
                            </View>
                          )}

                          {item.roleName && !item.isSelf && (
                            <View style={styles.rolePill}>
                              <Text style={styles.rolePillText}>{item.roleName}</Text>
                            </View>
                          )}
                        </View>

                        <Text style={styles.rowSub} numberOfLines={1}>
                          {item.isSelf
                            ? currentUser?.email || 'Logged in user'
                            : item.email || item.phone || 'Organization agent'}
                        </Text>
                      </View>

                      {/* Selection Indicator */}
                      <View
                        style={[
                          styles.radioOuter,
                          isCurrentSelected && styles.radioOuterActive,
                        ]}
                      >
                        {isCurrentSelected && <View style={styles.radioInner} />}
                      </View>
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.emptyWrap}>
                    <Text style={styles.emptyTitle}>No members found</Text>
                    <Text style={styles.emptySub}>Try searching with another keyword</Text>
                  </View>
                }
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.8,
  },
  requiredStar: {
    color: '#EF4444',
  },
  changeLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#0D9488',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarBoxSelf: {
    backgroundColor: '#CCFBF1',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284C7',
  },
  avatarTextSelf: {
    color: '#0F766E',
  },
  selectedName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  selectedSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  selfBadge: {
    backgroundColor: '#0D9488',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  selfBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnEdit: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnClear: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  triggerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  triggerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  triggerSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    minHeight: '50%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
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
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  searchClearBtn: {
    padding: 4,
  },
  searchClearText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  userRowSelected: {
    borderColor: '#0D9488',
    backgroundColor: '#F0FDFA',
  },
  userRowSelf: {
    borderLeftWidth: 3.5,
    borderLeftColor: '#0D9488',
  },
  rowAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rowAvatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  rowNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  rowNameSelected: {
    color: '#0F766E',
    fontWeight: '800',
  },
  rowNameSelf: {
    color: '#0D9488',
  },
  myselfPill: {
    backgroundColor: '#0D9488',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  myselfPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  rolePill: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  rowSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  radioOuterActive: {
    borderColor: '#0D9488',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0D9488',
  },
  loadingWrap: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  emptyWrap: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  emptySub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
  },
});

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  BackHandler,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { IRoleItem } from '../../admin/interfaces/role.interface';
import { roleService } from '../../admin/services/role.service';
import { RoleDetailScreen } from '../../admin/screens/RoleDetailScreen';
import { RoleFormModal } from '../../admin/components/RoleFormModal';
import { RolePermissionsModal } from '../../admin/components/RolePermissionsModal';

interface OrganizationRolesScreenProps {
  onBack?: () => void;
}

const ROLE_AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange
];

function getRoleAvatar(name: string, index: number) {
  const palette = ROLE_AVATAR_PALETTES[index % ROLE_AVATAR_PALETTES.length];
  const words = (name || '').trim().split(/\s+/);
  let initials = 'RO';
  if (words.length >= 2 && words[0] && words[1]) {
    initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].slice(0, 2).toUpperCase();
  } else if (words.length === 1 && words[0].length === 1) {
    initials = words[0].toUpperCase();
  }
  return { palette, initials };
}

export const OrganizationRolesScreen: React.FC<OrganizationRolesScreenProps> = ({ onBack }) => {
  const [roles, setRoles] = useState<IRoleItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewingRole, setViewingRole] = useState<IRoleItem | null>(null);

  // Modals state
  const [formModalVisible, setFormModalVisible] = useState<boolean>(false);
  const [editingRole, setEditingRole] = useState<IRoleItem | null>(null);
  const [permModalVisible, setPermModalVisible] = useState<boolean>(false);
  const [permRole, setPermRole] = useState<IRoleItem | null>(null);

  const loadRoles = useCallback(async () => {
    try {
      setLoading(true);
      const data = await roleService.listRoles({
        page: 1,
        limit: 100,
        status: 'all',
      });
      setRoles(data || []);
    } catch (err: any) {
      console.error('Failed to load agency roles:', err);
      Swal.alert('Error', 'Unable to load agency roles');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadRoles();
    setRefreshing(false);
  };

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (permModalVisible) {
        setPermModalVisible(false);
        return true;
      }
      if (formModalVisible) {
        setFormModalVisible(false);
        return true;
      }
      if (viewingRole) {
        setViewingRole(null);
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
  }, [permModalVisible, formModalVisible, viewingRole, onBack]);

  // Compute status counts for filter pills
  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const r of roles) {
      if (r.isActive === 0 || r.isDeleted === 1) {
        inactive++;
      } else {
        active++;
      }
    }
    return { all: roles.length, active, inactive };
  }, [roles]);

  // Filtered roles
  const filteredRoles = useMemo(() => {
    return roles.filter(r => {
      const isInactive = r.isActive === 0 || r.isDeleted === 1;
      if (statusFilter === 'active' && isInactive) return false;
      if (statusFilter === 'inactive' && !isInactive) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;

      const matchesSearch =
        r.name.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q));

      return matchesSearch;
    });
  }, [roles, search, statusFilter]);

  const openCreateModal = () => {
    setEditingRole(null);
    setFormModalVisible(true);
  };

  const openEditModal = (role: IRoleItem) => {
    setEditingRole(role);
    setFormModalVisible(true);
  };

  const openPermissionsModal = (role: IRoleItem) => {
    setPermRole(role);
    setPermModalVisible(true);
  };

  const handleDeleteRole = (role: IRoleItem) => {
    if (role.isSystem === 1) {
      Swal.alert('Protected Role', 'System roles cannot be deleted.');
      return;
    }

    if (role.usersCount > 0) {
      Swal.alert(
        'Cannot Delete Role',
        `This role is currently assigned to ${role.usersCount} active user(s). Please reassign those users before deleting this role.`
      );
      return;
    }

    Swal.alert(
      'Delete Role',
      `Are you sure you want to delete "${role.name}"? Users assigned to this role will lose their custom privileges.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await roleService.deleteRole(role.uid);
              Swal.alert('Deleted', 'Role removed successfully');
              if (viewingRole?.uid === role.uid) {
                setViewingRole(null);
              }
              loadRoles();
            } catch (err: any) {
              const msg = err.response?.data?.message || err.message || 'Failed to delete role';
              Swal.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  const handleRestoreRole = (role: IRoleItem) => {
    Swal.alert(
      'Restore Role',
      `Restore role "${role.name}" to active status?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            try {
              await roleService.restoreRole(role.uid);
              Swal.alert('Restored', 'Role reactivated successfully');
              if (viewingRole?.uid === role.uid) {
                setViewingRole({ ...viewingRole, isDeleted: 0, isActive: 1 });
              }
              loadRoles();
            } catch (err: any) {
              const msg = err.response?.data?.message || err.message || 'Failed to restore role';
              Swal.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  // Render unified table row matching AdminRolesScreen.tsx
  const renderRoleItem = ({ item, index }: { item: IRoleItem; index: number }) => {
    const { palette, initials } = getRoleAvatar(item.name, index);
    const isFirst = index === 0;
    const isLast = index === filteredRoles.length - 1;
    const isSystem = item.isSystem === 1;
    const isInactive = item.isActive === 0 || item.isDeleted === 1;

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
          onPress={() => setViewingRole(item)}
        >
          {/* Left: Pastel Avatar Circle */}
          <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
            <Text style={[styles.avatarText, { color: palette.text }]}>{initials}</Text>
          </View>

          {/* Center: Role Info */}
          <View style={styles.cardCenterCol}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.cardPlanBadgeRow}>
              <View style={styles.planMiniBadge}>
                <Text style={styles.planMiniBadgeText}>
                  {isSystem ? 'SYSTEM' : 'ROLE'}
                </Text>
              </View>
              <Text style={styles.seatQuotaText}>
                👥 {item.usersCount || 0} Users Assigned
              </Text>
            </View>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {item.description || 'Custom access tier'} · Created {new Date(item.createdAt).toLocaleDateString()}
            </Text>
          </View>

          {/* Right: Status Pill & Chevron */}
          <View style={styles.cardRightCol}>
            <View
              style={[
                styles.statusPillBadge,
                isInactive && styles.statusPillBadgeInactive,
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  isInactive && styles.statusBadgeTextInactive,
                ]}
              >
                {item.isDeleted === 1 ? 'Archived' : isInactive ? 'Inactive' : 'Active'}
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

  if (viewingRole) {
    return (
      <View style={styles.container}>
        <RoleDetailScreen
          role={viewingRole}
          onBack={() => setViewingRole(null)}
          onEdit={() => openEditModal(viewingRole)}
          onManagePermissions={() => openPermissionsModal(viewingRole)}
          onDelete={() => handleDeleteRole(viewingRole)}
          onRestore={() => handleRestoreRole(viewingRole)}
        />

        {/* Edit Modal */}
        <RoleFormModal
          visible={formModalVisible}
          role={editingRole}
          onClose={() => setFormModalVisible(false)}
          onSuccess={updated => {
            setFormModalVisible(false);
            if (viewingRole && viewingRole.uid === updated.uid) {
              setViewingRole({ ...viewingRole, ...updated });
            }
            loadRoles();
          }}
        />

        {/* Permissions Modal */}
        <RolePermissionsModal
          visible={permModalVisible}
          role={permRole}
          onClose={() => setPermModalVisible(false)}
          onSuccess={() => {
            loadRoles();
          }}
        />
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
          <Text style={styles.headerTitle}>Roles</Text>
          <Text style={styles.headerSub}>
            {counts.all} roles • {counts.active} active
          </Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={openCreateModal}>
          <Text style={styles.addBtnText}>+ New Role</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search role name or key..."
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
        data={filteredRoles}
        keyExtractor={item => item.uid}
        renderItem={renderRoleItem}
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
            <LoadingState message="Loading agency roles..." accentColor="#0D9488" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="shield" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Roles Found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'No roles match your search keyword.'
                  : 'Start by creating your first agency custom role.'}
              </Text>
            </View>
          )
        }
      />

      {/* Create Modal */}
      <RoleFormModal
        visible={formModalVisible && !editingRole}
        role={null}
        onClose={() => setFormModalVisible(false)}
        onSuccess={() => {
          setFormModalVisible(false);
          loadRoles();
        }}
      />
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

  /* Floating Action Button (FAB) matching AdminPlansScreen */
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
});

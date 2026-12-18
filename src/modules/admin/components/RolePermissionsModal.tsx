import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing } from '../../../theme';
import { IRoleItem, IRoleMenuPermissionItem } from '../interfaces/role.interface';
import { roleService } from '../services/role.service';
import { ADMIN_MENU_METADATA } from '../constants/adminMenu.constants';

interface RolePermissionsModalProps {
  visible: boolean;
  role: IRoleItem | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RolePermissionsModal: React.FC<RolePermissionsModalProps> = ({
  visible,
  role,
  onClose,
  onSuccess,
}) => {
  const [permissions, setPermissions] = useState<IRoleMenuPermissionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (visible && role) {
      loadPermissions();
    }
  }, [visible, role]);

  const loadPermissions = async () => {
    if (!role) return;
    setLoading(true);
    try {
      const data = await roleService.getRolePermissions(role.uid);
      setPermissions(data);
    } catch (err: any) {
      Swal.alert(
        'Failed to Load Permissions',
        err?.message || 'Could not retrieve permissions for this role.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePermission = (
    menuUid: string,
    key: 'canView' | 'canCreate' | 'canEdit' | 'canDelete'
  ) => {
    setPermissions(prev =>
      prev.map(item => {
        if (item.menuUid !== menuUid) return item;

        const currentVal = item[key];
        const nextVal = currentVal === 1 ? 0 : 1;

        const updated = { ...item, [key]: nextVal };

        // Auto-enable view if creating, editing, or deleting
        if (key !== 'canView' && nextVal === 1) {
          updated.canView = 1;
        }

        // Auto-disable create, edit, delete if turning off view
        if (key === 'canView' && nextVal === 0) {
          updated.canCreate = 0;
          updated.canEdit = 0;
          updated.canDelete = 0;
        }

        return updated;
      })
    );
  };

  const handleToggleRowAll = (menuUid: string) => {
    setPermissions(prev =>
      prev.map(item => {
        if (item.menuUid !== menuUid) return item;
        const allActive =
          item.canView === 1 &&
          item.canCreate === 1 &&
          item.canEdit === 1 &&
          item.canDelete === 1;

        const nextVal = allActive ? 0 : 1;
        return {
          ...item,
          canView: nextVal,
          canCreate: nextVal,
          canEdit: nextVal,
          canDelete: nextVal,
        };
      })
    );
  };

  const handleApplyPreset = (preset: 'full' | 'readonly' | 'none') => {
    setPermissions(prev =>
      prev.map(item => {
        if (preset === 'full') {
          return {
            ...item,
            canView: 1,
            canCreate: 1,
            canEdit: 1,
            canDelete: 1,
          };
        } else if (preset === 'readonly') {
          return {
            ...item,
            canView: 1,
            canCreate: 0,
            canEdit: 0,
            canDelete: 0,
          };
        } else {
          return {
            ...item,
            canView: 0,
            canCreate: 0,
            canEdit: 0,
            canDelete: 0,
          };
        }
      })
    );
  };

  const handleSave = async () => {
    if (!role) return;
    setSaving(true);
    try {
      await roleService.updateRolePermissions(
        role.uid,
        permissions.map(p => ({
          menuUid: p.menuUid,
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
        }))
      );
      Swal.alert(
        'Permissions Saved',
        `Access matrix for role "${role.name}" was successfully updated.`
      );
      onSuccess?.();
      onClose();
    } catch (err: any) {
      Swal.alert('Save Failed', err?.message || 'Could not update role permissions.');
    } finally {
      setSaving(false);
    }
  };

  // Stats
  const activeMenusCount = permissions.filter(p => p.canView === 1).length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconWrap}>
                <Icon name="shield" size={20} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.roleTitleRow}>
                  <Text style={styles.roleName} numberOfLines={1}>
                    {role?.name || 'Role'} Permissions
                  </Text>
                  {Boolean(role?.isSystem) && (
                    <View style={styles.systemBadge}>
                      <Text style={styles.systemBadgeText}>SYSTEM</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.roleSub} numberOfLines={1}>
                  {activeMenusCount} of {permissions.length} menus enabled
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Icon name="x" size={20} color={colors.gray500} />
            </TouchableOpacity>
          </View>

          {/* Preset Buttons Bar */}
          <View style={styles.presetBar}>
            <Text style={styles.presetLabel}>QUICK PRESETS:</Text>
            <View style={styles.presetButtonsRow}>
              <TouchableOpacity
                style={[styles.presetBtn, styles.presetBtnFull]}
                activeOpacity={0.8}
                onPress={() => handleApplyPreset('full')}
              >
                <Icon name="check" size={13} color="#16A34A" />
                <Text style={[styles.presetBtnText, { color: '#16A34A' }]}>Full Access</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.presetBtn, styles.presetBtnRead]}
                activeOpacity={0.8}
                onPress={() => handleApplyPreset('readonly')}
              >
                <Icon name="eye" size={13} color="#2563EB" />
                <Text style={[styles.presetBtnText, { color: '#2563EB' }]}>Read Only</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.presetBtn, styles.presetBtnNone]}
                activeOpacity={0.8}
                onPress={() => handleApplyPreset('none')}
              >
                <Icon name="x" size={13} color="#DC2626" />
                <Text style={[styles.presetBtnText, { color: '#DC2626' }]}>Revoke All</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Menus List */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#7C3AED" />
              <Text style={styles.loadingText}>Loading permissions matrix...</Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.scrollList}
              showsVerticalScrollIndicator={true}
            >
              {permissions.map((p, idx) => {
                const isAllRowActive =
                  p.canView === 1 &&
                  p.canCreate === 1 &&
                  p.canEdit === 1 &&
                  p.canDelete === 1;

                return (
                  <View
                    key={`perm-${p.menuUid}`}
                    style={[
                      styles.menuCard,
                      p.canView === 1 ? styles.menuCardActive : styles.menuCardInactive,
                    ]}
                  >
                    {/* Top Row: Icon, Menu Info, and Row Toggle */}
                    <View style={styles.menuTopRow}>
                      <View
                        style={[
                          styles.menuIconWrap,
                          {
                            backgroundColor: p.canView === 1 ? '#F5F3FF' : '#F1F5F9',
                          },
                        ]}
                      >
                        <Icon
                          name={p.menuIcon || ADMIN_MENU_METADATA[p.menuCode]?.icon || 'grid'}
                          size={18}
                          color={p.canView === 1 ? '#7C3AED' : '#94A3B8'}
                        />
                      </View>

                      <View style={styles.menuInfoWrap}>
                        <View style={styles.menuNameRow}>
                          <Text style={styles.menuName}>{p.menuName}</Text>
                          <View
                            style={[
                              styles.menuTag,
                              p.isMore === 0 ? styles.primaryTag : styles.moreTag,
                            ]}
                          >
                            <Text
                              style={
                                p.isMore === 0
                                  ? styles.primaryTagText
                                  : styles.moreTagText
                              }
                            >
                              {p.isMore === 0 ? 'Main Nav' : 'More Menu'}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.menuRouteText}>Code: {p.menuCode}</Text>
                      </View>

                      {/* Row Quick Toggle */}
                      <TouchableOpacity
                        style={[
                          styles.rowToggleBtn,
                          isAllRowActive && styles.rowToggleBtnActive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleToggleRowAll(p.menuUid)}
                      >
                        <Text
                          style={[
                            styles.rowToggleText,
                            isAllRowActive && styles.rowToggleTextActive,
                          ]}
                        >
                          {isAllRowActive ? 'All' : 'All'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Permissions Action Chips */}
                    <View style={styles.chipsRow}>
                      {/* View */}
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          p.canView === 1 ? styles.chipViewActive : styles.chipInactive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleTogglePermission(p.menuUid, 'canView')}
                      >
                        <Icon
                          name="eye"
                          size={13}
                          color={p.canView === 1 ? '#15803D' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            p.canView === 1
                              ? styles.chipViewTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          View
                        </Text>
                      </TouchableOpacity>

                      {/* Create */}
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          p.canCreate === 1
                            ? styles.chipCreateActive
                            : styles.chipInactive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleTogglePermission(p.menuUid, 'canCreate')}
                      >
                        <Icon
                          name="plus"
                          size={13}
                          color={p.canCreate === 1 ? '#1D4ED8' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            p.canCreate === 1
                              ? styles.chipCreateTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          Create
                        </Text>
                      </TouchableOpacity>

                      {/* Edit */}
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          p.canEdit === 1 ? styles.chipEditActive : styles.chipInactive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleTogglePermission(p.menuUid, 'canEdit')}
                      >
                        <Icon
                          name="edit"
                          size={13}
                          color={p.canEdit === 1 ? '#C2410C' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            p.canEdit === 1
                              ? styles.chipEditTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          Edit
                        </Text>
                      </TouchableOpacity>

                      {/* Delete */}
                      <TouchableOpacity
                        style={[
                          styles.chip,
                          p.canDelete === 1
                            ? styles.chipDeleteActive
                            : styles.chipInactive,
                        ]}
                        activeOpacity={0.7}
                        onPress={() => handleTogglePermission(p.menuUid, 'canDelete')}
                      >
                        <Icon
                          name="trash"
                          size={13}
                          color={p.canDelete === 1 ? '#B91C1C' : '#94A3B8'}
                        />
                        <Text
                          style={[
                            styles.chipText,
                            p.canDelete === 1
                              ? styles.chipDeleteTextActive
                              : styles.chipTextInactive,
                          ]}
                        >
                          Delete
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Footer Save / Cancel */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={saving}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>Close</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving || loading}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Permissions</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  systemBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  systemBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#7C3AED',
  },
  roleSub: {
    fontSize: 12,
    color: colors.gray500,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    marginLeft: 10,
  },
  presetBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  presetLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  presetButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
    borderWidth: 1,
  },
  presetBtnFull: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  presetBtnRead: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  presetBtnNone: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  presetBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: colors.gray500,
  },
  scrollList: {
    padding: spacing.md,
    gap: 10,
  },
  menuCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  menuCardActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  menuCardInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.85,
  },
  menuTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuInfoWrap: {
    flex: 1,
  },
  menuNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  menuTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  primaryTag: {
    backgroundColor: '#EFF6FF',
  },
  primaryTagText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2563EB',
  },
  moreTag: {
    backgroundColor: '#F1F5F9',
  },
  moreTagText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  menuRouteText: {
    fontSize: 11,
    color: colors.gray400,
    marginTop: 1,
  },
  rowToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowToggleBtnActive: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  rowToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  rowToggleTextActive: {
    color: '#7C3AED',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
  },
  chipInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  chipViewActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  chipViewTextActive: {
    color: '#15803D',
    fontWeight: '700',
    fontSize: 11,
  },
  chipCreateActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  chipCreateTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
    fontSize: 11,
  },
  chipEditActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  chipEditTextActive: {
    color: '#C2410C',
    fontWeight: '700',
    fontSize: 11,
  },
  chipDeleteActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  chipDeleteTextActive: {
    color: '#B91C1C',
    fontWeight: '700',
    fontSize: 11,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chipTextInactive: {
    color: '#94A3B8',
  },
  footer: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { colors, spacing } from '../../../theme';
import { IRoleItem } from '../interfaces/role.interface';

interface RoleDetailScreenProps {
  role: IRoleItem;
  onBack: () => void;
  onEdit: () => void;
  onManagePermissions: () => void;
  onDelete: () => void;
  onRestore?: () => void;
}

const ROLE_AVATAR_PALETTES = [
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange
];


function getRoleAvatar(name: string) {
  const charCode = (name || '').charCodeAt(0) || 0;
  const palette = ROLE_AVATAR_PALETTES[charCode % ROLE_AVATAR_PALETTES.length];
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

export const RoleDetailScreen: React.FC<RoleDetailScreenProps> = ({
  role,
  onBack,
  onEdit,
  onManagePermissions,
  onDelete,
  onRestore,
}) => {
  const { palette, initials } = getRoleAvatar(role.name);
  const isSystem = role.isSystem === 1;
  const isDeleted = role.isDeleted === 1;
  const isInactive = role.isActive === 0 || isDeleted;

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar matching PlanDetailScreen */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <Icon name="chevron-left" size={18} color="#0F172A" />
          <Text style={styles.backButtonText}>Roles</Text>
        </TouchableOpacity>

        <Text style={styles.navTitle} numberOfLines={1}>
          Role Details
        </Text>

        <TouchableOpacity style={styles.editHeaderBtn} onPress={onEdit} activeOpacity={0.7}>
          <Text style={styles.editHeaderBtnText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Role Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={[styles.largeAvatar, { backgroundColor: palette.bg }]}>
              <Text style={[styles.largeAvatarText, { color: palette.text }]}>{initials}</Text>
            </View>

            <View style={styles.heroTitleCol}>
              <Text style={styles.roleName}>{role.name}</Text>
              <View style={styles.codeAndStatusRow}>
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>
                    #{isSystem ? 'SYSTEM' : 'ROLE'}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    isInactive && styles.statusPillInactive,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      isInactive && styles.statusDotInactive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      isInactive && styles.statusTextInactive,
                    ]}
                  >
                    {isDeleted ? 'Archived' : isInactive ? 'Inactive Role' : 'Active Role'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {Boolean(role.description) && (
            <Text style={styles.roleDescription}>{role.description}</Text>
          )}

          {/* Quick Metrics Bar */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>👥 {role.usersCount || 0}</Text>
              <Text style={styles.statLabel}>Assigned Users</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{isSystem ? 'System' : 'Custom'}</Text>
              <Text style={styles.statLabel}>Access Level</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                {isDeleted ? 'Archived' : role.isActive === 1 ? 'Active' : 'Inactive'}
              </Text>
              <Text style={styles.statLabel}>Status</Text>
            </View>
          </View>
        </View>

        {/* Permissions & Privileges Section Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRowBetween}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#F0FDFA' }]}>
                <Icon name="shield" size={16} color="#0D9488" />
              </View>
              <Text style={[styles.sectionTitle, { color: '#0D9488' }]}>
                PERMISSIONS & MENU ACCESS
              </Text>
            </View>
          </View>

          <Text style={styles.sectionDescription}>
            Configure granular view, create, edit, and delete permissions for platform features and navigation menus assigned to this role.
          </Text>

          <TouchableOpacity
            style={styles.primaryActionButton}
            activeOpacity={0.85}
            onPress={onManagePermissions}
          >
            <View style={styles.actionButtonIconWrap}>
              <Icon name="shield" size={18} color="#FFFFFF" />
            </View>
            <View style={styles.actionButtonTextCol}>
              <Text style={styles.actionButtonTitle}>Manage Permissions Matrix</Text>
              <Text style={styles.actionButtonSub}>
                Customize granular read/write/delete authority
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Role Management Actions Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Icon name="settings" size={16} color="#4338CA" />
            </View>
            <Text style={[styles.sectionTitle, { color: '#4338CA' }]}>
              ROLE ACTIONS & AUDIT
            </Text>
          </View>

          <TouchableOpacity
            style={styles.actionRowItem}
            activeOpacity={0.7}
            onPress={onEdit}
          >
            <View style={[styles.actionRowIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Icon name="edit" size={18} color="#475569" />
            </View>
            <View style={styles.actionRowTextCol}>
              <Text style={styles.actionRowTitle}>Edit Role Details</Text>
              <Text style={styles.actionRowSub}>Update display name, description, and status</Text>
            </View>
            <Icon name="chevron-right" size={14} color="#94A3B8" />
          </TouchableOpacity>

          {isDeleted && onRestore && (
            <TouchableOpacity
              style={[styles.actionRowItem, { marginTop: 10 }]}
              activeOpacity={0.7}
              onPress={onRestore}
            >
              <View style={[styles.actionRowIconBox, { backgroundColor: '#ECFDF5' }]}>
                <Icon name="refresh" size={18} color="#10B981" />
              </View>
              <View style={styles.actionRowTextCol}>
                <Text style={[styles.actionRowTitle, { color: '#065F46' }]}>Restore Role</Text>
                <Text style={styles.actionRowSub}>Reactivate role back to active directory</Text>
              </View>
              <Icon name="chevron-right" size={14} color="#10B981" />
            </TouchableOpacity>
          )}

          {!isDeleted && (
            <TouchableOpacity
              style={[
                styles.deleteRoleButton,
                isSystem && styles.deleteRoleButtonDisabled,
              ]}
              activeOpacity={0.8}
              onPress={onDelete}
            >
              <Text
                style={[
                  styles.deleteRoleButtonText,
                  isSystem && styles.deleteRoleButtonTextDisabled,
                ]}
              >
                {isSystem ? 'System Roles Protected' : 'Delete Role'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Audit Metadata */}
          <View style={styles.auditMetaBox}>
            <Text style={styles.auditMetaText}>
              Role UID: {role.uid}
            </Text>
            <Text style={styles.auditMetaText}>
              Created on {new Date(role.createdAt).toLocaleDateString()} at{' '}
              {new Date(role.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingRight: 10,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginLeft: 4,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  editHeaderBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  editHeaderBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#007A78',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EAECF0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  largeAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  largeAvatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  heroTitleCol: {
    flex: 1,
  },
  roleName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  codeAndStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4338CA',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 5,
  },
  statusDotInactive: {
    backgroundColor: '#64748B',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  statusTextInactive: {
    color: '#64748B',
  },
  roleDescription: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EAECF0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  sectionHeaderRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  sectionDescription: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  primaryActionButton: {
    backgroundColor: '#007A78',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  actionButtonIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionButtonTextCol: {
    flex: 1,
  },
  actionButtonTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionButtonSub: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  actionRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  actionRowIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actionRowTextCol: {
    flex: 1,
  },
  actionRowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionRowSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  deleteRoleButton: {
    marginTop: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteRoleButtonDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  deleteRoleButtonText: {
    color: '#DC2626',
    fontSize: 13.5,
    fontWeight: '700',
  },
  deleteRoleButtonTextDisabled: {
    color: '#94A3B8',
  },
  auditMetaBox: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  auditMetaText: {
    fontSize: 11,
    color: '#94A3B8',
    lineHeight: 16,
  },
});

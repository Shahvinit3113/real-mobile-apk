import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe, IMenuPermissionItem } from '../../auth/interfaces/auth.interface';

interface OrganizationProfileScreenProps {
  user?: IUserSafe | null;
  permissions?: IMenuPermissionItem[];
  onBack?: () => void;
  onRefresh?: () => void;
  onLogout?: () => void;
}

export const OrganizationProfileScreen: React.FC<OrganizationProfileScreenProps> = ({
  user,
  permissions,
  onBack,
  onRefresh,
  onLogout,
}) => {
  const userInitials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : user?.firstName
        ? `${user.firstName[0]}`.toUpperCase()
        : 'AG';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <Text style={styles.headerTitle}>Agent Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileHeroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{userInitials}</Text>
          </View>
          <Text style={styles.userName}>
            {user?.firstName || 'Rohit'} {user?.lastName || 'Sharma'}
          </Text>
          <Text style={styles.userEmail}>{user?.email || 'agent@agency.com'}</Text>
          <View style={styles.agencyBadge}>
            <Text style={styles.agencyBadgeText}>
              {user?.tenantName || 'SKYLINE REALTY & PROPERTIES'}
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>AGENT PERFORMANCE (OCTOBER)</Text>
          <View style={styles.kpiGrid}>
            <View style={styles.kpiItem}>
              <Text style={styles.kpiVal}>18</Text>
              <Text style={styles.kpiLabel}>Active Listings</Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={styles.kpiVal}>24</Text>
              <Text style={styles.kpiLabel}>Visits Scheduled</Text>
            </View>
            <View style={styles.kpiItem}>
              <Text style={[styles.kpiVal, { color: '#16A34A' }]}>₹6.9L</Text>
              <Text style={styles.kpiLabel}>Brokerage MTD</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>ACCOUNT CREDENTIALS</Text>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Agency RERA ID</Text>
            <Text style={styles.rowVal}>A51900028491</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Role Type</Text>
            <Text style={styles.rowVal}>{user?.roleName || 'Agency Admin'}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Tenant Type</Text>
            <Text style={styles.rowVal}>Client Organization (is_organization: 1)</Text>
          </View>
        </View>

        <View style={styles.actionsCard}>
          {onRefresh && (
            <TouchableOpacity style={styles.actionRow} activeOpacity={0.7} onPress={onRefresh}>
              <Icon name="refresh" size={18} color="#0284C7" />
              <Text style={styles.actionText}>Refresh Profile & Permissions</Text>
              <Icon name="chevron-right" size={16} color={colors.gray400} />
            </TouchableOpacity>
          )}

          {onLogout && (
            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              activeOpacity={0.7}
              onPress={() => {
                Alert.alert('Sign Out', 'Are you sure you want to log out of your Agency Workspace?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Log Out', style: 'destructive', onPress: onLogout },
                ]);
              }}
            >
              <Icon name="logout" size={18} color="#EF4444" />
              <Text style={[styles.actionText, { color: '#EF4444' }]}>Log Out of Agency</Text>
              <Icon name="chevron-right" size={16} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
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
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  content: { padding: spacing.md, gap: 14, paddingBottom: 40 },
  profileHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  avatarText: { color: '#38BDF8', fontSize: 24, fontWeight: '800' },
  userName: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  userEmail: { fontSize: 13, color: '#64748B', marginTop: 2 },
  agencyBadge: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 10 },
  agencyBadgeText: { color: colors.primary, fontSize: 11, fontWeight: '800' },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionHeader: { fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.8, marginBottom: 10 },
  kpiGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  kpiItem: { flex: 1, alignItems: 'center' },
  kpiVal: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  kpiLabel: { fontSize: 11, color: '#64748B', marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  rowLabel: { fontSize: 13, color: '#64748B' },
  rowVal: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  actionsCard: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 12 },
  actionText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0F172A' },
});

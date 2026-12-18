import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';
import { IAdminMenuItem } from '../constants/adminMenu.constants';

interface AdminMoreScreenProps {
  user?: IUserSafe | null;
  moreMenus: IAdminMenuItem[];
  onLogout?: () => void;
  onViewProfile?: () => void;
  onSelectMenu?: (menu: IAdminMenuItem) => void;
}

export const AdminMoreScreen: React.FC<AdminMoreScreenProps> = ({
  user,
  moreMenus,
  onLogout,
  onViewProfile,
  onSelectMenu,
}) => {
  const userInitials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : user?.firstName
        ? `${user.firstName[0]}`.toUpperCase()
        : 'AD';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Platform Navigation</Text>
        <Text style={styles.headerSub}>Admin features, system configuration & identity</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Admin Profile Mini Card */}
        <TouchableOpacity
          style={styles.profileCard}
          activeOpacity={0.8}
          onPress={onViewProfile}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{userInitials}</Text>
          </View>
          <View style={styles.profileDetails}>
            <Text style={styles.userName}>
              {user?.firstName || 'Platform'} {user?.lastName || 'Admin'}
            </Text>
            <Text style={styles.userEmail}>{user?.email || 'admin@enterprise.com'}</Text>
            <View style={styles.tenantTag}>
              <Text style={styles.tenantTagText}>Root Master Administration</Text>
            </View>
          </View>
          <Icon name="chevron-right" size={18} color={colors.gray400} />
        </TouchableOpacity>

        {/* Secondary Admin Menus (isMore: 1, isOrganization: 0) */}
        <View style={styles.menuGroup}>
          <Text style={styles.groupTitle}>PLATFORM MANAGEMENT</Text>
          {moreMenus.map((menu, idx) => (
            <TouchableOpacity
              key={`admin-more-${menu.code}`}
              style={[
                styles.menuItem,
                idx === moreMenus.length - 1 && { borderBottomWidth: 0 },
              ]}
              activeOpacity={0.7}
              onPress={() => onSelectMenu?.(menu)}
            >
              <View style={styles.menuIconWrap}>
                <Icon name={menu.icon} size={18} color="#0284C7" />
              </View>
              <View style={styles.menuTextWrap}>
                <Text style={styles.menuName}>{menu.name}</Text>
                {menu.subtitle ? (
                  <Text style={styles.menuSub}>{menu.subtitle}</Text>
                ) : null}
              </View>
              <Icon name="chevron-right" size={16} color={colors.gray400} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Sign Out Card */}
        {onLogout && (
          <TouchableOpacity
            style={styles.logoutCard}
            activeOpacity={0.8}
            onPress={() => {
              Swal.alert('Sign Out', 'Are you sure you want to log out of Platform Administration?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log Out', style: 'destructive', onPress: onLogout },
              ]);
            }}
          >
            <Icon name="logout" size={18} color="#EF4444" />
            <Text style={styles.logoutText}>Log Out of Platform</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { ...typography.caption, color: '#64748B', marginTop: 1 },
  content: { padding: spacing.md, gap: 14, paddingBottom: 40 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#38BDF8', fontSize: 16, fontWeight: '800' },
  profileDetails: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  userEmail: { fontSize: 12, color: '#64748B', marginTop: 1 },
  tenantTag: { alignSelf: 'flex-start', backgroundColor: '#EFF6FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 4 },
  tenantTagText: { fontSize: 10, fontWeight: '700', color: '#0284C7' },
  switcherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 12,
  },
  switcherIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  switcherTitle: { fontSize: 13, fontWeight: '700', color: '#0284C7' },
  switcherSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  groupTitle: { fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.8, marginBottom: 8 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 12 },
  menuIconWrap: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  menuTextWrap: { flex: 1 },
  menuName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  menuSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 8,
  },
  logoutText: { color: '#EF4444', fontSize: 14, fontWeight: '700' },
});

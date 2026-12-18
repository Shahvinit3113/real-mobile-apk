import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';
import { IMenuDisplayItem, DEFAULT_MORE_MENUS } from '../constants/menu.constants';
import { APP_CONFIG } from '../../../config';

interface MoreScreenProps {
  user?: IUserSafe | null;
  moreMenus?: IMenuDisplayItem[];
  onSelectMenu?: (menu: IMenuDisplayItem) => void;
  onLogout?: () => void;
  onViewProfile?: () => void;
}

export const MoreScreen: React.FC<MoreScreenProps> = ({
  user,
  moreMenus,
  onSelectMenu,
  onLogout,
  onViewProfile,
}) => {
  const displayMenus =
    moreMenus && moreMenus.length > 0 ? moreMenus : DEFAULT_MORE_MENUS;

  const realName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : '';

  const userInitials = user?.firstName
    ? `${user.firstName[0]}${user.lastName ? user.lastName[0] : ''}`.toUpperCase()
    : '';

  const roleName = user?.roleName || '';

  const handleMenuPress = (menu: IMenuDisplayItem) => {
    if (onSelectMenu) {
      onSelectMenu(menu);
    } else {
      Swal.alert(menu.name, `Navigating to ${menu.name} (${menu.route})`);
    }
  };

  const handleLogoutPress = () => {
    Swal.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: onLogout },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <Text style={styles.headerSubTitle}>{APP_CONFIG.NAME.toUpperCase()}</Text>
          <TouchableOpacity
            style={styles.bellButton}
            activeOpacity={0.7}
            onPress={() => Swal.alert('Notifications', 'You have no unread notifications.')}
          >
            <Icon name="bell" size={20} color={colors.text} />
            <View style={styles.bellBadgeDot} />
          </TouchableOpacity>
        </View>

        {/* Screen Title */}
        <Text style={styles.screenTitle}>More</Text>

        {/* Profile Card with Real Name */}
        <TouchableOpacity
          style={styles.profileCard}
          activeOpacity={0.8}
          onPress={onViewProfile}
        >
          <View style={styles.agencyAvatar}>
            <Text style={styles.agencyAvatarText}>{userInitials}</Text>
          </View>

          <View style={styles.agencyInfoCol}>
            <Text style={styles.agencyName}>{realName}</Text>
            <Text style={styles.agencySub}>{user?.email || `${APP_CONFIG.NAME} • ${APP_CONFIG.DEFAULT_PLAN}`}</Text>
          </View>

          <View style={styles.roleBadgeContainer}>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{roleName}</Text>
            </View>
            <View style={styles.profileChevron}>
              <Icon name="chevron-right" size={12} color="rgba(255, 255, 255, 0.7)" />
            </View>
          </View>
        </TouchableOpacity>

        {/* Secondary Menu List (where isMore: 1) */}
        <View style={styles.menuListContainer}>
          {displayMenus.map((menu, index) => {
            const isLast = index === displayMenus.length - 1;
            return (
              <TouchableOpacity
                key={menu.code}
                style={[
                  styles.menuItemRow,
                  !isLast && styles.menuItemBorder,
                ]}
                activeOpacity={0.7}
                onPress={() => handleMenuPress(menu)}
              >
                <View style={styles.menuIconBox}>
                  <Icon name={menu.icon || 'grid'} size={20} color={colors.primary} />
                </View>

                <View style={styles.menuTextCol}>
                  <Text style={styles.menuTitle}>{menu.name}</Text>
                  {menu.subtitle ? (
                    <Text style={styles.menuSubtitle}>{menu.subtitle}</Text>
                  ) : null}
                </View>

                <View style={styles.chevronBox}>
                  <Icon name="chevron-right" size={14} color={colors.textMuted} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Offline Ready Banner */}
        <View style={styles.offlineBanner}>
          <View style={styles.offlineCheckBadge}>
            <Icon name="check" size={14} color={colors.mint} />
          </View>
          <View style={styles.offlineTextCol}>
            <Text style={styles.offlineTitle}>Offline-ready</Text>
            <Text style={styles.offlineSub}>
              Your latest data is saved on this device.
            </Text>
          </View>
        </View>

        {/* Sign Out Button */}
        {onLogout && (
          <TouchableOpacity
            style={styles.signOutBtn}
            activeOpacity={0.7}
            onPress={handleLogoutPress}
          >
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: 32,
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    marginBottom: spacing.xs,
  },
  headerSubTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 1,
  },
  bellButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.error,
  },
  screenTitle: {
    ...typography.title,
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  profileCard: {
    flexDirection: 'row',
    backgroundColor: colors.navy,
    borderRadius: 18,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  agencyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  agencyAvatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.white,
  },
  agencyInfoCol: {
    flex: 1,
  },
  agencyName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
  agencySub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  roleBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.white,
  },
  profileChevron: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuListContainer: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.gray200,
    overflow: 'hidden',
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 2,
  },
  menuItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  menuSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  chevronBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    backgroundColor: colors.mintLight,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginTop: spacing.xs,
  },
  offlineCheckBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  offlineTextCol: {
    flex: 1,
  },
  offlineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  offlineSub: {
    fontSize: 12,
    color: '#047857',
    marginTop: 1,
  },
  signOutBtn: {
    marginTop: spacing.lg,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.error,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
});

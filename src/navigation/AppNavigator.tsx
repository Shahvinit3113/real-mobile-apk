import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../modules/auth/hooks/useAuth';
import { LoginScreen } from '../modules/auth/screens/LoginScreen';
import { AdminMainScreen } from '../modules/admin';
import { OrganizationMainScreen } from '../modules/organization';
import { colors } from '../theme';

export const AppNavigator: React.FC = () => {
  const { user, permissions, isAuthenticated, isLoading } = useAuth();

  // Check if authenticated user is Platform Root SuperAdmin / Platform Admin
  const isPlatformAdmin =
    user?.isAdminTenant === 1 ||
    user?.roleName === 'SuperAdmin' ||
    permissions.some(
      p =>
        Number((p as any).is_organization ?? (p as any).isOrganization ?? 0) === 0 &&
        Number((p as any).can_view ?? (p as any).canView ?? 0) === 1
    );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Authenticated flow - strictly based on user role/tenant, no switching
  if (isAuthenticated) {
    if (isPlatformAdmin) {
      return <AdminMainScreen />;
    }
    return <OrganizationMainScreen />;
  }

  // Login flow - requires real credentials
  return <LoginScreen />;
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});

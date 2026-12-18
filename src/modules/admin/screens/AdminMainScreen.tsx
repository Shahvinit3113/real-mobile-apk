import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { View, StyleSheet, StatusBar, BackHandler } from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/hooks/useAuth';
import { colors } from '../../../theme';
import { getPartitionedAdminMenus } from '../constants/adminMenu.constants';
import { AdminBottomTabBar } from '../components/AdminBottomTabBar';
import { AdminDashboardScreen } from './AdminDashboardScreen';
import { AdminUsersScreen } from './AdminUsersScreen';
import { AdminRolesScreen } from './AdminRolesScreen';
import { AdminItemsScreen } from './AdminItemsScreen';
import { AdminReportsScreen } from './AdminReportsScreen';

import { AdminSettingsScreen } from './AdminSettingsScreen';
import { AdminPlansScreen } from './AdminPlansScreen';
import { AdminMoreScreen } from './AdminMoreScreen';
import { AdminProfileScreen } from './AdminProfileScreen';
import { OrganizationsScreen } from '../organizations';

interface AdminMainScreenProps {}

export const AdminMainScreen: React.FC<AdminMainScreenProps> = () => {
  const { user, permissions, logout, refreshUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('HOME');
  const [navHistory, setNavHistory] = useState<string[]>(['HOME']);

  // Partition platform admin menus (isOrganization === 0)
  const { primaryMenus, moreMenus } = useMemo(() => {
    return getPartitionedAdminMenus(permissions);
  }, [permissions]);

  const isHome = activeTab === 'HOME';

  // Navigate forward with history stack tracking
  const navigateTo = useCallback((tabCode: string) => {
    setActiveTab(tabCode);
    setNavHistory(prev => {
      if (prev[prev.length - 1] === tabCode) return prev;
      return [...prev, tabCode];
    });
  }, []);

  // Step back through navigation history stack
  const handleBack = useCallback((): boolean => {
    if (navHistory.length > 1) {
      setNavHistory(prev => {
        const next = [...prev];
        next.pop();
        const prevTab = next[next.length - 1] || 'HOME';
        setActiveTab(prevTab);
        return next;
      });
      return true;
    }

    if (activeTab !== 'HOME') {
      setActiveTab('HOME');
      setNavHistory(['HOME']);
      return true;
    }

    // At root HOME: confirm before closing app
    Swal.alert(
      'Exit App',
      'Are you sure you want to exit the app?',
      [
        { text: 'Stay', style: 'cancel' },
        { text: 'Exit', style: 'destructive', onPress: () => BackHandler.exitApp() },
      ],
      { cancelable: true }
    );
    return true;
  }, [navHistory, activeTab]);

  // Intercept Android hardware back button and edge gestures
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleBack();
    });
    return () => sub.remove();
  }, [handleBack]);

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isHome ? '#0F172A' : '#F8FAFC' },
      ]}
      edges={['top']}
    >
      <StatusBar barStyle={isHome ? 'light-content' : 'dark-content'} />

      <View style={styles.contentContainer} key={`admin-content-${activeTab}`}>
        {activeTab === 'HOME' ? (
          <AdminDashboardScreen
            user={user}
            onNavigateTab={tabCode => navigateTo(tabCode)}
          />
        ) : activeTab === 'ORGANIZATIONS' ? (
          <OrganizationsScreen onBack={handleBack} />
        ) : activeTab === 'USERS' ? (
          <AdminUsersScreen onBack={handleBack} />
        ) : activeTab === 'PLANS' ? (
          <AdminPlansScreen onBack={handleBack} />
        ) : activeTab === 'ROLES' ? (
          <AdminRolesScreen onBack={handleBack} />
        ) : activeTab === 'ITEMS' ? (
          <AdminItemsScreen onBack={handleBack} />
        ) : activeTab === 'REPORTS_ANALYTICS' ? (
          <AdminReportsScreen onBack={handleBack} />
        ) : activeTab === 'SETTINGS' ? (
          <AdminSettingsScreen onBack={handleBack} />
        ) : activeTab === 'PROFILE' ? (
          <AdminProfileScreen
            user={user}
            permissions={permissions}
            onBack={handleBack}
            onRefresh={refreshUserProfile}
            onLogout={logout}
          />
        ) : activeTab === 'MORE' ? (
          <AdminMoreScreen
            user={user}
            moreMenus={moreMenus}
            onLogout={logout}
            onViewProfile={() => navigateTo('PROFILE')}
            onSelectMenu={menu => navigateTo(menu.code)}
          />
        ) : null}
      </View>

      {/* Admin Bottom Navigation (isMore: 0, isOrganization: 0) */}
      <AdminBottomTabBar
        activeTab={
          ['PROFILE', 'PLANS', 'ROLES', 'ITEMS', 'REPORTS_ANALYTICS', 'SETTINGS'].includes(
            activeTab
          )
            ? 'MORE'
            : activeTab
        }
        primaryMenus={primaryMenus}
        onSelectTab={tabCode => navigateTo(tabCode)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
});

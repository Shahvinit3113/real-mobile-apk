import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { View, StyleSheet, StatusBar, BackHandler, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/hooks/useAuth';
import { colors } from '../../../theme';
import { getPartitionedOrganizationMenus } from '../constants/organizationMenu.constants';
import { OrganizationBottomTabBar } from '../components/OrganizationBottomTabBar';
import { OrganizationHomeScreen } from './OrganizationHomeScreen';
import { PropertiesScreen } from './PropertiesScreen';
import { LeadsScreen } from './LeadsScreen';
import { VisitsScreen } from './VisitsScreen';
import { FollowUpsScreen } from './FollowUpsScreen';
import { DealsScreen } from './DealsScreen';
import { ContactsScreen } from './ContactsScreen';
import { TeamScreen } from './TeamScreen';
import { OrganizationReportsScreen } from './OrganizationReportsScreen';
import { OrganizationNotificationsScreen } from './OrganizationNotificationsScreen';
import { OrganizationSettingsScreen } from './OrganizationSettingsScreen';
import { OrganizationMoreScreen } from './OrganizationMoreScreen';
import { OrganizationProfileScreen } from './OrganizationProfileScreen';
import { OrganizationUsersScreen } from './OrganizationUsersScreen';
import { OrganizationRolesScreen } from './OrganizationRolesScreen';

interface OrganizationMainScreenProps {}

export const OrganizationMainScreen: React.FC<OrganizationMainScreenProps> = () => {
  const { user, permissions, logout, refreshUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('HOME');
  const [navHistory, setNavHistory] = useState<string[]>(['HOME']);

  // Partition agency/organization menus (isOrganization === 1, filtered by user limit > 1)
  const { primaryMenus, moreMenus } = useMemo(() => {
    return getPartitionedOrganizationMenus(permissions, user);
  }, [permissions, user]);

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
    Alert.alert(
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
        { backgroundColor: isHome ? colors.navy : '#FFFFFF' },
      ]}
      edges={['top']}
    >
      <StatusBar barStyle={isHome ? 'light-content' : 'dark-content'} />

      <View style={styles.contentContainer} key={`agency-content-${activeTab}`}>
        {activeTab === 'HOME' ? (
          <OrganizationHomeScreen
            user={user}
            onNavigateTab={tabCode => navigateTo(tabCode)}
          />
        ) : activeTab === 'PROPERTIES' ? (
          <PropertiesScreen onBack={handleBack} />
        ) : activeTab === 'LEADS' ? (
          <LeadsScreen onBack={handleBack} />
        ) : activeTab === 'VISITS' ? (
          <VisitsScreen onBack={handleBack} />
        ) : activeTab === 'FOLLOW_UPS' ? (
          <FollowUpsScreen onBack={handleBack} />
        ) : activeTab === 'DEALS_COMMISSIONS' ? (
          <DealsScreen onBack={handleBack} />
        ) : activeTab === 'CONTACTS' ? (
          <ContactsScreen onBack={handleBack} />
        ) : activeTab === 'TEAM_MANAGEMENT' ? (
          <TeamScreen onBack={handleBack} onManageUsers={() => navigateTo('USERS')} />
        ) : activeTab === 'USERS' ? (
          <OrganizationUsersScreen onBack={handleBack} />
        ) : activeTab === 'ROLES' ? (
          <OrganizationRolesScreen onBack={handleBack} />
        ) : activeTab === 'REPORTS_ANALYTICS' ? (
          <OrganizationReportsScreen onBack={handleBack} />
        ) : activeTab === 'NOTIFICATIONS' ? (
          <OrganizationNotificationsScreen onBack={handleBack} onNavigateTab={navigateTo} />
        ) : activeTab === 'SETTINGS' ? (
          <OrganizationSettingsScreen onBack={handleBack} />
        ) : activeTab === 'PROFILE' ? (
          <OrganizationProfileScreen
            user={user}
            permissions={permissions}
            onBack={handleBack}
            onRefresh={refreshUserProfile}
            onLogout={logout}
          />
        ) : activeTab === 'MORE' ? (
          <OrganizationMoreScreen
            user={user}
            moreMenus={moreMenus}
            onLogout={logout}
            onViewProfile={() => navigateTo('PROFILE')}
            onSelectMenu={menu => navigateTo(menu.code)}
          />
        ) : null}
      </View>

      {/* Agency Bottom Navigation (isMore: 0, isOrganization: 1) */}
      <OrganizationBottomTabBar
        activeTab={
          [
            'PROFILE',
            'DEALS_COMMISSIONS',
            'CONTACTS',
            'TEAM_MANAGEMENT',
            'USERS',
            'ROLES',
            'REPORTS_ANALYTICS',
            'NOTIFICATIONS',
            'SETTINGS',
          ].includes(activeTab)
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

import React, { useState, useMemo } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/hooks/useAuth';
import { colors } from '../../../theme';
import { getPartitionedMenus, IMenuDisplayItem } from '../constants/menu.constants';
import { BottomTabBar } from '../components/BottomTabBar';
import { DashboardScreen } from './DashboardScreen';
import { MoreScreen } from './MoreScreen';
import { ProfileScreen } from './ProfileScreen';
import { SectionScreen } from './SectionScreen';
import { OrganizationsScreen } from '../../admin';

export const HomeScreen: React.FC = () => {
  const { user, permissions, logout, refreshUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('HOME');

  // Partition menus: isMore === 0 to bottom bar, isMore === 1 to More screen
  const { primaryMenus, moreMenus } = useMemo(() => {
    return getPartitionedMenus(permissions);
  }, [permissions]);

  const selectedMenu = useMemo(() => {
    return (
      primaryMenus.find(m => m.code === activeTab) ||
      moreMenus.find(m => m.code === activeTab)
    );
  }, [primaryMenus, moreMenus, activeTab]);

  const isHome = activeTab === 'HOME';

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isHome ? colors.navy : colors.gray50 },
      ]}
      edges={['top']}
    >
      <StatusBar
        barStyle={isHome ? 'light-content' : 'dark-content'}
      />

      <View style={styles.contentContainer} key={`content-${activeTab}`}>
        {activeTab === 'HOME' ? (
          <DashboardScreen
            user={user}
            onNavigateTab={tabCode => setActiveTab(tabCode)}
          />
        ) : activeTab === 'MORE' ? (
          <MoreScreen
            user={user}
            moreMenus={moreMenus}
            onLogout={logout}
            onViewProfile={() => setActiveTab('PROFILE')}
            onSelectMenu={menu => setActiveTab(menu.code)}
          />
        ) : activeTab === 'PROFILE' ? (
          <ProfileScreen
            user={user}
            permissions={permissions}
            onBack={() => setActiveTab('MORE')}
            onRefresh={refreshUserProfile}
          />
        ) : activeTab === 'ORGANIZATIONS' ? (
          <OrganizationsScreen />
        ) : selectedMenu ? (
          <SectionScreen
            menu={selectedMenu}
            onBackToHome={() => setActiveTab(selectedMenu.isMore === 1 ? 'MORE' : 'HOME')}
          />
        ) : null}
      </View>

      {/* Bottom Navigation: shows menus where isMore: 0, plus More button */}
      <BottomTabBar
        activeTab={activeTab === 'PROFILE' ? 'MORE' : activeTab}
        primaryMenus={primaryMenus}
        onSelectTab={tabCode => setActiveTab(tabCode)}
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
    backgroundColor: colors.gray50,
  },
});

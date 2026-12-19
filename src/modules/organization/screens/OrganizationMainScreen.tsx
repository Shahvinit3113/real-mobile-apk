import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, StatusBar, BackHandler, TouchableOpacity, Text } from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/hooks/useAuth';
import { colors } from '../../../theme';
import { getPartitionedOrganizationMenus } from '../constants/organizationMenu.constants';
import { buildAgentGuideData } from '../constants/agentGuide.constants';
import { storageService } from '../../../services/storage/storage.service';
import { OrganizationBottomTabBar } from '../components/OrganizationBottomTabBar';
import { AgentOnboardingModal } from '../components/AgentOnboardingModal';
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
import { AgentGuideScreen } from './AgentGuideScreen';
import { CallHistoryScreen } from './CallHistoryScreen';
import { pushNotificationService, IPushNotificationPayload } from '../../notifications';
import { visitService } from '../../visits/services/visit.service';
import { followUpService } from '../../followups/services/followup.service';

interface OrganizationMainScreenProps {}

export const OrganizationMainScreen: React.FC<OrganizationMainScreenProps> = () => {
  const { user, permissions, logout, refreshUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('HOME');
  const [navHistory, setNavHistory] = useState<string[]>(['HOME']);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [foregroundBanner, setForegroundBanner] = useState<IPushNotificationPayload | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Partition agency/organization menus (isOrganization === 1, filtered by user limit > 1)
  const { primaryMenus, moreMenus } = useMemo(() => {
    return getPartitionedOrganizationMenus(permissions, user);
  }, [permissions, user]);

  const guideData = useMemo(() => {
    return buildAgentGuideData(permissions, primaryMenus, moreMenus, user);
  }, [permissions, primaryMenus, moreMenus, user]);

  // Trigger first-time onboarding guide automatically on initial login/install
  useEffect(() => {
    let mounted = true;
    const checkFirstTime = async () => {
      const storageKey = `@agent_onboarding_seen_${user?.uid || 'guest'}`;
      const seen = await storageService.getItem(storageKey);
      if (mounted && seen !== '1') {
        setShowOnboarding(true);
      }
    };
    checkFirstTime();
    return () => {
      mounted = false;
    };
  }, [user?.uid]);

  const handleCloseOnboarding = useCallback(async () => {
    setShowOnboarding(false);
    const storageKey = `@agent_onboarding_seen_${user?.uid || 'guest'}`;
    await storageService.setItem(storageKey, '1');
  }, [user?.uid]);

  const accessibleCodes = useMemo(
    () => [...primaryMenus, ...moreMenus].map(m => m.code),
    [primaryMenus, moreMenus]
  );

  const isHome = activeTab === 'HOME';

  // Navigate forward with history stack tracking
  const navigateTo = useCallback((tabCode: string) => {
    setActiveTab(tabCode);
    setNavHistory(prev => {
      if (prev[prev.length - 1] === tabCode) return prev;
      return [...prev, tabCode];
    });
  }, []);

  // Push Notification listeners + initial tap navigation + local reminder scheduling
  useEffect(() => {
    let mounted = true;

    const handleNotificationTap = (payload?: IPushNotificationPayload | null) => {
      if (!mounted || !payload) return;
      const target = payload.targetTab || 'NOTIFICATIONS';
      navigateTo(target);
    };

    void pushNotificationService.getInitialNotification().then(initial => {
      if (initial) handleNotificationTap(initial);
    });

    const unsubscribe = pushNotificationService.subscribe({
      onReceived: payload => {
        if (!mounted) return;
        setForegroundBanner(payload);
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => {
          if (mounted) setForegroundBanner(null);
        }, 4500);
      },
      onOpened: payload => {
        handleNotificationTap(payload);
      },
    });

    // Schedule upcoming local reminders for site visits & follow-ups
    void Promise.allSettled([
      visitService.listVisits({ limit: 30 }),
      followUpService.listFollowUps({ limit: 30 }),
    ]).then(([visitsRes, followUpsRes]) => {
      if (!mounted) return;
      const visits = visitsRes.status === 'fulfilled' ? visitsRes.value?.data || [] : [];
      const followUps = followUpsRes.status === 'fulfilled' ? followUpsRes.value?.data || [] : [];
      void pushNotificationService.syncUpcomingReminders({ visits, followUps });
    });

    return () => {
      mounted = false;
      unsubscribe();
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [navigateTo]);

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
        { backgroundColor: isHome ? colors.navy : '#FFFFFF' },
      ]}
      edges={['top']}
    >
      <StatusBar barStyle={isHome ? 'light-content' : 'dark-content'} />

      {foregroundBanner && (
        <TouchableOpacity
          style={styles.pushBanner}
          activeOpacity={0.9}
          onPress={() => {
            const target = foregroundBanner.targetTab || 'NOTIFICATIONS';
            setForegroundBanner(null);
            navigateTo(target);
          }}
        >
          <View style={styles.pushBannerIcon}>
            <Icon name="bell" size={16} color="#FFFFFF" />
          </View>
          <View style={styles.pushBannerTextWrap}>
            <Text style={styles.pushBannerTitle} numberOfLines={1}>
              {foregroundBanner.title || 'New Notification'}
            </Text>
            {foregroundBanner.body ? (
              <Text style={styles.pushBannerBody} numberOfLines={1}>
                {foregroundBanner.body}
              </Text>
            ) : null}
          </View>
          <Text style={styles.pushBannerCta}>View</Text>
        </TouchableOpacity>
      )}

      <View style={styles.contentContainer} key={`agency-content-${activeTab}`}>
        {activeTab === 'HOME' ? (
          <OrganizationHomeScreen
            user={user}
            accessibleCodes={accessibleCodes}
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
        ) : activeTab === 'CALL_HISTORY' ? (
          <CallHistoryScreen user={user} onBack={handleBack} onNavigateTab={navigateTo} />
        ) : activeTab === 'SETTINGS' ? (
          <OrganizationSettingsScreen onBack={handleBack} />
        ) : activeTab === 'HOW_TO_USE' ? (
          <AgentGuideScreen
            user={user}
            permissions={permissions}
            primaryMenus={primaryMenus}
            moreMenus={moreMenus}
            onBack={handleBack}
            onNavigateTab={navigateTo}
            onReplayTour={() => setShowOnboarding(true)}
          />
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
            'CALL_HISTORY',
            'SETTINGS',
            'HOW_TO_USE',
          ].includes(activeTab)
            ? 'MORE'
            : activeTab
        }
        primaryMenus={primaryMenus}
        onSelectTab={tabCode => navigateTo(tabCode)}
      />

      {/* First-Time Agent Walkthrough Modal */}
      <AgentOnboardingModal
        visible={showOnboarding}
        steps={guideData.steps}
        onClose={handleCloseOnboarding}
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
  pushBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A1E34',
    marginHorizontal: 12,
    marginVertical: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 10,
    elevation: 4,
  },
  pushBannerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushBannerTextWrap: {
    flex: 1,
  },
  pushBannerTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pushBannerBody: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 1,
  },
  pushBannerCta: {
    color: '#5EEAD4',
    fontSize: 12,
    fontWeight: '800',
  },
});

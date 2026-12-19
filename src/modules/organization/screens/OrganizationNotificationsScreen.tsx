import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Linking,
  BackHandler,
  Platform,
  Share,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { colors, spacing, typography } from '../../../theme';
import { visitService } from '../../visits/services/visit.service';
import { followUpService } from '../../followups/services/followup.service';
import { leadService } from '../../leads/services/lead.service';
import { pushNotificationService } from '../../notifications';

export type NotificationCategory = 'all' | 'unread' | 'visits' | 'followups' | 'leads' | 'system';
export type NotificationPriority = 'high' | 'medium' | 'low';

export interface INotificationItem {
  id: string;
  serverUid?: string;
  title: string;
  desc: string;
  time: string;
  category: 'visits' | 'followups' | 'leads' | 'system';
  priority: NotificationPriority;
  isRead: boolean;
  leadUid?: string;
  leadName?: string;
  leadPhone?: string;
  visitUid?: string;
  targetTab?: 'VISITS' | 'FOLLOW_UPS' | 'LEADS' | 'PROPERTIES' | 'SETTINGS' | 'PROFILE';
  actionLabel?: string;
  createdAt: number;
}

interface OrganizationNotificationsScreenProps {
  onBack?: () => void;
  onNavigateTab?: (tabCode: string) => void;
}

const CATEGORY_TABS: { key: NotificationCategory; label: string; icon: string }[] = [
  { key: 'all', label: 'All', icon: 'bell' },
  { key: 'unread', label: 'Unread', icon: 'sparkle' },
  { key: 'visits', label: 'Site Visits', icon: 'visits' },
  { key: 'followups', label: 'Follow-ups', icon: 'follow-ups' },
  { key: 'leads', label: 'Leads', icon: 'leads' },
  { key: 'system', label: 'System', icon: 'shield' },
];

export const OrganizationNotificationsScreen: React.FC<OrganizationNotificationsScreenProps> = ({
  onBack,
  onNavigateTab,
}) => {
  const [notifications, setNotifications] = useState<INotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('all');
  const [search, setSearch] = useState<string>('');
  const [pushEnabled, setPushEnabled] = useState<boolean>(true);
  const [batteryIgnored, setBatteryIgnored] = useState<boolean>(true);
  const [fcmToken, setFcmToken] = useState<string | null>(() =>
    pushNotificationService.getCachedToken()
  );
  const [isTestingPush, setIsTestingPush] = useState<boolean>(false);

  const refreshPushStatus = useCallback(async () => {
    const [enabled, bgOk, token] = await Promise.all([
      pushNotificationService.areNotificationsEnabled(),
      pushNotificationService.isBatteryOptimizationIgnored(),
      pushNotificationService.getFcmToken(),
    ]);
    setPushEnabled(enabled);
    setBatteryIgnored(bgOk);
    if (token) {
      setFcmToken(token);
      void pushNotificationService.syncTokenWithBackend();
    }
  }, []);

  useEffect(() => {
    void refreshPushStatus();
  }, [refreshPushStatus]);

  // Hardware back / gesture listener
  useEffect(() => {
    const onBackPress = () => {
      if (onBack) {
        onBack();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [onBack]);

  // Aggregate dynamic alerts from active site visits, pending follow-ups, and leads
  const fetchNotifications = useCallback(async (showRefreshing = false) => {
    try {
      if (showRefreshing) setIsRefreshing(true);
      else setIsLoading(true);

      const [visitsRes, followUpsRes, leadsRes, serverRes] = await Promise.allSettled([
        visitService.listVisits({ limit: 40 }),
        followUpService.listFollowUps({ limit: 40 }),
        leadService.listLeads({ limit: 40 }),
        pushNotificationService.fetchServerNotifications(),
      ]);

      const items: INotificationItem[] = [];
      const now = Date.now();

      // 0. Server-persisted Push Notifications
      if (serverRes.status === 'fulfilled' && Array.isArray(serverRes.value)) {
        for (const s of serverRes.value) {
          const cat =
            s.category === 'visits' || s.category === 'followups' || s.category === 'leads'
              ? s.category
              : 'system';
          const createdMs = new Date(s.createdAt).getTime() || now;
          items.push({
            id: `srv-${s.uid}`,
            serverUid: s.uid,
            title: s.title,
            desc: s.body,
            time: new Date(createdMs).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
            }),
            category: cat,
            priority: s.priority || 'medium',
            isRead: Boolean(s.isRead),
            leadUid: s.entityUid || undefined,
            targetTab: (s.targetTab as any) || undefined,
            actionLabel: s.targetTab ? 'Open' : undefined,
            createdAt: createdMs,
          });
        }
      }

      const visitsForReminders =
        visitsRes.status === 'fulfilled' && visitsRes.value?.data ? visitsRes.value.data : [];
      const followUpsForReminders =
        followUpsRes.status === 'fulfilled' && followUpsRes.value?.data
          ? followUpsRes.value.data
          : [];
      void pushNotificationService.syncUpcomingReminders({
        visits: visitsForReminders,
        followUps: followUpsForReminders,
      });

      // 1. Process Visits
      if (visitsRes.status === 'fulfilled' && visitsRes.value?.data) {
        const visits = visitsRes.value.data;
        for (const v of visits.slice(0, 8)) {
          const status = (v.status || '').toLowerCase();
          const isToday = (v.scheduledDate || '').includes(new Date().toISOString().slice(0, 10));

          if (status === 'scheduled' || status === 'confirmed') {
            items.push({
              id: `visit-${v.uid}`,
              title: isToday ? `Site Visit Today: ${v.leadName || 'Client'}` : `Upcoming Showing: ${v.leadName || 'Client'}`,
              desc: `${v.propertyTitle || 'Property Listing'}${v.scheduledTime ? ` at ${v.scheduledTime}` : ''}${v.notes ? ` • Note: ${v.notes}` : ''}`,
              time: v.scheduledTime ? `${v.scheduledDate} (${v.scheduledTime})` : (v.scheduledDate || 'Scheduled'),
              category: 'visits',
              priority: isToday ? 'high' : 'medium',
              isRead: false,
              leadName: v.leadName,
              leadPhone: v.leadPhone,
              targetTab: 'VISITS',
              actionLabel: 'View Showing',
              createdAt: now - 1000 * 60 * 15,
            });
          } else if (status === 'completed' && !v.rating) {
            items.push({
              id: `visit-feedback-${v.uid}`,
              title: `Feedback Needed: ${v.leadName || 'Buyer'}`,
              desc: `Completed tour of ${v.propertyTitle || 'unit'}. Log client impressions & offer interest.`,
              time: 'Showing Finished',
              category: 'visits',
              priority: 'medium',
              isRead: false,
              leadName: v.leadName,
              leadPhone: v.leadPhone,
              targetTab: 'VISITS',
              actionLabel: 'Log Feedback',
              createdAt: now - 1000 * 60 * 45,
            });
          }
        }
      }

      // 2. Process Follow-ups
      if (followUpsRes.status === 'fulfilled' && followUpsRes.value?.data) {
        const tasks = followUpsRes.value.data;
        for (const t of tasks.slice(0, 8)) {
          if (t.status === 'completed') continue;
          const isOverdue = t.isOverdue || false;

          items.push({
            id: `task-${t.uid}`,
            title: isOverdue ? `Overdue Task: ${t.title || 'Follow-up Call'}` : `Task Due: ${t.title || 'Client Follow-up'}`,
            desc: `Client: ${t.leadName || 'Inquiry'}${t.dueTime ? ` at ${t.dueTime}` : ''}${t.notes ? ` • ${t.notes}` : ''}`,
            time: isOverdue ? 'Action Required' : `${t.dueDate || 'Today'} ${t.dueTime || ''}`,
            category: 'followups',
            priority: isOverdue ? 'high' : 'medium',
            isRead: false,
            leadName: t.leadName,
            leadPhone: t.leadPhone,
            targetTab: 'FOLLOW_UPS',
            actionLabel: 'Open Task',
            createdAt: now - 1000 * 60 * 30,
          });
        }
      }

      // 3. Process Leads
      if (leadsRes.status === 'fulfilled' && leadsRes.value?.data) {
        const leads = leadsRes.value.data;
        for (const l of leads.slice(0, 6)) {
          const stage = (l.stage || 'new').toLowerCase();
          if (stage === 'new' || stage === 'site_visit' || stage === 'negotiation') {
            items.push({
              id: `lead-${l.uid}`,
              title: stage === 'new' ? `New Lead Inquiry: ${l.name}` : `Lead in Negotiation: ${l.name}`,
              desc: `${l.purpose ? l.purpose.toUpperCase() : 'BUY'} ${l.bhkPreference ? `${l.bhkPreference} ` : ''}${l.propertyCategory || 'Residential'}${l.preferredLocality ? ` in ${l.preferredLocality}` : ''}`,
              time: 'Recent Activity',
              category: 'leads',
              priority: l.priority === 'hot' ? 'high' : 'medium',
              isRead: false,
              leadUid: l.uid,
              leadName: l.name,
              leadPhone: l.phone,
              targetTab: 'LEADS',
              actionLabel: 'View Lead',
              createdAt: now - 1000 * 60 * 90,
            });
          }
        }
      }

      // 4. System / Operational Alerts
      items.push({
        id: 'system-sync-1',
        title: 'Team Inventory Synced',
        desc: 'All real estate listings, customer touchpoints & verified broker records are updated.',
        time: 'Just now',
        category: 'system',
        priority: 'low',
        isRead: true,
        targetTab: 'PROPERTIES',
        actionLabel: 'View Portfolio',
        createdAt: now - 1000 * 60 * 5,
      });

      items.push({
        id: 'system-quota-2',
        title: 'Agency License & Operational Status',
        desc: 'Workspace running with active multi-seat permission quota and real-time backup.',
        time: 'Today',
        category: 'system',
        priority: 'low',
        isRead: true,
        targetTab: 'SETTINGS',
        actionLabel: 'Agency Settings',
        createdAt: now - 1000 * 60 * 180,
      });

      setNotifications(items);
    } catch (err: any) {
      console.error('Failed to load notifications:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Read / Unread handlers
  const handleToggleRead = (id: string) => {
    const target = notifications.find(n => n.id === id);
    if (target?.serverUid && !target.isRead) {
      void pushNotificationService.markServerNotificationRead(target.serverUid);
    }
    setNotifications(prev =>
      prev.map(item => (item.id === id ? { ...item, isRead: !item.isRead } : item))
    );
  };

  const handleMarkAllRead = () => {
    void pushNotificationService.markAllServerNotificationsRead();
    setNotifications(prev => prev.map(item => ({ ...item, isRead: true })));
  };

  const handleDeleteNotification = (id: string) => {
    const target = notifications.find(n => n.id === id);
    if (target?.serverUid) {
      void pushNotificationService.deleteServerNotification(target.serverUid);
    }
    setNotifications(prev => prev.filter(item => item.id !== id));
  };

  const handleClearAll = () => {
    if (notifications.length === 0) return;
    Swal.alert(
      'Clear Notifications',
      'Are you sure you want to dismiss all notifications in this view?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => setNotifications([]),
        },
      ]
    );
  };

  // Direct Communication actions
  const handleCall = (phone?: string) => {
    if (!phone) {
      Swal.alert('Phone Unavailable', 'No valid contact number registered for this alert.');
      return;
    }
    const cleanNumber = phone.replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${cleanNumber}`).catch(() => {
      Swal.alert('Error', 'Unable to initiate phone call on this device.');
    });
  };

  const handleWhatsApp = (phone?: string, clientName?: string) => {
    if (!phone) {
      Swal.alert('Phone Unavailable', 'No WhatsApp number available for this contact.');
      return;
    }
    const cleanNumber = phone.replace(/[^\d]/g, '');
    const text = encodeURIComponent(`Hello ${clientName || ''}, following up with you from Skyline Realty.`);
    Linking.openURL(`whatsapp://send?phone=${cleanNumber}&text=${text}`).catch(() => {
      Swal.alert('WhatsApp Error', 'Please ensure WhatsApp is installed on your device.');
    });
  };

  const handleAction = (item: INotificationItem) => {
    // Mark as read
    if (item.serverUid && !item.isRead) {
      void pushNotificationService.markServerNotificationRead(item.serverUid);
    }
    setNotifications(prev =>
      prev.map(n => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    if (item.targetTab && onNavigateTab) {
      onNavigateTab(item.targetTab);
    }
  };

  const handleEnablePush = async () => {
    const status = await pushNotificationService.requestPermission();
    await refreshPushStatus();
    if (status === 'never_ask_again') {
      Swal.alert(
        'Enable Notifications',
        'Notifications are blocked in Android Settings. Open App Settings to enable them.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]
      );
      return;
    }
    const token = await pushNotificationService.getFcmToken();
    if (token) {
      setFcmToken(token);
      await pushNotificationService.registerTokenWithBackend(token);
    }
  };

  const handleSendTestAlert = async () => {
    try {
      setIsTestingPush(true);
      const result = await pushNotificationService.sendTestPush();
      if (result.fcmConfigured && result.pushSent) {
        Swal.success(
          'Push Dispatched',
          'A high-priority test push was sent via Firebase Cloud Messaging.'
        );
      } else if (result.fcmConfigured && !result.pushSent) {
        Swal.alert(
          'FCM Not Delivered',
          result.backendError
            ? `Firebase error: ${result.backendError}. Displayed a local notification test instead.`
            : 'Firebase is configured on the server, but no active token received the push (check database migration 016). A local notification test was displayed instead.'
        );
      } else if (result.shownLocally) {
        Swal.success(
          'Local Notification Shown',
          result.deliveredToBackend
            ? 'Displayed locally. Configure FIREBASE_SERVICE_ACCOUNT_JSON on the backend so FCM arrives when the app is closed.'
            : `Displayed locally (${result.backendError || 'server unreachable'}). Deploy updated backend with FIREBASE_SERVICE_ACCOUNT_JSON for background FCM.`
        );
      } else {
        Swal.alert(
          'Notifications Disabled',
          'Please allow notification permission on this Android device first.'
        );
      }
      void fetchNotifications(true);
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleOpenBatterySettings = () => {
    Swal.alert(
      'Background Notification Delivery',
      'Battery optimization on some phones (like OnePlus OxygenOS) can freeze background apps. Set Battery usage to Unrestricted / Don’t optimize for reliable closed-app notifications.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: () => {
            void pushNotificationService.openBatteryOptimizationSettings();
          },
        },
      ]
    );
  };

  const handleShareToken = async () => {
    const token = fcmToken || (await pushNotificationService.getFcmToken());
    if (!token) {
      Swal.alert(
        'FCM Token Unavailable',
        'Ensure Google Play Services is active and this Android build includes google-services.json.'
      );
      return;
    }
    setFcmToken(token);
    Swal.alert('Device FCM Token', token, [
      { text: 'Close', style: 'cancel' },
      {
        text: 'Share / Copy',
        onPress: () => {
          void Share.share({ message: token });
        },
      },
    ]);
  };

  // Filtered Notifications based on category and search query
  const filteredNotifications = useMemo(() => {
    return notifications.filter(item => {
      // Category filter
      if (activeCategory === 'unread' && item.isRead) return false;
      if (activeCategory !== 'all' && activeCategory !== 'unread' && item.category !== activeCategory) {
        return false;
      }

      // Keyword search
      const q = search.trim().toLowerCase();
      if (!q) return true;

      return (
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        (item.leadName && item.leadName.toLowerCase().includes(q)) ||
        (item.leadPhone && item.leadPhone.includes(q))
      );
    });
  }, [notifications, activeCategory, search]);

  // Counts for pills
  const counts = useMemo(() => {
    const unreadCount = notifications.filter(n => !n.isRead).length;
    const visitsCount = notifications.filter(n => n.category === 'visits').length;
    const followupsCount = notifications.filter(n => n.category === 'followups').length;
    const leadsCount = notifications.filter(n => n.category === 'leads').length;
    const systemCount = notifications.filter(n => n.category === 'system').length;

    return {
      all: notifications.length,
      unread: unreadCount,
      visits: visitsCount,
      followups: followupsCount,
      leads: leadsCount,
      system: systemCount,
    };
  }, [notifications]);

  // Category Icon & Color mapping
  const getCategoryTheme = (category: string) => {
    switch (category) {
      case 'visits':
        return { icon: 'visits', bg: '#F5F3FF', color: '#7C3AED', label: 'SITE VISIT' };
      case 'followups':
        return { icon: 'follow-ups', bg: '#FFFBEB', color: '#D97706', label: 'TASK' };
      case 'leads':
        return { icon: 'leads', bg: '#EFF6FF', color: '#2563EB', label: 'LEAD' };
      default:
        return { icon: 'shield', bg: '#F0FDFA', color: '#0D9488', label: 'SYSTEM' };
    }
  };

  return (
    <View style={styles.container}>
      {/* ════════════════════════════════════════════════════════════════════
          1. HEADER BAR
      ════════════════════════════════════════════════════════════════════ */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleGroup}>
            {onBack && (
              <TouchableOpacity
                onPress={onBack}
                style={styles.backButton}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="chevron-left" size={22} color="#0F172A" />
              </TouchableOpacity>
            )}
            <View>
              <View style={styles.titleWithBadge}>
                <Text style={styles.headerTitle}>Notifications</Text>
                {counts.unread > 0 && (
                  <View style={styles.unreadHeaderBadge}>
                    <Text style={styles.unreadHeaderBadgeText}>{counts.unread} new</Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerSub}>Client alerts, visit reminders & updates</Text>
            </View>
          </View>

          {/* Action buttons: Mark Read & Clear */}
          <View style={styles.headerActions}>
            {counts.unread > 0 && (
              <TouchableOpacity
                style={styles.actionHeaderBtn}
                activeOpacity={0.75}
                onPress={handleMarkAllRead}
              >
                <Icon name="check" size={14} color="#0D9488" />
                <Text style={styles.actionHeaderBtnText}>Read all</Text>
              </TouchableOpacity>
            )}
            {notifications.length > 0 && (
              <TouchableOpacity
                style={[styles.actionHeaderBtn, styles.clearBtn]}
                activeOpacity={0.75}
                onPress={handleClearAll}
              >
                <Icon name="trash" size={14} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Push Status & Test Bar */}
        {pushNotificationService.isSupported() && (
          <View style={styles.pushStatusBar}>
            <View style={styles.pushStatusLeft}>
              <View
                style={[
                  styles.pushStatusDot,
                  { backgroundColor: pushEnabled ? '#10B981' : '#F59E0B' },
                ]}
              />
              <Text style={styles.pushStatusText} numberOfLines={1}>
                {pushEnabled
                  ? fcmToken
                    ? 'Push & Reminders Active'
                    : 'Notifications Allowed (Syncing token...)'
                  : 'Push Notifications Disabled'}
              </Text>
            </View>
            <View style={styles.pushStatusActions}>
              {!pushEnabled && (
                <TouchableOpacity
                  style={styles.pushMiniBtn}
                  onPress={handleEnablePush}
                  activeOpacity={0.75}
                >
                  <Text style={styles.pushMiniBtnText}>Enable</Text>
                </TouchableOpacity>
              )}
              {!batteryIgnored && (
                <TouchableOpacity
                  style={styles.pushMiniBtnWarn}
                  onPress={handleOpenBatterySettings}
                  activeOpacity={0.75}
                >
                  <Text style={styles.pushMiniBtnWarnText}>Bg Battery</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.pushMiniBtn}
                onPress={handleSendTestAlert}
                disabled={isTestingPush}
                activeOpacity={0.75}
              >
                {isTestingPush ? (
                  <ActivityIndicator size="small" color="#0D9488" />
                ) : (
                  <Text style={styles.pushMiniBtnText}>Test</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pushMiniBtnMuted}
                onPress={handleShareToken}
                activeOpacity={0.75}
              >
                <Text style={styles.pushMiniBtnMutedText}>FCM</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            2. SEARCH BAR
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.searchRow}>
          <View style={styles.searchContainer}>
            <Icon name="search" size={18} color="#94A3B8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search notifications, clients, properties..."
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.clearSearchText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ════════════════════════════════════════════════════════════════════
            3. CATEGORY FILTER TABS
        ════════════════════════════════════════════════════════════════════ */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryTabsContainer}
        >
          {CATEGORY_TABS.map(tab => {
            const isSelected = activeCategory === tab.key;
            const count = counts[tab.key] || 0;

            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setActiveCategory(tab.key)}
                activeOpacity={0.7}
              >
                <Icon
                  name={tab.icon}
                  size={14}
                  color={isSelected ? '#FFFFFF' : '#64748B'}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextActive]}>
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.countBadge,
                    isSelected ? styles.countBadgeActive : styles.countBadgeInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      isSelected && styles.countBadgeTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ════════════════════════════════════════════════════════════════════
          4. NOTIFICATIONS LIST
      ════════════════════════════════════════════════════════════════════ */}
      {isLoading ? (
        <LoadingState message="Syncing notification feed..." accentColor="#0D9488" />
      ) : (
        <FlatList
          data={filteredNotifications}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => fetchNotifications(true)}
              tintColor="#0D9488"
              colors={['#0D9488']}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Icon name="bell" size={36} color="#0D9488" />
              </View>
              <Text style={styles.emptyTitle}>
                {search ? 'No Matching Notifications' : 'All Caught Up!'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? `No alerts found matching "${search}". Try searching for client names or addresses.`
                  : activeCategory === 'unread'
                  ? 'Great job! You have addressed all unread alerts.'
                  : 'You do not have any alerts in this category right now.'}
              </Text>
              {(search.length > 0 || activeCategory !== 'all') && (
                <TouchableOpacity
                  style={styles.emptyResetBtn}
                  onPress={() => {
                    setSearch('');
                    setActiveCategory('all');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emptyResetBtnText}>View All Notifications</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const theme = getCategoryTheme(item.category);
            const isUrgent = item.priority === 'high';

            return (
              <TouchableOpacity
                style={[
                  styles.card,
                  !item.isRead && styles.cardUnread,
                  isUrgent && styles.cardUrgentBorder,
                ]}
                activeOpacity={0.9}
                onPress={() => handleToggleRead(item.id)}
              >
                {/* Unread Accent Bar */}
                {!item.isRead && <View style={styles.unreadAccentBar} />}

                <View style={styles.cardHeaderRow}>
                  {/* Category Icon Badge */}
                  <View style={[styles.categoryIconWrap, { backgroundColor: theme.bg }]}>
                    <Icon name={theme.icon} size={18} color={theme.color} />
                  </View>

                  <View style={styles.cardHeaderDetails}>
                    <View style={styles.cardMetaRow}>
                      <View style={[styles.categoryTag, { backgroundColor: theme.bg }]}>
                        <Text style={[styles.categoryTagText, { color: theme.color }]}>
                          {theme.label}
                        </Text>
                      </View>
                      {isUrgent && (
                        <View style={styles.urgentBadge}>
                          <Text style={styles.urgentBadgeText}>URGENT</Text>
                        </View>
                      )}
                      <Text style={styles.cardTimeText}>{item.time}</Text>
                    </View>

                    <Text style={[styles.cardTitle, !item.isRead && styles.cardTitleBold]}>
                      {item.title}
                    </Text>
                  </View>

                  {/* Dismiss / Delete button */}
                  <TouchableOpacity
                    style={styles.dismissBtn}
                    onPress={() => handleDeleteNotification(item.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Icon name="x" size={14} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                {/* Description Body */}
                <Text style={styles.cardDesc}>{item.desc}</Text>

                {/* Action Buttons Strip */}
                <View style={styles.cardFooterActions}>
                  {item.leadPhone ? (
                    <View style={styles.contactActions}>
                      <TouchableOpacity
                        style={styles.contactBtn}
                        onPress={() => handleCall(item.leadPhone)}
                        activeOpacity={0.7}
                      >
                        <Icon name="phone" size={13} color="#0D9488" style={{ marginRight: 4 }} />
                        <Text style={styles.contactBtnText}>Call</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.contactBtn, styles.waBtn]}
                        onPress={() => handleWhatsApp(item.leadPhone, item.leadName)}
                        activeOpacity={0.7}
                      >
                        <Icon name="whatsapp" size={13} color="#16A34A" style={{ marginRight: 4 }} />
                        <Text style={[styles.contactBtnText, { color: '#16A34A' }]}>WhatsApp</Text>
                      </TouchableOpacity>
                    </View>
                  ) : <View />}

                  <TouchableOpacity
                    style={styles.primaryActionBtn}
                    onPress={() => handleAction(item)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.primaryActionBtnText}>
                      {item.actionLabel || 'View Details'} →
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingTop: Platform.OS === 'ios' ? 12 : 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  unreadHeaderBadge: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  unreadHeaderBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  headerSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  actionHeaderBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  clearBtn: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
  },
  pushStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  pushStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  pushStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pushStatusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  pushStatusActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pushMiniBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  pushMiniBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  pushMiniBtnWarn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pushMiniBtnWarnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  pushMiniBtnMuted: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  pushMiniBtnMutedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  searchRow: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    marginLeft: 8,
    paddingVertical: 0,
  },
  clearSearchText: {
    fontSize: 14,
    color: '#94A3B8',
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  categoryTabsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryPillActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
  },
  countBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  countBadgeInactive: {
    backgroundColor: '#E2E8F0',
  },
  countBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  countBadgeTextActive: {
    color: '#FFFFFF',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 10,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  cardUnread: {
    backgroundColor: '#FFFFFF',
    borderColor: '#99F6E4',
    shadowOpacity: 0.08,
  },
  cardUrgentBorder: {
    borderColor: '#FCA5A5',
  },
  unreadAccentBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 4,
    backgroundColor: '#0D9488',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  categoryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardHeaderDetails: {
    flex: 1,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  categoryTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  categoryTagText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  urgentBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  urgentBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
  },
  cardTimeText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    marginLeft: 'auto',
  },
  cardTitle: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
    lineHeight: 19,
  },
  cardTitleBold: {
    color: '#0F172A',
    fontWeight: '800',
  },
  dismissBtn: {
    padding: 4,
    marginLeft: 6,
  },
  cardDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginTop: 8,
    paddingLeft: 52,
  },
  cardFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingLeft: 52,
  },
  contactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  waBtn: {
    backgroundColor: '#F0FDF4',
    borderColor: '#DCFCE7',
  },
  contactBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  primaryActionBtn: {
    marginLeft: 'auto',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  primaryActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyResetBtn: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyResetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

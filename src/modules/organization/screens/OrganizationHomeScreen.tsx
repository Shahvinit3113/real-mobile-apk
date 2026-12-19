import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Dimensions,
  Platform,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { APP_CONFIG } from '../../../config';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';
import { propertyService } from '../../properties/services/property.service';
import { leadService } from '../../leads/services/lead.service';
import { visitService } from '../../visits/services/visit.service';
import { followUpService } from '../../followups/services/followup.service';
import { IPropertyStats, IPropertyItem } from '../../properties/interfaces/property.interface';
import { ILeadStats, ILeadItem } from '../../leads/interfaces/lead.interface';
import { ISiteVisitItem } from '../../visits/interfaces/visit.interface';
import { IFollowUpItem } from '../../followups/interfaces/followup.interface';

interface OrganizationHomeScreenProps {
  user?: IUserSafe | null;
  accessibleCodes?: string[];
  onNavigateTab?: (tabCode: string) => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function formatPriceINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '₹0';
  const val = Number(amount);
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${val.toLocaleString('en-IN')}`;
}

const DEFAULT_LEAD_STATS: ILeadStats = {
  total: 0,
  new: 0,
  contacted: 0,
  qualified: 0,
  siteVisit: 0,
  negotiation: 0,
  won: 0,
  lost: 0,
  hot: 0,
};

const DEFAULT_PROPERTY_STATS: IPropertyStats = {
  total: 0,
  available: 0,
  underOffer: 0,
  sold: 0,
  totalInventoryValue: 0,
};

export const OrganizationHomeScreen: React.FC<OrganizationHomeScreenProps> = ({
  user,
  accessibleCodes,
  onNavigateTab,
}) => {
  const hasAccess = useCallback(
    (code: string) => !accessibleCodes || accessibleCodes.includes(code),
    [accessibleCodes]
  );
  // ── States ──
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [propertyStats, setPropertyStats] = useState<IPropertyStats>(DEFAULT_PROPERTY_STATS);
  const [leadStats, setLeadStats] = useState<ILeadStats>(DEFAULT_LEAD_STATS);
  const [visitCounts, setVisitCounts] = useState({ all: 0, today: 0, upcoming: 0, completed: 0 });
  const [followUpCounts, setFollowUpCounts] = useState({ all: 0, today: 0, overdue: 0, upcoming: 0, completed: 0 });

  const [todayVisits, setTodayVisits] = useState<ISiteVisitItem[]>([]);
  const [urgentFollowUps, setUrgentFollowUps] = useState<IFollowUpItem[]>([]);
  const [recentHotLeads, setRecentHotLeads] = useState<ILeadItem[]>([]);
  const [recentProperties, setRecentProperties] = useState<IPropertyItem[]>([]);

  // ── Greetings & Context ──
  const userInitials = useMemo(() => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user?.firstName) {
      return user.firstName[0].toUpperCase();
    }
    return 'AG';
  }, [user]);

  const greetingTime = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const todayFormatted = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  // ── Communication Helpers ──
  const handleCall = (phone?: string) => {
    if (!phone) return;
    const clean = phone.replace(/[^0-9+]/g, '');
    Linking.openURL(`tel:${clean}`).catch(err => console.error('Call error:', err));
  };

  const handleWhatsApp = (phone?: string, clientName?: string) => {
    if (!phone) return;
    const clean = phone.replace(/[^0-9]/g, '');
    const greeting = encodeURIComponent(
      `Hi ${clientName || 'there'}, following up from ${user?.tenantName || 'EstateFlow Realty'}.`
    );
    Linking.openURL(`https://wa.me/${clean}?text=${greeting}`).catch(err =>
      console.error('WhatsApp error:', err)
    );
  };

  // ── Data Fetching ──
  const fetchDashboardData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setIsRefreshing(true);
      else setIsLoading(true);

      const [propStatsRes, leadStatsRes, visitsRes, followUpsRes, recentLeadsRes, recentPropsRes] =
        await Promise.allSettled([
          propertyService.getStats(),
          leadService.getLeadStats(),
          visitService.listVisits({ filter: 'today', limit: 4 }),
          followUpService.listFollowUps({ filter: 'today', limit: 4 }),
          leadService.listLeads({ limit: 6 }),
          propertyService.listProperties({ limit: 4 }),
        ]);

      if (propStatsRes.status === 'fulfilled') {
        setPropertyStats(propStatsRes.value);
      }
      if (leadStatsRes.status === 'fulfilled') {
        setLeadStats(leadStatsRes.value);
      }
      if (visitsRes.status === 'fulfilled') {
        setTodayVisits(visitsRes.value?.data || []);
        if (visitsRes.value?.counts) setVisitCounts(visitsRes.value.counts);
      }
      if (followUpsRes.status === 'fulfilled') {
        setUrgentFollowUps(followUpsRes.value?.data || []);
        if (followUpsRes.value?.counts) setFollowUpCounts(followUpsRes.value.counts);
      }
      if (recentLeadsRes.status === 'fulfilled') {
        const list = recentLeadsRes.value?.data || [];
        // Prioritize hot leads
        const sorted = [...list].sort(
          (a, b) => (b.priority === 'hot' ? 1 : 0) - (a.priority === 'hot' ? 1 : 0)
        );
        setRecentHotLeads(sorted.slice(0, 4));
      }
      if (recentPropsRes.status === 'fulfilled') {
        setRecentProperties(recentPropsRes.value?.data?.slice(0, 4) || []);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Total calculated active inventory value
  const displayInventoryValue = useMemo(() => {
    const rawVal = propertyStats?.totalInventoryValue;
    if (rawVal !== undefined && rawVal !== null && !isNaN(Number(rawVal)) && Number(rawVal) > 0) {
      return Number(rawVal);
    }
    // Fallback sum from available properties in loaded list
    if (recentProperties.length > 0) {
      const activeSum = recentProperties
        .filter(p => !p.status || p.status.toLowerCase() === 'available')
        .reduce((acc, p) => acc + (Number(p.price) || 0), 0);
      if (activeSum > 0) return activeSum;
    }
    return 0;
  }, [propertyStats?.totalInventoryValue, recentProperties]);

  // Lead Funnel Progression Data
  const leadPipelineStages = useMemo(() => {
    const total = leadStats.total || 1;
    return [
      { key: 'new', label: 'New', count: leadStats.new, color: '#3B82F6', pct: Math.round((leadStats.new / total) * 100) },
      { key: 'contacted', label: 'Contacted', count: leadStats.contacted, color: '#06B6D4', pct: Math.round((leadStats.contacted / total) * 100) },
      { key: 'qualified', label: 'Qualified', count: leadStats.qualified, color: '#F59E0B', pct: Math.round((leadStats.qualified / total) * 100) },
      { key: 'site_visit', label: 'Site Visits', count: leadStats.siteVisit, color: '#8B5CF6', pct: Math.round((leadStats.siteVisit / total) * 100) },
      { key: 'negotiation', label: 'Negotiation', count: leadStats.negotiation, color: '#EC4899', pct: Math.round((leadStats.negotiation / total) * 100) },
      { key: 'won', label: 'Deals Won', count: leadStats.won, color: '#10B981', pct: Math.round((leadStats.won / total) * 100) },
    ];
  }, [leadStats]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchDashboardData(true)}
            tintColor="#0D9488"
            colors={['#0D9488']}
          />
        }
      >
        {/* ════════════════════════════════════════════════════════════════════
            1. HERO EXECUTIVE HEADER (Navy Curved Banner)
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.heroHeader}>
          {/* Top Bar: Agency Branding & User Avatar */}
          <View style={styles.topBar}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.greetingText}>
                {greetingTime}, {user?.firstName || 'Agent'}
              </Text>
              <Text style={styles.subGreetingText} numberOfLines={1}>
                {todayFormatted}
                {user?.tenantName ? ` • ${user.tenantName}` : ''}
              </Text>
            </View>

            <View style={styles.headerRightActions}>
              {hasAccess('NOTIFICATIONS') && (
                <TouchableOpacity
                  style={styles.bellButton}
                  activeOpacity={0.8}
                  onPress={() => onNavigateTab?.('NOTIFICATIONS')}
                  accessibilityLabel="Notifications"
                >
                  <Icon name="bell" size={19} color="#FFFFFF" />
                  <View style={styles.bellBadgeDot} />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.avatarCircle}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('PROFILE')}
              >
                <Text style={styles.avatarText}>{userInitials}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Hero Financial Card: Portfolio Inventory Value */}
          <TouchableOpacity
            style={styles.pipelineCard}
            activeOpacity={0.9}
            onPress={() => onNavigateTab?.('PROPERTIES')}
          >
            <View style={styles.pipelineHeader}>
              <View style={styles.pipelineLabelRow}>
                <Icon name="sparkle" size={14} color="#5EEAD4" />
                <Text style={styles.pipelineLabel}>ACTIVE PORTFOLIO VALUE</Text>
              </View>

              {/* Mini Ascending Bar Chart Graphic */}
              <View style={styles.miniChartGraphic}>
                <View style={[styles.chartBar, { height: 10 }]} />
                <View style={[styles.chartBar, { height: 16 }]} />
                <View style={[styles.chartBar, { height: 13 }]} />
                <View style={[styles.chartBar, { height: 20 }]} />
                <View style={[styles.chartBar, { height: 26, backgroundColor: '#0D9488' }]} />
              </View>
            </View>

            <View style={styles.pipelineValueRow}>
              {isLoading && !isRefreshing ? (
                <View style={styles.loadingValueContainer}>
                  <ActivityIndicator size="small" color="#5EEAD4" />
                  <Text style={styles.loadingValueText}>Loading portfolio...</Text>
                </View>
              ) : (
                <Text style={styles.pipelineValue}>
                  {formatPriceINR(displayInventoryValue)}
                </Text>
              )}
              <View style={styles.trendRow}>
                {isLoading && !isRefreshing ? (
                  <Text style={styles.trendText}>Syncing...</Text>
                ) : propertyStats.total > 0 ? (
                  <Text style={styles.trendText}>
                    {propertyStats.available} active / {propertyStats.total} total
                  </Text>
                ) : (
                  <Text style={styles.trendText}>Active Portfolio</Text>
                )}
              </View>
            </View>

            {/* Visual Availability Bar */}
            <View style={styles.splitBarTrack}>
              <View
                style={[
                  styles.splitBarFill,
                  {
                    width: `${propertyStats.total > 0
                        ? Math.max(8, Math.round((propertyStats.available / propertyStats.total) * 100))
                        : 0
                      }%`,
                  },
                ]}
              />
            </View>

            {/* Inventory Status Distribution Pills */}
            <View style={styles.inventoryBreakdownRow}>
              <View style={styles.invPill}>
                <View style={[styles.invDot, { backgroundColor: '#10B981' }]} />
                <Text style={styles.invLabel}>
                  {isLoading && !isRefreshing ? '...' : propertyStats.available} Available
                </Text>
              </View>
              <View style={styles.invPill}>
                <View style={[styles.invDot, { backgroundColor: '#F59E0B' }]} />
                <Text style={styles.invLabel}>
                  {isLoading && !isRefreshing ? '...' : propertyStats.underOffer} Under Offer
                </Text>
              </View>
              <View style={styles.invPill}>
                <View style={[styles.invDot, { backgroundColor: '#3B82F6' }]} />
                <Text style={styles.invLabel}>
                  {isLoading && !isRefreshing ? '...' : propertyStats.sold} Sold / Closed
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* ════════════════════════════════════════════════════════════════════
            2. CORE OPERATIONS METRIC MATRIX (2x2 Grid)
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.metricsGrid}>
          {/* Card 1: Properties */}
          <TouchableOpacity
            style={styles.metricCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('PROPERTIES')}
          >
            <View style={styles.metricTopRow}>
              <View style={[styles.metricIconBox, { backgroundColor: '#F0FDFA' }]}>
                <Icon name="properties" size={18} color="#0D9488" />
              </View>
              <View style={[styles.metricBadgeWrap, { backgroundColor: '#DCFCE7' }]}>
                <Text style={[styles.metricBadge, { color: '#16A34A' }]}>
                  {propertyStats.available} Active
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{propertyStats.total || 0}</Text>
            <Text style={styles.metricLabel}>Properties</Text>
            <Text style={styles.metricSubInfo}>
              {propertyStats.underOffer} under offer
            </Text>
          </TouchableOpacity>

          {/* Card 2: Leads */}
          <TouchableOpacity
            style={styles.metricCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('LEADS')}
          >
            <View style={styles.metricTopRow}>
              <View style={[styles.metricIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Icon name="leads" size={18} color="#2563EB" />
              </View>
              <View style={[styles.metricBadgeWrap, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.metricBadge, { color: '#D97706' }]}>
                  {leadStats.hot} Hot
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{leadStats.total || 0}</Text>
            <Text style={styles.metricLabel}>Active Leads</Text>
            <Text style={styles.metricSubInfo}>
              {leadStats.new} new inquiries
            </Text>
          </TouchableOpacity>

          {/* Card 3: Site Visits */}
          <TouchableOpacity
            style={styles.metricCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('VISITS')}
          >
            <View style={styles.metricTopRow}>
              <View style={[styles.metricIconBox, { backgroundColor: '#FAF5FF' }]}>
                <Icon name="calendar" size={18} color="#7C3AED" />
              </View>
              <View style={[styles.metricBadgeWrap, { backgroundColor: '#F3E8FF' }]}>
                <Text style={[styles.metricBadge, { color: '#7E22CE' }]}>
                  {visitCounts.today} Today
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{visitCounts.all || 0}</Text>
            <Text style={styles.metricLabel}>Site Visits</Text>
            <Text style={styles.metricSubInfo}>
              {visitCounts.upcoming} upcoming
            </Text>
          </TouchableOpacity>

          {/* Card 4: Follow-ups */}
          <TouchableOpacity
            style={styles.metricCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('FOLLOW_UPS')}
          >
            <View style={styles.metricTopRow}>
              <View style={[styles.metricIconBox, { backgroundColor: '#FFF7ED' }]}>
                <Icon name="follow-ups" size={18} color="#EA580C" />
              </View>
              <View
                style={[
                  styles.metricBadgeWrap,
                  {
                    backgroundColor:
                      followUpCounts.overdue > 0 ? '#FEE2E2' : '#DCFCE7',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.metricBadge,
                    {
                      color:
                        followUpCounts.overdue > 0 ? '#DC2626' : '#16A34A',
                    },
                  ]}
                >
                  {followUpCounts.overdue > 0
                    ? `${followUpCounts.overdue} Overdue`
                    : 'On track'}
                </Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{followUpCounts.today || 0}</Text>
            <Text style={styles.metricLabel}>Due Today</Text>
            <Text style={styles.metricSubInfo}>
              {followUpCounts.all} total active
            </Text>
          </TouchableOpacity>
        </View>

        {/* ════════════════════════════════════════════════════════════════════
            3. ACTION COMMAND HUB (Quick Actions)
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <Text style={styles.sectionSubtitle}>1-tap CRM shortcuts</Text>
        </View>

        <View style={styles.quickActionsGrid}>
          {hasAccess('PROPERTIES') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('PROPERTIES')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#E0F2FE' }]}>
                <Icon name="properties" size={19} color="#0284C7" />
              </View>
              <Text style={styles.quickActionTitle}>Add Property</Text>
              <Text style={styles.quickActionSub}>Listing catalog</Text>
            </TouchableOpacity>
          )}

          {hasAccess('LEADS') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('LEADS')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#DCFCE7' }]}>
                <Icon name="leads" size={19} color="#16A34A" />
              </View>
              <Text style={styles.quickActionTitle}>New Lead</Text>
              <Text style={styles.quickActionSub}>Capture buyer</Text>
            </TouchableOpacity>
          )}

          {hasAccess('VISITS') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('VISITS')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#F3E8FF' }]}>
                <Icon name="visits" size={19} color="#9333EA" />
              </View>
              <Text style={styles.quickActionTitle}>Site Visit</Text>
              <Text style={styles.quickActionSub}>Schedule tour</Text>
            </TouchableOpacity>
          )}

          {hasAccess('FOLLOW_UPS') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('FOLLOW_UPS')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#FFEDD5' }]}>
                <Icon name="follow-ups" size={19} color="#EA580C" />
              </View>
              <Text style={styles.quickActionTitle}>Follow-up</Text>
              <Text style={styles.quickActionSub}>Call reminder</Text>
            </TouchableOpacity>
          )}

          {hasAccess('CALL_HISTORY') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('CALL_HISTORY')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#F0FDFA' }]}>
                <Icon name="phone-log" size={19} color="#0D9488" />
              </View>
              <Text style={styles.quickActionTitle}>Call History</Text>
              <Text style={styles.quickActionSub}>Recent history</Text>
            </TouchableOpacity>
          )}

          {hasAccess('USERS') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('USERS')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#EEF2FF' }]}>
                <Icon name="users" size={19} color="#4F46E5" />
              </View>
              <Text style={styles.quickActionTitle}>Staff & Team</Text>
              <Text style={styles.quickActionSub}>Seats & roles</Text>
            </TouchableOpacity>
          )}

          {hasAccess('REPORTS_ANALYTICS') && (
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('REPORTS_ANALYTICS')}
            >
              <View style={[styles.quickActionIconWrap, { backgroundColor: '#CCFBF1' }]}>
                <Icon name="reports" size={19} color="#0D9488" />
              </View>
              <Text style={styles.quickActionTitle}>Analytics</Text>
              <Text style={styles.quickActionSub}>Agency metrics</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ════════════════════════════════════════════════════════════════════
            4. ACTION NEEDED TODAY: Urgent Follow-ups & Calls
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.sectionTitle}>Follow-ups Today</Text>
            {followUpCounts.overdue > 0 && (
              <View style={styles.urgentCountBadge}>
                <Text style={styles.urgentCountText}>{followUpCounts.overdue} OVERDUE</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('FOLLOW_UPS')}
          >
            <Text style={styles.seeAllText}>
              View All ({followUpCounts.today || followUpCounts.all}) →
            </Text>
          </TouchableOpacity>
        </View>

        {urgentFollowUps.length > 0 ? (
          <View style={styles.urgentTasksContainer}>
            {urgentFollowUps.slice(0, 3).map(task => (
              <View key={task.uid} style={styles.dashboardTaskCard}>
                <View style={styles.dashboardTaskLeft}>
                  <View style={styles.taskAvatar}>
                    <Text style={styles.taskAvatarText}>
                      {(task.leadName || 'C').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.taskTitleRow}>
                      <Text style={styles.taskLeadName} numberOfLines={1}>
                        {task.leadName}
                      </Text>
                      <View
                        style={[
                          styles.taskPriorityTag,
                          task.priority === 'urgent' && { backgroundColor: '#FEE2E2' },
                          task.priority === 'high' && { backgroundColor: '#FFEDD5' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.taskPriorityTagText,
                            task.priority === 'urgent' && { color: '#DC2626' },
                            task.priority === 'high' && { color: '#EA580C' },
                          ]}
                        >
                          {(task.priority || 'NORMAL').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.taskActionTitle} numberOfLines={1}>
                      {task.title}
                    </Text>
                    <Text style={styles.taskDueTime}>
                      {task.dueTime || 'Today'} · {task.type ? task.type.toUpperCase() : 'CALL'}
                    </Text>
                  </View>
                </View>

                {/* Direct 1-tap Actions */}
                <View style={styles.taskActionsCol}>
                  {task.leadPhone ? (
                    <View style={styles.taskButtonsRow}>
                      <TouchableOpacity
                        style={styles.taskIconActionBtn}
                        onPress={() => handleCall(task.leadPhone)}
                        activeOpacity={0.7}
                      >
                        <Icon name="phone" size={13} color="#15803D" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.taskIconActionBtn, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}
                        onPress={() => handleWhatsApp(task.leadPhone, task.leadName)}
                        activeOpacity={0.7}
                      >
                        <Icon name="whatsapp" size={13} color="#16A34A" />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.emptyCardBanner}
            onPress={() => onNavigateTab?.('FOLLOW_UPS')}
            activeOpacity={0.8}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: '#DCFCE7' }]}>
              <Icon name="check" size={18} color="#16A34A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyTitle}>All Follow-ups Completed!</Text>
              <Text style={styles.emptySub}>No pending calls or tasks due today.</Text>
            </View>
            <Icon name="chevron-right" size={14} color="#0D9488" />
          </TouchableOpacity>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            5. TODAY'S SITE VISITS
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Today's Site Visits</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('VISITS')}
          >
            <Text style={styles.seeAllText}>
              All Visits ({visitCounts.today || visitCounts.all}) →
            </Text>
          </TouchableOpacity>
        </View>

        {todayVisits.length > 0 ? (
          <View style={styles.visitsListContainer}>
            {todayVisits.map(visit => (
              <TouchableOpacity
                key={visit.uid}
                style={styles.visitItemCard}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('VISITS')}
              >
                <View style={styles.timeTag}>
                  <Text style={styles.timeTagText}>{visit.scheduledTime || '11:00 AM'}</Text>
                </View>
                <View style={styles.visitDetails}>
                  <Text style={styles.visitorName}>{visit.leadName || 'Visitor'}</Text>
                  <Text style={styles.visitProperty} numberOfLines={1}>
                    {visit.propertyTitle || 'Scheduled Property Walkthrough'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        visit.status === 'completed'
                          ? '#DCFCE7'
                          : visit.status === 'cancelled'
                            ? '#FEE2E2'
                            : '#FEF3C7',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color:
                          visit.status === 'completed'
                            ? '#16A34A'
                            : visit.status === 'cancelled'
                              ? '#DC2626'
                              : '#D97706',
                      },
                    ]}
                  >
                    {(visit.status || 'SCHEDULED').toUpperCase()}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.emptyCardBanner}
            onPress={() => onNavigateTab?.('VISITS')}
            activeOpacity={0.8}
          >
            <View style={styles.emptyIconBox}>
              <Icon name="calendar" size={18} color="#9333EA" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyTitle}>No Visits Scheduled Today</Text>
              <Text style={styles.emptySub}>Tap to schedule a client walkthrough.</Text>
            </View>
            <Icon name="chevron-right" size={14} color="#0D9488" />
          </TouchableOpacity>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            6. LEAD PIPELINE CONVERSION FUNNEL
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Lead Pipeline Funnel</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('LEADS')}
          >
            <Text style={styles.seeAllText}>Pipeline View →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.funnelCard}>
          <View style={styles.funnelGrid}>
            {leadPipelineStages.map(stage => (
              <TouchableOpacity
                key={stage.key}
                style={styles.funnelStageBox}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('LEADS')}
              >
                <View style={styles.funnelStageTop}>
                  <View style={[styles.funnelStageDot, { backgroundColor: stage.color }]} />
                  <Text style={styles.funnelStageCount}>{stage.count || 0}</Text>
                </View>
                <Text style={styles.funnelStageLabel} numberOfLines={1}>
                  {stage.label}
                </Text>
                <View style={styles.funnelBarBackground}>
                  <View
                    style={[
                      styles.funnelBarFill,
                      {
                        backgroundColor: stage.color,
                        width: `${Math.max(12, Math.min(100, stage.pct))}%`,
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ════════════════════════════════════════════════════════════════════
            7. RECENT HOT PROSPECTS (High-Priority Leads)
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>High-Intent Prospects</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('LEADS')}
          >
            <Text style={styles.seeAllText}>All Leads ({leadStats.total}) →</Text>
          </TouchableOpacity>
        </View>

        {recentHotLeads.length > 0 ? (
          <View style={styles.leadsListContainer}>
            {recentHotLeads.map(lead => (
              <TouchableOpacity
                key={lead.uid}
                style={styles.leadItemCard}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('LEADS')}
              >
                <View style={styles.leadAvatar}>
                  <Text style={styles.leadAvatarText}>
                    {(lead.name || 'L').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.leadDetails}>
                  <View style={styles.leadTitleRow}>
                    <Text style={styles.leadName} numberOfLines={1}>
                      {lead.name}
                    </Text>
                    {lead.priority === 'hot' && (
                      <View style={styles.hotBadge}>
                        <Text style={styles.hotBadgeText}>HOT</Text>
                      </View>
                    )}
                    {lead.stage && (
                      <View style={styles.stageMiniPill}>
                        <Text style={styles.stageMiniPillText}>
                          {(lead.stage).toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.leadType} numberOfLines={1}>
                    {[lead.bhkPreference, lead.preferredLocality || lead.preferredCity].filter(Boolean).join(' • ') || 'Any requirement'}
                  </Text>
                  <Text style={styles.leadBudget}>
                    Budget: {lead.budgetMax ? formatPriceINR(lead.budgetMax) : 'Flexible'}
                  </Text>
                </View>
                <Icon name="chevron-right" size={14} color="#CBD5E1" />
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.emptyCardBanner}
            onPress={() => onNavigateTab?.('LEADS')}
            activeOpacity={0.8}
          >
            <View style={styles.emptyIconBox}>
              <Icon name="leads" size={18} color="#16A34A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyTitle}>No Leads Yet</Text>
              <Text style={styles.emptySub}>Tap to capture your first client inquiry.</Text>
            </View>
            <Icon name="chevron-right" size={14} color="#0D9488" />
          </TouchableOpacity>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            8. FEATURED PROPERTIES CATALOG
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Featured Properties</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('PROPERTIES')}
          >
            <Text style={styles.seeAllText}>All Units ({propertyStats.total}) →</Text>
          </TouchableOpacity>
        </View>

        {recentProperties.length > 0 ? (
          <View style={styles.propertiesContainer}>
            {recentProperties.map(property => (
              <TouchableOpacity
                key={property.uid}
                style={styles.propertyItemCard}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('PROPERTIES')}
              >
                <View style={styles.propertyThumbBox}>
                  <Icon name="building" size={20} color="#0D9488" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.propertyTopLine}>
                    <Text style={styles.propertyTitle} numberOfLines={1}>
                      {property.title}
                    </Text>
                    <View style={styles.propertyStatusBadge}>
                      <Text style={styles.propertyStatusText}>
                        {(property.status || 'AVAILABLE').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.propertySub} numberOfLines={1}>
                    {[property.bhk, property.locality, property.city].filter(Boolean).join(' · ')}
                  </Text>
                  <Text style={styles.propertyPriceText}>
                    {formatPriceINR(property.price)}
                  </Text>
                </View>
                <Icon name="chevron-right" size={14} color="#CBD5E1" />
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.emptyCardBanner}
            onPress={() => onNavigateTab?.('PROPERTIES')}
            activeOpacity={0.8}
          >
            <View style={styles.emptyIconBox}>
              <Icon name="properties" size={18} color="#0284C7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyTitle}>Add Your First Property</Text>
              <Text style={styles.emptySub}>Start building your agency inventory catalog.</Text>
            </View>
            <Icon name="chevron-right" size={14} color="#0D9488" />
          </TouchableOpacity>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            9. AGENCY SYSTEM HEALTH FOOTER
        ════════════════════════════════════════════════════════════════════ */}
        <View style={styles.systemHealthCard}>
          <View style={styles.systemHealthLeft}>
            <Icon name="shield" size={16} color="#10B981" />
            <Text style={styles.systemHealthTitle}>
              {APP_CONFIG.NAME} • {user?.tenantPlanName || APP_CONFIG.DEFAULT_PLAN}
            </Text>
          </View>
          <Text style={styles.systemHealthSub}>
            All CRM services & live sync active
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 48,
  },

  /* 1. Hero Navy Header */
  heroHeader: {
    backgroundColor: colors.navy,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingTop: Platform.OS === 'ios' ? 12 : 16,
    paddingHorizontal: 16,
    paddingBottom: 34,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  agencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(13, 148, 136, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(13, 148, 136, 0.4)',
  },
  agencyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#5EEAD4',
    letterSpacing: 0.6,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#6EE7B7',
    letterSpacing: 0.4,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subGreetingText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 9,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#0F172A',
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#5EEAD4',
    position: 'relative',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  avatarRoleBadge: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatarRoleText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#5EEAD4',
  },

  /* Portfolio Financial Hero Card */
  pipelineCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  pipelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pipelineLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pipelineLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
  },
  miniChartGraphic: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    height: 26,
  },
  chartBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
  },
  pipelineValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    minHeight: 38,
  },
  loadingValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingValueText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#94A3B8',
  },
  pipelineValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  trendRow: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34D399',
  },
  splitBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#334155',
    overflow: 'hidden',
    marginBottom: 12,
  },
  splitBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  inventoryBreakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    flexWrap: 'wrap',
  },
  invPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  invDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  invLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#CBD5E1',
  },

  /* 2. Operations Metric Matrix (2x2 Grid) */
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginTop: -20,
    marginBottom: 14,
    gap: 10,
  },
  metricCard: {
    width: (SCREEN_WIDTH - 32 - 10) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  metricTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metricIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricBadgeWrap: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metricBadge: {
    fontSize: 10,
    fontWeight: '800',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  metricSubInfo: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },

  /* Section Headers */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  urgentCountBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  urgentCountText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.4,
  },

  /* 3. Command Grid */
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 10,
  },
  quickActionBtn: {
    width: (SCREEN_WIDTH - 32 - 20) / 3,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  quickActionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickActionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  quickActionSub: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 1,
    textAlign: 'center',
  },

  /* 4. Urgent Tasks & Follow-ups */
  urgentTasksContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  dashboardTaskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#0D9488',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  dashboardTaskLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    marginRight: 8,
  },
  taskAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0D9488',
  },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  taskLeadName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  taskPriorityTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  taskPriorityTagText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748B',
  },
  taskActionTitle: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  taskDueTime: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  taskActionsCol: {
    alignItems: 'flex-end',
  },
  taskButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  taskIconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty State Card */
  emptyCardBanner: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  emptyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },

  /* 5. Site Visits */
  visitsListContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  visitItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  timeTag: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  timeTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
  },
  visitDetails: {
    flex: 1,
  },
  visitorName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  visitProperty: {
    fontSize: 11,
    color: '#64748B',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  /* 6. Lead Funnel */
  funnelCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  funnelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  funnelStageBox: {
    width: (SCREEN_WIDTH - 32 - 28 - 20) / 3,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  funnelStageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  funnelStageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  funnelStageCount: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  funnelStageLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  funnelBarBackground: {
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  funnelBarFill: {
    height: '100%',
    borderRadius: 2,
  },

  /* 7. Leads List */
  leadsListContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  leadItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  leadAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
  },
  leadDetails: {
    flex: 1,
  },
  leadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  leadName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  hotBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  hotBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#DC2626',
  },
  stageMiniPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  stageMiniPillText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#64748B',
  },
  leadType: {
    fontSize: 11,
    color: '#475569',
  },
  leadBudget: {
    fontSize: 10,
    fontWeight: '600',
    color: '#0D9488',
    marginTop: 2,
  },

  /* 8. Properties List */
  propertiesContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  propertyItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  propertyThumbBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  propertyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    marginRight: 6,
  },
  propertyStatusBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  propertyStatusText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#475569',
  },
  propertySub: {
    fontSize: 11,
    color: '#64748B',
  },
  propertyPriceText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D9488',
    marginTop: 2,
  },

  /* 9. System Health */
  systemHealthCard: {
    marginTop: 20,
    marginHorizontal: 16,
    padding: 14,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  systemHealthLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  systemHealthTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  systemHealthSub: {
    fontSize: 10,
    color: '#64748B',
  },
});

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';
import {
  reportService,
  IPlatformReportSummary,
} from '../../../services/reports/report.service';
import { organizationService } from '../organizations/services/organization.service';
import { IOrganizationItem } from '../organizations/interfaces/organization.interface';

interface AdminDashboardScreenProps {
  user?: IUserSafe | null;
  onNavigateTab?: (tabCode: string) => void;
}

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  user,
  onNavigateTab,
}) => {
  const [summary, setSummary] = useState<IPlatformReportSummary | null>(null);
  const [recentOrgs, setRecentOrgs] = useState<IOrganizationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [summaryRes, orgsRes] = await Promise.all([
        reportService.getPlatformSummary(),
        organizationService.listOrganizations({ page: 1, limit: 5, status: 'all' }),
      ]);

      setSummary(summaryRes);
      setRecentOrgs(orgsRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load platform overview');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const userInitials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : user?.firstName
        ? `${user.firstName[0]}`.toUpperCase()
        : 'AD';

  const totalOrgs = summary?.totalOrganizations ?? 0;
  const activeOrgs = summary?.activeOrganizations ?? 0;
  const inactiveOrgs = Math.max(0, totalOrgs - activeOrgs);
  const totalUsers = summary?.totalUsers ?? 0;
  const totalPlans = summary?.totalPlans ?? 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            tintColor="#38BDF8"
          />
        }
      >
        {/* Top Master Admin Hero Banner */}
        <View style={styles.heroHeader}>
          {/* Top Greeting & Admin Badge */}
          <View style={styles.topBar}>
            <View>
              <View style={styles.badgeRow}>
                <View style={styles.platformBadge}>
                  <Text style={styles.platformBadgeText}>PLATFORM ROOT ADMIN</Text>
                </View>
                <View style={styles.statusDot} />
                <Text style={styles.liveSystemText}>System Online</Text>
              </View>
              <Text style={styles.greetingText}>
                Hello, {user?.firstName || 'Administrator'}
              </Text>
              <Text style={styles.subGreetingText}>
                Multi-Tenant Infrastructure Management
              </Text>
            </View>
            <TouchableOpacity
              style={styles.avatarCircle}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('PROFILE')}
            >
              <Text style={styles.avatarText}>{userInitials}</Text>
            </TouchableOpacity>
          </View>

          {/* Platform Performance Card */}
          <View style={styles.platformMetricCard}>
            <View style={styles.metricCardHeader}>
              <View style={styles.metricCardTitleRow}>
                <Icon name="building" size={16} color={colors.primaryLight} />
                <Text style={styles.metricCardLabel}>MANAGED ORGANIZATIONS</Text>
              </View>
              <View style={styles.healthPill}>
                <Text style={styles.healthPillText}>99.98% UPTIME</Text>
              </View>
            </View>

            <View style={styles.primaryMetricRow}>
              <Text style={styles.metricBigNumber}>{loading ? '—' : totalOrgs}</Text>
              <Text style={styles.metricSubUnit}>Total Tenants</Text>
            </View>

            <View style={styles.breakdownRow}>
              <View style={styles.breakdownItem}>
                <View style={[styles.dotIndicator, { backgroundColor: '#10B981' }]} />
                <Text style={styles.breakdownText}>{activeOrgs} Active</Text>
              </View>
              <View style={styles.breakdownItem}>
                <View style={[styles.dotIndicator, { backgroundColor: '#F59E0B' }]} />
                <Text style={styles.breakdownText}>{inactiveOrgs} Inactive</Text>
              </View>
              <View style={styles.breakdownItem}>
                <View style={[styles.dotIndicator, { backgroundColor: '#6366F1' }]} />
                <Text style={styles.breakdownText}>{totalPlans} Plans</Text>
              </View>
            </View>
          </View>
        </View>

        {error && (
          <TouchableOpacity
            style={styles.errorBanner}
            activeOpacity={0.8}
            onPress={() => loadDashboard(true)}
          >
            <Text style={styles.errorBannerText}>{error} — Tap to retry</Text>
          </TouchableOpacity>
        )}

        {/* 3 Platform Stats Summary Cards */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <View style={[styles.statIconWrap, { backgroundColor: '#EFF6FF' }]}>
              <Icon name="building" size={18} color="#2563EB" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalOrgs}</Text>
            <Text style={styles.statLabel}>Organizations</Text>
            <Text style={styles.statSub}>Manage Tenants →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('USERS')}
          >
            <View style={[styles.statIconWrap, { backgroundColor: '#F0FDF4' }]}>
              <Icon name="users" size={18} color="#16A34A" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalUsers}</Text>
            <Text style={styles.statLabel}>Total Users</Text>
            <Text style={styles.statSub}>Across Tenants →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('PLANS')}
          >
            <View style={[styles.statIconWrap, { backgroundColor: '#FAF5FF' }]}>
              <Icon name="shield" size={18} color="#9333EA" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalPlans}</Text>
            <Text style={styles.statLabel}>SaaS Plans</Text>
            <Text style={styles.statSub}>Configure Tiers →</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Platform Actions */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Platform Quick Actions</Text>
        </View>
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#DBEAFE' }]}>
              <Icon name="building" size={20} color="#1D4ED8" />
            </View>
            <Text style={styles.actionBtnTitle}>All Organizations</Text>
            <Text style={styles.actionBtnSub}>Browse & provision</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('USERS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#DCFCE7' }]}>
              <Icon name="users" size={20} color="#15803D" />
            </View>
            <Text style={styles.actionBtnTitle}>Platform Users</Text>
            <Text style={styles.actionBtnSub}>Admins & operators</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ROLES')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#F3E8FF' }]}>
              <Icon name="shield" size={20} color="#7E22CE" />
            </View>
            <Text style={styles.actionBtnTitle}>Roles & Access</Text>
            <Text style={styles.actionBtnSub}>Permission matrix</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ITEMS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#FFEDD5' }]}>
              <Icon name="box" size={20} color="#C2410C" />
            </View>
            <Text style={styles.actionBtnTitle}>Items Catalog</Text>
            <Text style={styles.actionBtnSub}>Global inventories</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Client Organizations */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Recent Customer Organizations</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <Text style={styles.seeAllText}>View All ({totalOrgs}) →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.orgListContainer}>
          {loading ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.emptyCardText}>Loading organizations...</Text>
            </View>
          ) : recentOrgs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardText}>No customer organizations found yet.</Text>
            </View>
          ) : (
            recentOrgs.map((org) => {
              const isOrgActive = org.isActive;
              const statusLabel = isOrgActive ? 'Active' : 'Inactive';
              const planLabel = org.planName || org.planCode || 'Standard';
              const seatsCount = org.userCount ?? 0;

              return (
                <TouchableOpacity
                  key={org.uid}
                  style={styles.orgCard}
                  activeOpacity={0.8}
                  onPress={() => onNavigateTab?.('ORGANIZATIONS')}
                >
                  <View style={styles.orgCardAvatar}>
                    <Text style={styles.orgCardAvatarText}>
                      {org.name.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.orgCardDetails}>
                    <View style={styles.orgCardTopLine}>
                      <Text style={styles.orgCardName} numberOfLines={1}>
                        {org.name}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: isOrgActive ? '#DCFCE7' : '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: isOrgActive ? '#15803D' : '#B45309' },
                          ]}
                        >
                          {statusLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.orgCardMeta}>
                      <Text style={styles.orgCardCode}>CODE: {org.code}</Text>
                      <Text style={styles.orgCardDot}>•</Text>
                      <Text style={styles.orgCardPlan}>{planLabel}</Text>
                      <Text style={styles.orgCardDot}>•</Text>
                      <Text style={styles.orgCardUsers}>{seatsCount} users</Text>
                    </View>
                  </View>

                  <Icon name="chevron-right" size={16} color={colors.gray400} />
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Manage Button Card */}
        <TouchableOpacity
          style={styles.manageAllBanner}
          activeOpacity={0.85}
          onPress={() => onNavigateTab?.('ORGANIZATIONS')}
        >
          <View>
            <Text style={styles.manageAllTitle}>Manage All Client Organizations</Text>
            <Text style={styles.manageAllSub}>Provision tenants, edit subscriptions & configure limits</Text>
          </View>
          <View style={styles.manageAllIcon}>
            <Icon name="chevron-right" size={18} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroHeader: {
    backgroundColor: '#0F172A',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  platformBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  platformBadgeText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginLeft: 8,
    marginRight: 4,
  },
  liveSystemText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  greetingText: {
    ...typography.title,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  subGreetingText: {
    ...typography.caption,
    color: '#94A3B8',
    marginTop: 2,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E293B',
    borderWidth: 2,
    borderColor: '#38BDF8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 16,
  },
  switcherBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: spacing.md,
  },
  switcherLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  switcherIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  switcherTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  switcherSub: {
    color: '#94A3B8',
    fontSize: 11,
  },
  switcherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  switcherPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  platformMetricCard: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#334155',
  },
  metricCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricCardLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  healthPill: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  healthPillText: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
  },
  primaryMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 10,
  },
  metricBigNumber: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
  },
  metricSubUnit: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
  },
  breakdownRow: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  breakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dotIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  breakdownText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    marginTop: -16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 1,
  },
  statSub: {
    fontSize: 10,
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    gap: 10,
    marginTop: spacing.xs,
  },
  actionBtn: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionBtnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionBtnSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  orgListContainer: {
    paddingHorizontal: spacing.md,
    gap: 8,
    marginTop: spacing.xs,
  },
  orgCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  orgCardAvatar: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  orgCardAvatarText: {
    color: '#0369A1',
    fontWeight: '800',
    fontSize: 14,
  },
  orgCardDetails: {
    flex: 1,
  },
  orgCardTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 6,
  },
  orgCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  orgCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 4,
  },
  orgCardCode: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  orgCardDot: {
    fontSize: 11,
    color: '#CBD5E1',
  },
  orgCardPlan: {
    fontSize: 11,
    color: '#2563EB',
    fontWeight: '600',
  },
  orgCardUsers: {
    fontSize: 11,
    color: '#64748B',
  },
  manageAllBanner: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manageAllTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  manageAllSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  manageAllIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorBanner: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorBannerText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  emptyCardText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
});

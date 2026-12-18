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
  Platform,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing } from '../../../theme';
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
  const activeRate = totalOrgs > 0 ? Math.round((activeOrgs / totalOrgs) * 100) : 0;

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
            colors={['#0D9488']}
          />
        }
      >
        {/* Top Master Admin Hero Banner */}
        <View style={styles.heroHeader}>
          <View style={styles.topBar}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.greetingText}>
                Hello, {user?.firstName || 'Administrator'}
              </Text>
              <Text style={styles.subGreetingText}>
                Platform Control Center
              </Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('NOTIFICATIONS')}
                accessibilityLabel="Notifications"
              >
                <Icon name="bell" size={19} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.avatarCircle}
                activeOpacity={0.8}
                onPress={() => onNavigateTab?.('PROFILE')}
              >
                <Text style={styles.avatarText}>{userInitials}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Platform Overview Hero Card */}
          <TouchableOpacity
            style={styles.platformMetricCard}
            activeOpacity={0.9}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <View style={styles.metricCardHeader}>
              <View style={styles.metricCardTitleRow}>
                <View style={styles.metricPulseDot} />
                <Text style={styles.metricCardLabel}>MANAGED ORGANIZATIONS</Text>
              </View>
              <View style={styles.ratePill}>
                <Text style={styles.ratePillText}>
                  {loading ? '—' : `${activeRate}% ACTIVE`}
                </Text>
              </View>
            </View>

            <View style={styles.primaryMetricRow}>
              <Text style={styles.metricBigNumber}>{loading ? '—' : totalOrgs}</Text>
              <Text style={styles.metricSubUnit}>Total Tenants</Text>
            </View>

            {/* Visual Active/Inactive Split Bar */}
            <View style={styles.splitBarTrack}>
              <View
                style={[
                  styles.splitBarActive,
                  { width: `${totalOrgs > 0 ? Math.max(6, activeRate) : 0}%` },
                ]}
              />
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
                <View style={[styles.dotIndicator, { backgroundColor: '#38BDF8' }]} />
                <Text style={styles.breakdownText}>{totalPlans} Active Plans</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {error && (
          <TouchableOpacity
            style={styles.errorBanner}
            activeOpacity={0.8}
            onPress={() => loadDashboard(true)}
          >
            <Icon name="refresh" size={14} color="#B91C1C" />
            <Text style={styles.errorBannerText}>{error} — Tap to retry</Text>
          </TouchableOpacity>
        )}

        {/* Overlapping 3-Column Platform KPI Strip */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <View style={styles.statCardTop}>
              <View style={[styles.statIconWrap, { backgroundColor: '#EFF6FF' }]}>
                <Icon name="building" size={17} color="#2563EB" />
              </View>
              <Icon name="chevron-right" size={13} color="#94A3B8" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalOrgs}</Text>
            <Text style={styles.statLabel}>Organizations</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('USERS')}
          >
            <View style={styles.statCardTop}>
              <View style={[styles.statIconWrap, { backgroundColor: '#F0FDF4' }]}>
                <Icon name="users" size={17} color="#16A34A" />
              </View>
              <Icon name="chevron-right" size={13} color="#94A3B8" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalUsers}</Text>
            <Text style={styles.statLabel}>Total Users</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.statCard}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('PLANS')}
          >
            <View style={styles.statCardTop}>
              <View style={[styles.statIconWrap, { backgroundColor: '#F0FDFA' }]}>
                <Icon name="briefcase" size={17} color="#0D9488" />
              </View>
              <Icon name="chevron-right" size={13} color="#94A3B8" />
            </View>
            <Text style={styles.statNumber}>{loading ? '—' : totalPlans}</Text>
            <Text style={styles.statLabel}>SaaS Plans</Text>
          </TouchableOpacity>
        </View>

        {/* Balanced 2x2 Quick Platform Actions */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <Text style={styles.sectionSub}>Platform shortcuts</Text>
        </View>
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ORGANIZATIONS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#EFF6FF' }]}>
              <Icon name="building" size={19} color="#2563EB" />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionBtnTitle}>Organizations</Text>
              <Text style={styles.actionBtnSub}>Browse & provision</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('USERS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#F0FDF4' }]}>
              <Icon name="users" size={19} color="#16A34A" />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionBtnTitle}>Platform Users</Text>
              <Text style={styles.actionBtnSub}>Admins & operators</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('ROLES')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#FAF5FF' }]}>
              <Icon name="shield" size={19} color="#7C3AED" />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionBtnTitle}>Roles & Access</Text>
              <Text style={styles.actionBtnSub}>Permission matrix</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.8}
            onPress={() => onNavigateTab?.('PLANS')}
          >
            <View style={[styles.actionIconWrap, { backgroundColor: '#F0FDFA' }]}>
              <Icon name="briefcase" size={19} color="#0D9488" />
            </View>
            <View style={styles.actionTextCol}>
              <Text style={styles.actionBtnTitle}>Plans & Pricing</Text>
              <Text style={styles.actionBtnSub}>Tiers & seat limits</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Recent Client Organizations */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Recent Organizations</Text>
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
              <Icon name="building" size={26} color="#CBD5E1" />
              <Text style={styles.emptyCardText}>No customer organizations found yet.</Text>
            </View>
          ) : (
            recentOrgs.map(org => {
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
                      <Text style={styles.orgCardCode}>{org.code}</Text>
                      <Text style={styles.orgCardDot}>•</Text>
                      <View style={styles.planPill}>
                        <Text style={styles.orgCardPlan}>{planLabel}</Text>
                      </View>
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
    paddingBottom: 36,
  },
  heroHeader: {
    backgroundColor: '#0F172A',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 12 : 16,
    paddingBottom: 34,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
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
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#0D9488',
    borderWidth: 2,
    borderColor: '#5EEAD4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  platformMetricCard: {
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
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
    gap: 7,
  },
  metricPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#14B8A6',
  },
  metricCardLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  ratePill: {
    backgroundColor: 'rgba(20, 184, 166, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  ratePillText: {
    color: '#5EEAD4',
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
    fontSize: 32,
    fontWeight: '900',
  },
  metricSubUnit: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  splitBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#334155',
    overflow: 'hidden',
    marginBottom: 12,
  },
  splitBarActive: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  breakdownRow: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  breakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dotIndicator: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  breakdownText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    marginTop: -20,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  statCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSub: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0D9488',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    gap: 10,
  },
  actionBtn: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  actionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextCol: {
    flex: 1,
  },
  actionBtnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionBtnSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  orgListContainer: {
    paddingHorizontal: spacing.md,
    gap: 8,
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
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  orgCardAvatarText: {
    color: '#0F766E',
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
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  orgCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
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
  planPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  orgCardPlan: {
    fontSize: 10,
    color: '#2563EB',
    fontWeight: '700',
  },
  orgCardUsers: {
    fontSize: 11,
    color: '#64748B',
  },
  errorBanner: {
    marginHorizontal: spacing.md,
    marginTop: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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

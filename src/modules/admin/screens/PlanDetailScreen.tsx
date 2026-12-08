import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { colors, spacing } from '../../../theme';
import { IPlanDefinition } from '../organizations/interfaces/organization.interface';

interface PlanDetailScreenProps {
  plan: IPlanDefinition;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const PLAN_AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue (Starter)
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple (Growth)
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green (Enterprise)
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange (Custom)
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
];

function getPlanAvatar(name: string) {
  const charCode = (name || '').charCodeAt(0) || 0;
  const palette = PLAN_AVATAR_PALETTES[charCode % PLAN_AVATAR_PALETTES.length];
  const words = (name || '').trim().split(/\s+/);
  let initials = 'PL';
  if (words.length >= 2 && words[0] && words[1]) {
    initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].slice(0, 2).toUpperCase();
  } else if (words.length === 1 && words[0].length === 1) {
    initials = words[0].toUpperCase();
  }
  return { palette, initials };
}

export const AGENCY_MODULE_CATALOG = [
  {
    code: 'HOME',
    label: 'Dashboard & Overview',
    icon: 'home',
    desc: 'Real-time pipeline metrics, team leaderboards, and daily brokerage agenda',
  },
  {
    code: 'PROPERTIES',
    label: 'Properties Catalog',
    icon: 'properties',
    desc: 'Inventory repository, project units, amenities, pricing, and media galleries',
  },
  {
    code: 'LEADS',
    label: 'Lead Pipeline',
    icon: 'leads',
    desc: 'Prospective buyer tracking, inquiry channels, stages, and agent assignments',
  },
  {
    code: 'VISITS',
    label: 'Site Visits',
    icon: 'visits',
    desc: 'Property viewing schedules, client check-ins, route logs, and visit feedback',
  },
  {
    code: 'FOLLOW_UPS',
    label: 'Follow-ups',
    icon: 'follow-ups',
    desc: 'Client touchpoints, automated reminders, and call logging tasks',
  },
  {
    code: 'SETTINGS',
    label: 'Agency Settings',
    icon: 'settings',
    desc: 'Brokerage business profiles, localization, and organizational preferences',
  },
  {
    code: 'CONTACTS',
    label: 'Contacts Directory',
    icon: 'contacts',
    desc: 'Centralized directory of clients, investors, developers, and partners',
  },
  {
    code: 'DEALS_COMMISSIONS',
    label: 'Deals & Commission',
    icon: 'deals',
    desc: 'Deal closures, milestone commissions, agent splits, and payout audit logs',
  },
  {
    code: 'TEAM_MANAGEMENT',
    label: 'Team & Agents',
    icon: 'team',
    desc: 'Agent onboarding, seat distribution, team branches, and access privileges',
  },
  {
    code: 'REPORTS_ANALYTICS',
    label: 'Reports & Analytics',
    icon: 'reports',
    desc: 'Revenue forecasting, conversion funnel analytics, and team KPIs',
  },
  {
    code: 'NOTIFICATIONS',
    label: 'Broadcast Alerts',
    icon: 'bell',
    desc: 'System-wide brokerage broadcasts, priority announcements, and push alerts',
  },
];

export const PlanDetailScreen: React.FC<PlanDetailScreenProps> = ({
  plan,
  onBack,
  onEdit,
  onDelete,
}) => {
  const [moduleFilter, setModuleFilter] = useState<'all' | 'included' | 'excluded'>('all');

  const { palette, initials } = getPlanAvatar(plan.name);
  const includedCodes = plan.includedMenuCodes || [];
  const includedCount = includedCodes.length;
  const totalCount = AGENCY_MODULE_CATALOG.length;
  const excludedCount = totalCount - includedCount;

  // Filter modules based on selected pill
  const filteredModules = AGENCY_MODULE_CATALOG.filter(mod => {
    const isIncluded = includedCodes.includes(mod.code);
    if (moduleFilter === 'included') return isIncluded;
    if (moduleFilter === 'excluded') return !isIncluded;
    return true;
  });

  // Calculate annual savings if annual price is less than 12 * monthly price
  const monthlyTotal = Number(plan.monthlyPrice || 0) * 12;
  const annualTotal = Number(plan.annualPrice || 0);
  const annualSavings = monthlyTotal > annualTotal ? monthlyTotal - annualTotal : 0;
  const savingsPercent =
    monthlyTotal > 0 && annualSavings > 0
      ? Math.round((annualSavings / monthlyTotal) * 100)
      : 0;

  // Cost per user calculation
  const users = Math.max(1, plan.maxUsers || 1);
  const monthlyPerUser = Math.round(Number(plan.monthlyPrice || 0) / users);
  const annualMonthlyPerUser = Math.round(annualTotal / 12 / users);

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <Icon name="chevron-left" size={18} color="#0F172A" />
          <Text style={styles.backButtonText}>Plans</Text>
        </TouchableOpacity>

        <Text style={styles.navTitle} numberOfLines={1}>
          Plan Details
        </Text>

        <TouchableOpacity style={styles.editHeaderBtn} onPress={onEdit} activeOpacity={0.7}>
          <Text style={styles.editHeaderBtnText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Plan Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={[styles.largeAvatar, { backgroundColor: palette.bg }]}>
              <Text style={[styles.largeAvatarText, { color: palette.text }]}>{initials}</Text>
            </View>

            <View style={styles.heroTitleCol}>
              <Text style={styles.planName}>{plan.name}</Text>
              <View style={styles.codeAndStatusRow}>
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>#{plan.code.toUpperCase()}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    plan.isActive === false && styles.statusPillInactive,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      plan.isActive === false && styles.statusDotInactive,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      plan.isActive === false && styles.statusTextInactive,
                    ]}
                  >
                    {plan.isActive === false ? 'Inactive Tier' : 'Active Tier'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {Boolean(plan.description) && (
            <Text style={styles.planDescription}>{plan.description}</Text>
          )}

          {/* Quick Metrics Bar */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>👥 {plan.maxUsers}</Text>
              <Text style={styles.statLabel}>User Seats</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                ₹{Number(plan.monthlyPrice).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.statLabel}>Monthly</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                ₹{Number(plan.annualPrice).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.statLabel}>Annual</Text>
            </View>
          </View>
        </View>

        {/* Pricing & Billing Breakdown Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Text style={styles.sectionEmoji}>💎</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: '#4338CA' }]}>
              PRICING & BILLING OPTIONS
            </Text>
          </View>

          {/* Monthly Billing Tier Box */}
          <View style={styles.pricingTierBox}>
            <View style={styles.pricingTierHeader}>
              <View>
                <Text style={styles.pricingTierTitle}>Monthly Billing</Text>
                <Text style={styles.pricingTierSub}>Pay month-to-month, cancel anytime</Text>
              </View>
              <View style={styles.billingBadgeMonthly}>
                <Text style={styles.billingBadgeMonthlyText}>MONTHLY</Text>
              </View>
            </View>
            <View style={styles.priceDisplayRow}>
              <Text style={styles.currencySymbol}>₹</Text>
              <Text style={styles.priceAmount}>
                {Number(plan.monthlyPrice).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.priceInterval}>/ month</Text>
            </View>
            <Text style={styles.perUserMeta}>
              Equivalent to ₹{monthlyPerUser.toLocaleString('en-IN')} per user/month for {users}{' '}
              seats
            </Text>
          </View>

          {/* Annual Billing Tier Box */}
          <View style={[styles.pricingTierBox, styles.pricingTierBoxAnnual]}>
            <View style={styles.pricingTierHeader}>
              <View>
                <View style={styles.annualTitleWithTagRow}>
                  <Text style={styles.pricingTierTitle}>Annual Billing</Text>
                  {savingsPercent > 0 && (
                    <View style={styles.savingsTag}>
                      <Text style={styles.savingsTagText}>SAVE {savingsPercent}%</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.pricingTierSub}>Billed upfront for 12 months</Text>
              </View>
              <View style={styles.billingBadgeAnnual}>
                <Text style={styles.billingBadgeAnnualText}>ANNUAL</Text>
              </View>
            </View>

            <View style={styles.priceDisplayRow}>
              <Text style={styles.currencySymbol}>₹</Text>
              <Text style={styles.priceAmount}>
                {Number(plan.annualPrice).toLocaleString('en-IN')}
              </Text>
              <Text style={styles.priceInterval}>/ year</Text>
            </View>

            <Text style={styles.perUserMeta}>
              Effective ₹{Math.round(annualTotal / 12).toLocaleString('en-IN')}/mo (₹
              {annualMonthlyPerUser.toLocaleString('en-IN')} per seat/month)
            </Text>

            {annualSavings > 0 && (
              <View style={styles.annualSavingsNote}>
                <Text style={styles.annualSavingsNoteText}>
                  🎁 Brokerages save ₹{annualSavings.toLocaleString('en-IN')} per year compared to
                  monthly billing.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Included Agency Modules Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRowBetween}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#F0FDFA' }]}>
                <Icon name="grid" size={16} color="#0D9488" />
              </View>
              <Text style={[styles.sectionTitle, { color: '#0D9488' }]}>
                MODULES & PERMISSIONS
              </Text>
            </View>
            <View style={styles.countBadgePill}>
              <Text style={styles.countBadgeText}>
                {includedCount}/{totalCount} Active
              </Text>
            </View>
          </View>

          {/* Seat Quota Progress Indicator */}
          <View style={styles.moduleProgressTrack}>
            <View
              style={[
                styles.moduleProgressBar,
                { width: `${Math.round((includedCount / totalCount) * 100)}%` },
              ]}
            />
          </View>

          {/* Module Filter Pills */}
          <View style={styles.moduleFilterRow}>
            <TouchableOpacity
              style={[
                styles.moduleFilterBtn,
                moduleFilter === 'all' && styles.moduleFilterBtnActive,
              ]}
              onPress={() => setModuleFilter('all')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.moduleFilterBtnText,
                  moduleFilter === 'all' && styles.moduleFilterBtnTextActive,
                ]}
              >
                All ({totalCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.moduleFilterBtn,
                moduleFilter === 'included' && styles.moduleFilterBtnActive,
              ]}
              onPress={() => setModuleFilter('included')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.moduleFilterBtnText,
                  moduleFilter === 'included' && styles.moduleFilterBtnTextActive,
                ]}
              >
                Included ({includedCount})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.moduleFilterBtn,
                moduleFilter === 'excluded' && styles.moduleFilterBtnActive,
              ]}
              onPress={() => setModuleFilter('excluded')}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.moduleFilterBtnText,
                  moduleFilter === 'excluded' && styles.moduleFilterBtnTextActive,
                ]}
              >
                Excluded ({excludedCount})
              </Text>
            </TouchableOpacity>
          </View>

          {/* Module List */}
          <View style={styles.moduleListContainer}>
            {filteredModules.map((item, idx) => {
              const isIncluded = includedCodes.includes(item.code);
              return (
                <View
                  key={item.code}
                  style={[
                    styles.moduleItemRow,
                    idx < filteredModules.length - 1 && styles.moduleItemBorder,
                  ]}
                >
                  <View
                    style={[
                      styles.moduleIconBox,
                      {
                        backgroundColor: isIncluded ? '#ECFDF5' : '#F1F5F9',
                      },
                    ]}
                  >
                    <Icon
                      name={item.icon}
                      size={18}
                      color={isIncluded ? '#0D9488' : '#94A3B8'}
                    />
                  </View>

                  <View style={styles.moduleInfoCol}>
                    <View style={styles.moduleTitleLine}>
                      <Text
                        style={[
                          styles.moduleTitleText,
                          !isIncluded && styles.moduleTitleTextDisabled,
                        ]}
                      >
                        {item.label}
                      </Text>
                      <View
                        style={[
                          styles.moduleStatusTag,
                          {
                            backgroundColor: isIncluded ? '#ECFDF5' : '#F8FAFC',
                            borderColor: isIncluded ? '#A7F3D0' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.moduleStatusTagText,
                            { color: isIncluded ? '#059669' : '#94A3B8' },
                          ]}
                        >
                          {isIncluded ? '✓ Included' : '✕ Excluded'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.moduleDescText} numberOfLines={2}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Plan Specifications & Governance */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#F8FAFC' }]}>
              <Icon name="shield" size={16} color="#0F172A" />
            </View>
            <Text style={styles.sectionTitle}>PLAN SPECIFICATIONS & TERMS</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>System Plan Code</Text>
            <Text style={styles.infoValueCode}>{plan.code}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Subscription Status</Text>
            <Text
              style={[
                styles.infoValue,
                {
                  color: plan.isActive === false ? '#64748B' : '#059669',
                  fontWeight: '700',
                },
              ]}
            >
              {plan.isActive === false ? 'Inactive (Archived)' : 'Active (Available for Sign-up)'}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Seat Quota Limit</Text>
            <Text style={styles.infoValue}>{plan.maxUsers} Agent / Staff Seats</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Recommended For</Text>
            <Text style={styles.infoValue}>
              {plan.maxUsers <= 5
                ? 'Solo Brokers & Boutique Agencies'
                : plan.maxUsers <= 15
                ? 'Growing Real Estate Teams'
                : 'Enterprise Brokerages & Multi-Branch Offices'}
            </Text>
          </View>

          {/* Grandfathering Notice Box */}
          <View style={styles.guaranteeBox}>
            <Text style={styles.guaranteeBoxTitle}>🛡️ Price Grandfathering Guarantee</Text>
            <Text style={styles.guaranteeBoxText}>
              All subscribed brokerages maintain their locked contract pricing. Any modifications
              applied to this plan will only apply to future agency onboardings and renewals.
            </Text>
          </View>
        </View>

        {/* Bottom Actions Card */}
        <View style={styles.actionsCard}>
          <Button
            title="Edit Plan Configuration"
            onPress={onEdit}
            style={{ marginBottom: spacing.sm }}
          />

          <TouchableOpacity
            style={styles.deleteButton}
            onPress={onDelete}
            activeOpacity={0.7}
          >
            <Text style={styles.deleteButtonText}>Delete Plan Tier</Text>
          </TouchableOpacity>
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
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginLeft: 4,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  editHeaderBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  editHeaderBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#007A78',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  largeAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  largeAvatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  heroTitleCol: {
    flex: 1,
  },
  planName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  codeAndStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  codeBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusDotInactive: {
    backgroundColor: '#94A3B8',
  },
  statusTextInactive: {
    color: '#64748B',
  },
  planDescription: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 19,
    marginBottom: 16,
    paddingTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeaderRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sectionEmoji: {
    fontSize: 13,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.8,
  },
  countBadgePill: {
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
  },
  moduleProgressTrack: {
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  },
  moduleProgressBar: {
    height: '100%',
    backgroundColor: '#0D9488',
    borderRadius: 3,
  },
  pricingTierBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  pricingTierBoxAnnual: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  pricingTierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  annualTitleWithTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pricingTierTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  pricingTierSub: {
    fontSize: 12,
    color: '#64748B',
  },
  billingBadgeMonthly: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  billingBadgeMonthlyText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  billingBadgeAnnual: {
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  billingBadgeAnnualText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6D28D9',
  },
  savingsTag: {
    backgroundColor: '#10B981',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  savingsTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  priceDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 2,
  },
  priceAmount: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
  },
  priceInterval: {
    fontSize: 13,
    color: '#64748B',
    marginLeft: 4,
    fontWeight: '500',
  },
  perUserMeta: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 4,
  },
  annualSavingsNote: {
    marginTop: 8,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  annualSavingsNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
  },
  moduleFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  moduleFilterBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  moduleFilterBtnActive: {
    backgroundColor: '#0D9488',
  },
  moduleFilterBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  moduleFilterBtnTextActive: {
    color: '#FFFFFF',
  },
  moduleListContainer: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  moduleItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  moduleItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  moduleIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  moduleInfoCol: {
    flex: 1,
  },
  moduleTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  moduleTitleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  moduleTitleTextDisabled: {
    color: '#94A3B8',
  },
  moduleStatusTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  moduleStatusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  moduleDescText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'right',
  },
  infoValueCode: {
    fontSize: 12,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: '#0D9488',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  guaranteeBox: {
    marginTop: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  guaranteeBoxTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  guaranteeBoxText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  actionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  deleteButton: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';
import { IUserSafe } from '../../auth/interfaces/auth.interface';

interface DashboardScreenProps {
  user?: IUserSafe | null;
  onNavigateTab?: (tabCode: string) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  user,
  onNavigateTab,
}) => {
  const userInitials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : user?.firstName
        ? `${user.firstName[0]}`.toUpperCase()
        : '';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Dark Navy Curved Banner */}
        <View style={styles.heroHeader}>
          {/* Top Greeting & User Avatar */}
          <View style={styles.topBar}>
            <View>
              <Text style={styles.greetingText}>
                Good morning, {user?.firstName || ''}
              </Text>
              <Text style={styles.subGreetingText}>
                Here's your business at a glance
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

          {/* Pipeline Value Hero Card */}
          <View style={styles.pipelineCard}>
            <View style={styles.pipelineHeader}>
              <View style={styles.pipelineLabelRow}>
                <Icon name="sparkle" size={14} color={colors.primaryLight} />
                <Text style={styles.pipelineLabel}>PIPELINE VALUE</Text>
              </View>

              {/* Mini Ascending Bar Chart Graphic */}
              <View style={styles.miniChartGraphic}>
                <View style={[styles.chartBar, { height: 9 }]} />
                <View style={[styles.chartBar, { height: 15 }]} />
                <View style={[styles.chartBar, { height: 12 }]} />
                <View style={[styles.chartBar, { height: 19 }]} />
                <View style={[styles.chartBar, { height: 24 }]} />
              </View>
            </View>

            <Text style={styles.pipelineValue}>₹12.4 Cr</Text>

            <View style={styles.trendRow}>
              <Text style={styles.trendText}>+18% this month</Text>
            </View>
          </View>
        </View>

        {/* 4 Metric Summary Cards */}
        <View style={styles.metricsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.metricsScroll}
          >
            {/* Card 1: Properties */}
            <TouchableOpacity
              style={styles.metricCard}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('PROPERTIES')}
            >
              <View style={styles.metricTopRow}>
                <Icon name="properties" size={18} color={colors.primary} />
                <Text style={styles.metricBadge}>+3</Text>
              </View>
              <Text style={styles.metricValue}>42</Text>
              <Text style={styles.metricLabel}>Properties</Text>
            </TouchableOpacity>

            {/* Card 2: Active leads */}
            <TouchableOpacity
              style={styles.metricCard}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('LEADS')}
            >
              <View style={styles.metricTopRow}>
                <Icon name="leads" size={18} color={colors.primary} />
                <Text style={styles.metricBadge}>+5</Text>
              </View>
              <Text style={styles.metricValue}>28</Text>
              <Text style={styles.metricLabel}>Active leads</Text>
            </TouchableOpacity>

            {/* Card 3: Visits */}
            <TouchableOpacity
              style={styles.metricCard}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('VISITS')}
            >
              <View style={styles.metricTopRow}>
                <Icon name="visits" size={18} color={colors.primary} />
                <Text style={styles.metricBadgeNeutral}>Today</Text>
              </View>
              <Text style={styles.metricValue}>5</Text>
              <Text style={styles.metricLabel}>Visits</Text>
            </TouchableOpacity>

            {/* Card 4: Follow-ups */}
            <TouchableOpacity
              style={styles.metricCard}
              activeOpacity={0.8}
              onPress={() => onNavigateTab?.('FOLLOW_UPS')}
            >
              <View style={styles.metricTopRow}>
                <Icon name="follow-ups" size={18} color={colors.warning} />
                <Text style={styles.metricBadgeAlert}>3 overdue</Text>
              </View>
              <Text style={styles.metricValue}>8</Text>
              <Text style={styles.metricLabel}>Follow-ups</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionHeading}>Quick actions</Text>
          <View style={styles.quickActionsRow}>
            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.7}
              onPress={() => onNavigateTab?.('PROPERTIES')}
            >
              <View style={styles.actionIconBox}>
                <Icon name="properties" size={20} color={colors.primary} />
              </View>
              <Text style={styles.actionBtnText}>Add property</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.7}
              onPress={() => onNavigateTab?.('LEADS')}
            >
              <View style={styles.actionIconBox}>
                <Icon name="leads" size={20} color={colors.primary} />
              </View>
              <Text style={styles.actionBtnText}>Add lead</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickActionBtn}
              activeOpacity={0.7}
              onPress={() => onNavigateTab?.('VISITS')}
            >
              <View style={styles.actionIconBox}>
                <Icon name="visits" size={20} color={colors.primary} />
              </View>
              <Text style={styles.actionBtnText}>Schedule visit</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Today's Schedule */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Today's schedule</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onNavigateTab?.('VISITS')}
            >
              <Text style={styles.viewAllText}>View all &gt;</Text>
            </TouchableOpacity>
          </View>

          {/* Featured Site Visit Card */}
          <TouchableOpacity style={styles.scheduleCard} activeOpacity={0.8}>
            <View style={styles.timeBadgeCol}>
              <Text style={styles.timeBold}>11:30</Text>
              <Text style={styles.timeAmPm}>AM</Text>
              <View style={styles.siteVisitTag}>
                <Text style={styles.siteVisitTagText}>SITE VISIT</Text>
              </View>
            </View>

            <View style={styles.verticalDivider} />

            <View style={styles.scheduleDetailsCol}>
              <Text style={styles.scheduleTitle}>Sea View Residence</Text>
              <View style={styles.scheduleMetaRow}>
                <Icon name="user" size={13} color={colors.textSecondary} />
                <Text style={styles.scheduleMetaText}>Rohan Mehta</Text>
              </View>
              <View style={styles.scheduleMetaRow}>
                <Icon name="pin" size={13} color={colors.textMuted} />
                <Text style={styles.scheduleLocationText}>Bandra West, Mumbai</Text>
              </View>
            </View>

            <View style={styles.scheduleArrowBox}>
              <Icon name="chevron-right" size={14} color={colors.primary} />
            </View>
          </TouchableOpacity>

          {/* Secondary Schedule Item */}
          <TouchableOpacity style={styles.scheduleSecondaryCard} activeOpacity={0.8}>
            <View style={styles.scheduleDotRow}>
              <View style={styles.scheduleAmberDot} />
              <Text style={styles.secondaryTime}>3:00 PM</Text>
            </View>
            <View style={styles.secondaryInfoCol}>
              <Text style={styles.secondaryTitle}>Follow up with Ananya Shah</Text>
              <Text style={styles.secondarySub}>Villa requirement • Whitefield</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Recent Leads */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Recent leads</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onNavigateTab?.('LEADS')}
            >
              <Text style={styles.viewAllText}>View all &gt;</Text>
            </TouchableOpacity>
          </View>

          {/* Lead Card 1 */}
          <View style={styles.leadCard}>
            <View style={styles.leadAvatar}>
              <Text style={styles.leadAvatarText}>AS</Text>
            </View>
            <View style={styles.leadDetails}>
              <View style={styles.leadTitleRow}>
                <Text style={styles.leadName}>Ananya Shah</Text>
                <View style={styles.hotBadge}>
                  <Text style={styles.hotBadgeText}>Hot Lead</Text>
                </View>
              </View>
              <Text style={styles.leadSub}>Looking for 3 BHK Penthouse • Bandra</Text>
              <Text style={styles.leadBudget}>Budget: ₹4.5 Cr</Text>
            </View>
          </View>

          {/* Lead Card 2 */}
          <View style={styles.leadCard}>
            <View style={[styles.leadAvatar, { backgroundColor: '#E0E7FF' }]}>
              <Text style={[styles.leadAvatarText, { color: '#4338CA' }]}>VM</Text>
            </View>
            <View style={styles.leadDetails}>
              <View style={styles.leadTitleRow}>
                <Text style={styles.leadName}>Vikram Malhotra</Text>
                <View style={styles.warmBadge}>
                  <Text style={styles.warmBadgeText}>Warm</Text>
                </View>
              </View>
              <Text style={styles.leadSub}>Luxury Sea View Villa • Worli</Text>
              <Text style={styles.leadBudget}>Budget: ₹8.2 Cr</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  heroHeader: {
    backgroundColor: colors.navy,
    paddingTop: 16,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  greetingText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  subGreetingText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  avatarText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
  pipelineCard: {
    backgroundColor: colors.navyCard,
    borderRadius: 18,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  pipelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pipelineLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pipelineLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: 'rgba(255, 255, 255, 0.75)',
    marginLeft: 6,
  },
  miniChartGraphic: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 24,
  },
  chartBar: {
    width: 4,
    backgroundColor: colors.primaryLight,
    borderRadius: 2,
    marginLeft: 3,
  },
  pipelineValue: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.white,
    marginVertical: 6,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trendText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mint,
  },
  metricsWrapper: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  metricsScroll: {
    paddingHorizontal: spacing.md,
    gap: 10,
  },
  metricCard: {
    width: 105,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.gray200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  metricTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  metricBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  metricBadgeNeutral: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  metricBadgeAlert: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.error,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  metricLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  section: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    gap: 10,
  },
  quickActionBtn: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  actionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
  },
  scheduleCard: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
    marginTop: spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  timeBadgeCol: {
    alignItems: 'center',
    minWidth: 62,
  },
  timeBold: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  timeAmPm: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  siteVisitTag: {
    backgroundColor: colors.tealBadge,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  siteVisitTagText: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  verticalDivider: {
    width: 1,
    height: '80%',
    backgroundColor: colors.gray200,
    marginHorizontal: 12,
  },
  scheduleDetailsCol: {
    flex: 1,
  },
  scheduleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 3,
  },
  scheduleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  scheduleMetaText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginLeft: 4,
    fontWeight: '500',
  },
  scheduleLocationText: {
    fontSize: 11,
    color: colors.textMuted,
    marginLeft: 4,
  },
  scheduleArrowBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  scheduleSecondaryCard: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
    marginTop: 10,
  },
  scheduleDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 84,
  },
  scheduleAmberDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.amber,
    marginRight: 6,
  },
  secondaryTime: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  secondaryInfoCol: {
    flex: 1,
    marginLeft: 6,
  },
  secondaryTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  secondarySub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 1,
  },
  leadCard: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray200,
    marginTop: spacing.xs,
    marginBottom: 8,
  },
  leadAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.tealBadge,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  leadAvatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  leadDetails: {
    flex: 1,
  },
  leadTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leadName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  hotBadge: {
    backgroundColor: '#FEE2E2',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  hotBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.error,
  },
  warmBadge: {
    backgroundColor: colors.amberLight,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  warmBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.warning,
  },
  leadSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  leadBudget: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    marginTop: 3,
  },
});

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import { reportService, IPlatformReportSummary } from '../../../services/reports/report.service';

interface AdminReportsScreenProps {
  onBack?: () => void;
}

export const AdminReportsScreen: React.FC<AdminReportsScreenProps> = ({ onBack }) => {
  const [summary, setSummary] = useState<IPlatformReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await reportService.getPlatformSummary();
      setSummary(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load platform analytics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const totalOrgs = summary?.totalOrganizations ?? 0;
  const activeOrgs = summary?.activeOrganizations ?? 0;
  const inactiveOrgs = Math.max(0, totalOrgs - activeOrgs);
  const activePercent = totalOrgs > 0 ? Math.round((activeOrgs / totalOrgs) * 100) : 0;
  const inactivePercent = totalOrgs > 0 ? Math.max(0, 100 - activePercent) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Platform Analytics</Text>
          <Text style={styles.headerSub}>Tenant growth, users and subscription metrics</Text>
        </View>
      </View>

      {loading ? (
        <LoadingState variant="cards" message="Loading platform analytics..." accentColor="#7C3AED" count={2} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadSummary(true)} />
          }>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={() => loadSummary()} style={styles.retryBtn}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>ORGANIZATIONS</Text>
              <Text style={styles.kpiValue}>{totalOrgs}</Text>
              <Text style={styles.kpiTrend}>{activeOrgs} active tenants</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>PLATFORM USERS</Text>
              <Text style={styles.kpiValue}>{summary?.totalUsers ?? 0}</Text>
              <Text style={styles.kpiTrend}>{summary?.totalPlans ?? 0} active plans</Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Tenant Activity Breakdown</Text>
            <View style={styles.barItem}>
              <View style={styles.barInfo}>
                <Text style={styles.barLabel}>Active Organizations</Text>
                <Text style={styles.barValue}>
                  {activeOrgs} Tenants ({activePercent}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${activePercent}%`, backgroundColor: '#10B981' }]} />
              </View>
            </View>

            <View style={styles.barItem}>
              <View style={styles.barInfo}>
                <Text style={styles.barLabel}>Inactive Organizations</Text>
                <Text style={styles.barValue}>
                  {inactiveOrgs} Tenants ({inactivePercent}%)
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${inactivePercent}%`, backgroundColor: '#F59E0B' }]} />
              </View>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Platform Totals</Text>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Total Client Organizations</Text>
              <Text style={styles.metricValue}>{totalOrgs}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Active Client Organizations</Text>
              <Text style={[styles.metricValue, { color: '#10B981' }]}>{activeOrgs}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Total Registered Users</Text>
              <Text style={styles.metricValue}>{summary?.totalUsers ?? 0}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Subscription Plans Configured</Text>
              <Text style={styles.metricValue}>{summary?.totalPlans ?? 0}</Text>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { marginRight: 10, padding: 4 },
  titleWrap: { flex: 1 },
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { ...typography.caption, color: '#64748B', marginTop: 1 },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  stateText: { fontSize: 13, color: '#64748B' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errorText: { fontSize: 12, color: '#DC2626', flex: 1, marginRight: 8 },
  retryBtn: { backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  content: { padding: spacing.md, gap: 14 },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpiCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  kpiValue: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginTop: 4 },
  kpiTrend: { fontSize: 11, color: '#10B981', fontWeight: '600', marginTop: 2 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 14 },
  barItem: { marginBottom: 12 },
  barInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  barLabel: { fontSize: 12, color: '#475569', fontWeight: '600' },
  barValue: { fontSize: 12, color: '#0F172A', fontWeight: '700' },
  barTrack: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  metricLabel: { fontSize: 13, color: '#64748B' },
  metricValue: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
});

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
import { colors, spacing, typography } from '../../../theme';
import { reportService, IAgencyReportSummary } from '../../../services/reports/report.service';

interface OrganizationReportsScreenProps {
  onBack?: () => void;
}

function formatCurrencyCompact(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)} K`;
  return `₹${value.toLocaleString('en-IN')}`;
}

export const OrganizationReportsScreen: React.FC<OrganizationReportsScreenProps> = ({ onBack }) => {
  const [summary, setSummary] = useState<IAgencyReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await reportService.getAgencySummary();
      setSummary(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load agency reports');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const leadsTotal = summary?.leads.total ?? 0;
  const visitsTotal = summary?.visits.total ?? 0;
  const dealsTotal = summary?.deals.total ?? 0;
  const dealsValue = summary?.deals.totalValue ?? 0;
  const conversionRate = leadsTotal > 0 ? ((dealsTotal / leadsTotal) * 100).toFixed(1) : '0.0';
  const visitRatio = leadsTotal > 0 ? Math.min(100, Math.round((visitsTotal / leadsTotal) * 100)) : 0;
  const dealRatio = leadsTotal > 0 ? Math.min(100, Math.round((dealsTotal / leadsTotal) * 100)) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Reports & Analytics</Text>
          <Text style={styles.headerSub}>Agency performance and sales insights</Text>
        </View>
      </View>

      {loading ? (
        <LoadingState variant="cards" message="Loading agency analytics..." accentColor="#0D9488" count={2} />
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
              <Text style={styles.kpiLabel}>DEALS PIPELINE VALUE</Text>
              <Text style={styles.kpiVal}>{formatCurrencyCompact(dealsValue)}</Text>
              <Text style={styles.kpiTrend}>{dealsTotal} total deals</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>CONVERSION RATE</Text>
              <Text style={styles.kpiVal}>{conversionRate}%</Text>
              <Text style={styles.kpiTrend}>Leads to deals</Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Lead Funnel Overview</Text>
            <View style={styles.funnelItem}>
              <View style={styles.funnelInfo}>
                <Text style={styles.funnelLabel}>Total Leads</Text>
                <Text style={styles.funnelVal}>{leadsTotal} Leads</Text>
              </View>
              <View style={styles.funnelTrack}>
                <View
                  style={[
                    styles.funnelFill,
                    { width: leadsTotal > 0 ? '100%' : '0%', backgroundColor: colors.primary },
                  ]}
                />
              </View>
            </View>

            <View style={styles.funnelItem}>
              <View style={styles.funnelInfo}>
                <Text style={styles.funnelLabel}>Site Visits</Text>
                <Text style={styles.funnelVal}>
                  {visitsTotal} Visits ({visitRatio}%)
                </Text>
              </View>
              <View style={styles.funnelTrack}>
                <View
                  style={[
                    styles.funnelFill,
                    { width: `${visitRatio}%`, backgroundColor: '#0284C7' },
                  ]}
                />
              </View>
            </View>

            <View style={styles.funnelItem}>
              <View style={styles.funnelInfo}>
                <Text style={styles.funnelLabel}>Deals Created</Text>
                <Text style={styles.funnelVal}>
                  {dealsTotal} Deals ({dealRatio}%)
                </Text>
              </View>
              <View style={styles.funnelTrack}>
                <View
                  style={[
                    styles.funnelFill,
                    { width: `${dealRatio}%`, backgroundColor: '#16A34A' },
                  ]}
                />
              </View>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Workspace Inventory</Text>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Properties (Available / Total)</Text>
              <Text style={styles.metricValue}>
                {summary?.properties.available ?? 0} / {summary?.properties.total ?? 0}
              </Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Follow-ups</Text>
              <Text style={styles.metricValue}>{summary?.followUps.total ?? 0}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Contacts Directory</Text>
              <Text style={styles.metricValue}>{summary?.contacts.total ?? 0}</Text>
            </View>
            <View style={styles.metricRow}>
              <Text style={styles.metricLabel}>Team Members</Text>
              <Text style={styles.metricValue}>{summary?.teamUsers.total ?? 0}</Text>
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
  kpiLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.5 },
  kpiVal: { fontSize: 22, fontWeight: '900', color: '#0F172A', marginTop: 4 },
  kpiTrend: { fontSize: 11, color: '#16A34A', fontWeight: '700', marginTop: 2 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 14 },
  funnelItem: { marginBottom: 12 },
  funnelInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  funnelLabel: { fontSize: 12, color: '#475569', fontWeight: '600' },
  funnelVal: { fontSize: 12, color: '#0F172A', fontWeight: '700' },
  funnelTrack: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' },
  funnelFill: { height: '100%', borderRadius: 4 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  metricLabel: { fontSize: 13, color: '#64748B' },
  metricValue: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
});

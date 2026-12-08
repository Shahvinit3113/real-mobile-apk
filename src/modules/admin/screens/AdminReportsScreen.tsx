import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';

interface AdminReportsScreenProps {
  onBack?: () => void;
}

export const AdminReportsScreen: React.FC<AdminReportsScreenProps> = ({ onBack }) => {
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
          <Text style={styles.headerSub}>Tenant growth, revenue and system metrics</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* KPI Cards */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TOTAL ARR</Text>
            <Text style={styles.kpiValue}>₹1.77 Cr</Text>
            <Text style={styles.kpiTrend}>+28% vs last year</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TENANT RETENTION</Text>
            <Text style={styles.kpiValue}>98.4%</Text>
            <Text style={styles.kpiTrend}>Top tier benchmark</Text>
          </View>
        </View>

        {/* Breakdown Sections */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Tenant Tier Breakdown</Text>
          <View style={styles.barItem}>
            <View style={styles.barInfo}>
              <Text style={styles.barLabel}>Enterprise Agency Plan</Text>
              <Text style={styles.barValue}>8 Tenants (57%)</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: '57%', backgroundColor: '#2563EB' }]} />
            </View>
          </View>

          <View style={styles.barItem}>
            <View style={styles.barInfo}>
              <Text style={styles.barLabel}>Pro Brokerage Plan</Text>
              <Text style={styles.barValue}>4 Tenants (29%)</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: '29%', backgroundColor: '#0284C7' }]} />
            </View>
          </View>

          <View style={styles.barItem}>
            <View style={styles.barInfo}>
              <Text style={styles.barLabel}>Starter / Trial</Text>
              <Text style={styles.barValue}>2 Tenants (14%)</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: '14%', backgroundColor: '#F59E0B' }]} />
            </View>
          </View>
        </View>

        {/* API Usage & Storage */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Infrastructure Utilization</Text>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Total API Requests (30d)</Text>
            <Text style={styles.metricValue}>2.4M calls</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Average Latency</Text>
            <Text style={[styles.metricValue, { color: '#10B981' }]}>42ms</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Total S3 Storage</Text>
            <Text style={styles.metricValue}>348 GB</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Active Database Connections</Text>
            <Text style={styles.metricValue}>18 / 100</Text>
          </View>
        </View>
      </ScrollView>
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

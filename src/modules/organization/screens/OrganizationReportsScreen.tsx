import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';

interface OrganizationReportsScreenProps {
  onBack?: () => void;
}

export const OrganizationReportsScreen: React.FC<OrganizationReportsScreenProps> = ({ onBack }) => {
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

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>MONTHLY REVENUE</Text>
            <Text style={styles.kpiVal}>₹31.2L</Text>
            <Text style={styles.kpiTrend}>+18.4% vs last mo</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>CONVERSION RATE</Text>
            <Text style={styles.kpiVal}>14.2%</Text>
            <Text style={styles.kpiTrend}>Site visit to closure</Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Lead Funnel Overview</Text>
          <View style={styles.funnelItem}>
            <View style={styles.funnelInfo}>
              <Text style={styles.funnelLabel}>Inquiries Generated</Text>
              <Text style={styles.funnelVal}>128 Leads</Text>
            </View>
            <View style={styles.funnelTrack}>
              <View style={[styles.funnelFill, { width: '100%', backgroundColor: colors.primary }]} />
            </View>
          </View>

          <View style={styles.funnelItem}>
            <View style={styles.funnelInfo}>
              <Text style={styles.funnelLabel}>Site Visits Conducted</Text>
              <Text style={styles.funnelVal}>42 Showings (32.8%)</Text>
            </View>
            <View style={styles.funnelTrack}>
              <View style={[styles.funnelFill, { width: '32.8%', backgroundColor: '#0284C7' }]} />
            </View>
          </View>

          <View style={styles.funnelItem}>
            <View style={styles.funnelInfo}>
              <Text style={styles.funnelLabel}>Tokens / Negotiating</Text>
              <Text style={styles.funnelVal}>11 Deals (8.6%)</Text>
            </View>
            <View style={styles.funnelTrack}>
              <View style={[styles.funnelFill, { width: '12%', backgroundColor: '#D97706' }]} />
            </View>
          </View>

          <View style={styles.funnelItem}>
            <View style={styles.funnelInfo}>
              <Text style={styles.funnelLabel}>Closed & Registered</Text>
              <Text style={styles.funnelVal}>6 Deals (4.7%)</Text>
            </View>
            <View style={styles.funnelTrack}>
              <View style={[styles.funnelFill, { width: '6%', backgroundColor: '#16A34A' }]} />
            </View>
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
});

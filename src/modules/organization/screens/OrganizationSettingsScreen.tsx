import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { spacing, typography } from '../../../theme';

interface OrganizationSettingsScreenProps {
  onBack?: () => void;
}

export const OrganizationSettingsScreen: React.FC<OrganizationSettingsScreenProps> = ({ onBack }) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Agency Settings</Text>
          <Text style={styles.headerSub}>Agency profile, RERA registration and defaults</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>AGENCY PROFILE</Text>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Agency Name</Text>
            <Text style={styles.rowVal}>Skyline Realty & Properties</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Tenant Code</Text>
            <Text style={styles.rowVal}>SKYLINE</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>MahaRERA Registration</Text>
            <Text style={styles.rowVal}>A51900028491</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Primary Office</Text>
            <Text style={styles.rowVal}>BKC, Bandra East, Mumbai</Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>COMMISSION & WORKFLOW</Text>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingTitle}>Default Residential Brokerage</Text>
              <Text style={styles.settingSub}>Auto-applied to new listings (2.0%)</Text>
            </View>
            <Text style={styles.badgeText}>2.0%</Text>
          </View>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingTitle}>Auto-Assign Leads via Round-Robin</Text>
              <Text style={styles.settingSub}>Distribute new web inquiries evenly to active agents</Text>
            </View>
            <Switch value={true} trackColor={{ false: '#CBD5E1', true: '#0284C7' }} />
          </View>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingTitle}>WhatsApp Lead Notifications</Text>
              <Text style={styles.settingSub}>Notify assigned agent immediately upon new inquiry</Text>
            </View>
            <Switch value={true} trackColor={{ false: '#CBD5E1', true: '#0284C7' }} />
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
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  sectionHeader: { fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.8, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  rowLabel: { fontSize: 13, color: '#64748B' },
  rowVal: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  settingTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  settingSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  badgeText: { fontSize: 13, fontWeight: '800', color: '#0284C7' },
});

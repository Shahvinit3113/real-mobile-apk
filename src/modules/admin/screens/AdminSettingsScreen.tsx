import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { spacing, typography } from '../../../theme';

interface AdminSettingsScreenProps {
  onBack?: () => void;
}

export const AdminSettingsScreen: React.FC<AdminSettingsScreenProps> = ({ onBack }) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Platform Settings</Text>
          <Text style={styles.headerSub}>Multi-tenant architecture parameters</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>MULTI-TENANT POLICIES</Text>
          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>Self-Service Tenant Signup</Text>
              <Text style={styles.settingDesc}>Allow agencies to register trial workspaces</Text>
            </View>
            <Switch value={false} trackColor={{ false: '#CBD5E1', true: '#0284C7' }} />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>Enforce 2FA for Organization Admins</Text>
              <Text style={styles.settingDesc}>Mandatory OTP for all tenant admins</Text>
            </View>
            <Switch value={true} trackColor={{ false: '#CBD5E1', true: '#0284C7' }} />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>Automatic Daily Database Snapshots</Text>
              <Text style={styles.settingDesc}>Multi-tenant schema dump to encrypted S3</Text>
            </View>
            <Switch value={true} trackColor={{ false: '#CBD5E1', true: '#0284C7' }} />
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>SYSTEM INFORMATION</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Platform Core Version</Text>
            <Text style={styles.infoVal}>v2.4.0 (Enterprise)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Database Engine</Text>
            <Text style={styles.infoVal}>PostgreSQL 16 (Multi-Tenant)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Cache Store</Text>
            <Text style={styles.infoVal}>Redis Cluster (Connected)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Root Tenant</Text>
            <Text style={styles.infoVal}>DEFAULT (is_admin_tenant: 1)</Text>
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
  sectionHeader: { fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.8, marginBottom: 12 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  settingTextWrap: { flex: 1, paddingRight: 10 },
  settingTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  settingDesc: { fontSize: 11, color: '#64748B', marginTop: 2 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  infoLabel: { fontSize: 13, color: '#64748B' },
  infoVal: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
});

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import { settingsService } from '../../../services/settings/settings.service';
import { useAuthContext } from '../../../context/AuthContext';

interface OrganizationSettingsScreenProps {
  onBack?: () => void;
}

interface OrgSettingsState {
  reraNumber: string;
  primaryOffice: string;
  defaultBrokeragePercent: string;
  autoAssignLeads: boolean;
  whatsappNotifications: boolean;
}

const DEFAULT_ORG_SETTINGS: OrgSettingsState = {
  reraNumber: 'Not Configured',
  primaryOffice: 'Not Configured',
  defaultBrokeragePercent: '2.0%',
  autoAssignLeads: true,
  whatsappNotifications: true,
};

export const OrganizationSettingsScreen: React.FC<OrganizationSettingsScreenProps> = ({ onBack }) => {
  const { user } = useAuthContext();
  const [settings, setSettings] = useState<OrgSettingsState>(DEFAULT_ORG_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const data = await settingsService.getSettings();
      setSettings({
        reraNumber: String(data.reraNumber ?? DEFAULT_ORG_SETTINGS.reraNumber),
        primaryOffice: String(data.primaryOffice ?? DEFAULT_ORG_SETTINGS.primaryOffice),
        defaultBrokeragePercent: String(
          data.defaultBrokeragePercent ?? DEFAULT_ORG_SETTINGS.defaultBrokeragePercent
        ),
        autoAssignLeads: Boolean(data.autoAssignLeads ?? DEFAULT_ORG_SETTINGS.autoAssignLeads),
        whatsappNotifications: Boolean(
          data.whatsappNotifications ?? DEFAULT_ORG_SETTINGS.whatsappNotifications
        ),
      });
    } catch {
      // Keep defaults if initial fetch fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const toggleSetting = async (
    key: 'autoAssignLeads' | 'whatsappNotifications',
    value: boolean
  ) => {
    const previous = settings[key];
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSavingKey(key);
    try {
      await settingsService.updateSettings({ [key]: value });
    } catch (err: any) {
      setSettings((prev) => ({ ...prev, [key]: previous }));
      Swal.alert('Save Failed', err?.message || 'Could not update setting');
    } finally {
      setSavingKey(null);
    }
  };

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
        {savingKey ? <ActivityIndicator size="small" color="#0D9488" /> : null}
      </View>

      {loading ? (
        <LoadingState variant="cards" message="Loading agency settings..." accentColor="#0D9488" count={2} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeader}>AGENCY PROFILE</Text>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Agency Name</Text>
              <Text style={styles.rowVal}>{user?.tenantName || 'Agency Workspace'}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Tenant UID</Text>
              <Text style={styles.rowVal}>{user?.tenantUid || '—'}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>RERA Registration</Text>
              <Text style={styles.rowVal}>{settings.reraNumber}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Primary Office</Text>
              <Text style={styles.rowVal}>{settings.primaryOffice}</Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionHeader}>COMMISSION & WORKFLOW</Text>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Default Residential Brokerage</Text>
                <Text style={styles.settingSub}>
                  Auto-applied to new listings ({settings.defaultBrokeragePercent})
                </Text>
              </View>
              <Text style={styles.badgeText}>{settings.defaultBrokeragePercent}</Text>
            </View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>Auto-Assign Leads via Round-Robin</Text>
                <Text style={styles.settingSub}>
                  Distribute new web inquiries evenly to active agents
                </Text>
              </View>
              <Switch
                value={settings.autoAssignLeads}
                onValueChange={(val) => toggleSetting('autoAssignLeads', val)}
                trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
              />
            </View>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>WhatsApp Lead Notifications</Text>
                <Text style={styles.settingSub}>
                  Notify assigned agent immediately upon new inquiry
                </Text>
              </View>
              <Switch
                value={settings.whatsappNotifications}
                onValueChange={(val) => toggleSetting('whatsappNotifications', val)}
                trackColor={{ false: '#CBD5E1', true: '#0284C7' }}
              />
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
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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

import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { spacing, typography } from '../../../theme';

interface AdminNotificationsScreenProps {
  onBack?: () => void;
}

export const AdminNotificationsScreen: React.FC<AdminNotificationsScreenProps> = ({ onBack }) => {
  const alerts = [
    {
      id: '1',
      title: 'New Customer Tenant Onboarded',
      desc: 'Skyline Realty & Properties has completed setup with 24 agent seats.',
      time: '15 mins ago',
      type: 'info',
    },
    {
      id: '2',
      title: 'Monthly Subscription Renewed',
      desc: 'Prestige Estates Agency paid ₹24,999 for Enterprise Plan.',
      time: '2 hours ago',
      type: 'success',
    },
    {
      id: '3',
      title: 'Database Backup Completed',
      desc: 'Automated nightly multi-tenant database snapshot stored safely.',
      time: '6 hours ago',
      type: 'system',
    },
    {
      id: '4',
      title: 'High API Traffic Warning',
      desc: 'Horizon Land Developers reached 85% of monthly API quota limit.',
      time: 'Yesterday',
      type: 'warning',
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>System Notifications</Text>
          <Text style={styles.headerSub}>Platform alerts and audit events</Text>
        </View>
      </View>

      <FlatList
        data={alerts}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.iconWrap}>
              <Icon
                name="bell"
                size={18}
                color={item.type === 'warning' ? '#D97706' : item.type === 'success' ? '#16A34A' : '#2563EB'}
              />
            </View>
            <View style={styles.contentWrap}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.time}>{item.time}</Text>
              </View>
              <Text style={styles.desc}>{item.desc}</Text>
            </View>
          </View>
        )}
      />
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
  listContent: { padding: spacing.md, gap: 10 },
  card: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  iconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  contentWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '700', color: '#0F172A', flex: 1 },
  time: { fontSize: 11, color: '#94A3B8' },
  desc: { fontSize: 12, color: '#64748B', marginTop: 4, lineHeight: 17 },
});

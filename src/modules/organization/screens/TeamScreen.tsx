import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing, typography } from '../../../theme';

interface TeamScreenProps {
  onBack?: () => void;
}

export const TeamScreen: React.FC<TeamScreenProps> = ({ onBack }) => {
  const members = [
    { name: 'Rohit Sharma', role: 'Principal Broker / Agency Admin', listings: 18, deals: 4, revenue: '₹14.2L', status: 'Active' },
    { name: 'Pooja Iyer', role: 'Senior Sales Consultant', listings: 12, deals: 3, revenue: '₹8.4L', status: 'Active' },
    { name: 'Karan Mehra', role: 'Commercial Leasing Specialist', listings: 8, deals: 2, revenue: '₹6.1L', status: 'Active' },
    { name: 'Neha Kulkarni', role: 'Junior Agent', listings: 4, deals: 1, revenue: '₹2.2L', status: 'Active' },
    { name: 'Aditya Roy', role: 'Field Executive / Site Visits', listings: 0, deals: 0, revenue: 'Invite Pending', status: 'Pending' },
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
          <Text style={styles.headerTitle}>Team Management</Text>
          <Text style={styles.headerSub}>6 agents & brokers • 1 invite pending</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8}>
          <Text style={styles.addBtnText}>+ Invite Agent</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={members}
        keyExtractor={item => item.name}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={styles.details}>
                <View style={styles.nameRow}>
                  <Text style={styles.name}>{item.name}</Text>
                  <View style={[styles.badge, { backgroundColor: item.status === 'Active' ? '#DCFCE7' : '#FEF3C7' }]}>
                    <Text style={[styles.badgeText, { color: item.status === 'Active' ? '#15803D' : '#B45309' }]}>
                      {item.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.role}>{item.role}</Text>
              </View>
            </View>

            <View style={styles.cardBottom}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>ACTIVE LISTINGS</Text>
                <Text style={styles.metricVal}>{item.listings}</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>DEALS CLOSED</Text>
                <Text style={styles.metricVal}>{item.deals}</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>COMMISSION</Text>
                <Text style={[styles.metricVal, { color: '#16A34A' }]}>{item.revenue}</Text>
              </View>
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
  addBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  listContent: { padding: spacing.md, gap: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  avatarText: { color: '#0284C7', fontWeight: '800', fontSize: 14 },
  details: { flex: 1 },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  role: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  metricItem: { flex: 1 },
  metricLabel: { fontSize: 9, fontWeight: '700', color: '#94A3B8', letterSpacing: 0.5 },
  metricVal: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
});

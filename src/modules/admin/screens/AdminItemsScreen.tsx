import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { spacing, typography } from '../../../theme';

interface AdminItemsScreenProps {
  onBack?: () => void;
}

export const AdminItemsScreen: React.FC<AdminItemsScreenProps> = ({ onBack }) => {
  const items = [
    { name: 'Standard Tenant License', code: 'LIC_STD', type: 'Subscription', active: 8, price: '₹9,999/mo' },
    { name: 'Enterprise Multi-Branch License', code: 'LIC_ENT', type: 'Subscription', active: 4, price: '₹24,999/mo' },
    { name: 'Custom WhatsApp CRM Add-on', code: 'MOD_WAPP', type: 'Module Addon', active: 11, price: '₹2,499/mo' },
    { name: 'Cloud Storage Tier (100GB)', code: 'STOR_100', type: 'Infrastructure', active: 14, price: '₹1,200/mo' },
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
          <Text style={styles.headerTitle}>Items & Subscriptions</Text>
          <Text style={styles.headerSub}>Platform catalog & license packages</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8}>
          <Text style={styles.addBtnText}>+ Add Item</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={item => item.code}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.iconWrap}>
                <Icon name="box" size={18} color="#EA580C" />
              </View>
              <View style={styles.detailsWrap}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemCode}>SKU: {item.code}</Text>
              </View>
              <Text style={styles.itemPrice}>{item.price}</Text>
            </View>
            <View style={styles.cardBottom}>
              <Text style={styles.typeText}>{item.type}</Text>
              <Text style={styles.activeText}>{item.active} tenants subscribed</Text>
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
  addBtn: { backgroundColor: '#EA580C', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  listContent: { padding: spacing.md, gap: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFEDD5', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  detailsWrap: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  itemCode: { fontSize: 11, color: '#64748B', marginTop: 1 },
  itemPrice: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  typeText: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  activeText: { fontSize: 11, color: '#16A34A', fontWeight: '600' },
});

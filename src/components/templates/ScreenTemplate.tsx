import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Swal } from '../common/SwalModal';
import { Icon } from '../common/Icon';
import { colors, spacing } from '../../theme';

interface ScreenTemplateProps {
  onBack?: () => void;
}

interface ItemType {
  uid: string;
  name: string;
  description?: string;
  isActive: number;
  createdAt: string;
}

/**
 * Standard Screen Blueprint for EstateFlow
 * Use this boilerplate when building new screens (e.g. Items, Settings, Leads, Properties, Reports)
 */
export const ScreenTemplate: React.FC<ScreenTemplateProps> = ({ onBack }) => {
  const [items, setItems] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<'active' | 'all' | 'archived'>('active');

  const fetchItems = useCallback(async () => {
    try {
      // Replace with your service API call:
      // const res = await yourService.listItems({ search, status: selectedFilter });
      // setItems(res);
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to load items.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, selectedFilter]);

  useEffect(() => {
    setLoading(true);
    fetchItems();
  }, [fetchItems]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchItems();
  };

  return (
    <View style={styles.container}>
      {/* 1. Header Bar */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Section Title</Text>
          <Text style={styles.headerSub}>Manage your section records and preferences</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={() => {}}>
          <Icon name="plus" size={15} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New Item</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Search & Command Filter Strip */}
      <View style={styles.controlsBar}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color={colors.gray400} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search records..."
            placeholderTextColor={colors.gray400}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Icon name="x" size={14} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterTabs}>
          {(['active', 'all', 'archived'] as const).map(filter => (
            <TouchableOpacity
              key={`filter-${filter}`}
              style={[styles.filterTab, selectedFilter === filter && styles.filterTabActive]}
              activeOpacity={0.7}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  selectedFilter === filter && styles.filterTabTextActive,
                ]}
              >
                {filter.charAt(0).toUpperCase() + filter.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 3. Content State Handler */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#7C3AED" />
          <Text style={styles.loadingText}>Loading records...</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Icon name="box" size={36} color="#94A3B8" />
          </View>
          <Text style={styles.emptyTitle}>No Records Found</Text>
          <Text style={styles.emptySub}>Get started by creating your first record in this section.</Text>
          <TouchableOpacity style={styles.emptyBtn} activeOpacity={0.8} onPress={() => {}}>
            <Icon name="plus" size={16} color="#FFFFFF" />
            <Text style={styles.emptyBtnText}>Create Record</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.uid}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#7C3AED']} />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <View style={styles.cardIconWrap}>
                  <Icon name="box" size={18} color="#7C3AED" />
                </View>
                <View style={styles.cardTitleWrap}>
                  <View style={styles.cardTitleRow}>
                    <Text style={styles.cardName}>{item.name}</Text>
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>ACTIVE</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.description || 'No description provided'}
                  </Text>
                </View>
              </View>

              <View style={styles.cardMetaRow}>
                <View style={styles.metaPill}>
                  <Icon name="sparkle" size={13} color="#475569" />
                  <Text style={styles.metaPillText}>Standard Feature</Text>
                </View>
                <Text style={styles.dateText}>Added {new Date(item.createdAt).toLocaleDateString()}</Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity style={styles.primaryActionBtn} activeOpacity={0.7} onPress={() => {}}>
                  <Icon name="eye" size={14} color="#7C3AED" />
                  <Text style={styles.primaryActionText}>View Details</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.editActionBtn} activeOpacity={0.7} onPress={() => {}}>
                  <Icon name="edit" size={14} color="#2563EB" />
                  <Text style={styles.editActionText}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.deleteActionBtn} activeOpacity={0.7} onPress={() => {}}>
                  <Icon name="trash" size={14} color="#DC2626" />
                  <Text style={styles.deleteActionText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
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
  backBtn: { marginRight: 10, padding: 6, borderRadius: 8, backgroundColor: '#F1F5F9' },
  titleWrap: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 5,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  controlsBar: {
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 38,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', padding: 0 },
  filterTabs: { flexDirection: 'row', gap: 8, paddingBottom: 4 },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterTabActive: { backgroundColor: '#7C3AED', borderColor: '#7C3AED' },
  filterTabText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filterTabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, gap: 12 },
  loadingText: { fontSize: 13, color: colors.gray500 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  emptySub: { fontSize: 13, color: colors.gray500, textAlign: 'center', marginBottom: spacing.lg, maxWidth: 280 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7C3AED',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  emptyBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  listContent: { padding: spacing.md, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  cardTitleWrap: { flex: 1 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  cardName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  activeBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5 },
  activeBadgeText: { fontSize: 9, fontWeight: '800', color: '#15803D' },
  cardDesc: { fontSize: 12, color: '#64748B', marginTop: 4, lineHeight: 16 },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  metaPillText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  dateText: { fontSize: 11, color: colors.gray400 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  primaryActionBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAF5FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
    borderRadius: 10,
    paddingVertical: 8,
    gap: 5,
  },
  primaryActionText: { fontSize: 12, fontWeight: '700', color: '#7C3AED' },
  editActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingVertical: 8,
    gap: 4,
  },
  editActionText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  deleteActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingVertical: 8,
    gap: 4,
  },
  deleteActionText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
});

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  adminUsersService,
  IAdminUserItem,
} from '../../admin/services/adminUsers.service';
import { dealService } from '../../deals/services/deal.service';
import { IDealItem } from '../../deals/interfaces/deal.interface';

interface TeamScreenProps {
  onBack?: () => void;
  onManageUsers?: () => void;
}

type TeamFilter = 'active' | 'all' | 'inactive';

function formatCurrencyCompact(value: number): string {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export const TeamScreen: React.FC<TeamScreenProps> = ({ onBack, onManageUsers }) => {
  const { user } = useAuth();
  const [members, setMembers] = useState<IAdminUserItem[]>([]);
  const [deals, setDeals] = useState<IDealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TeamFilter>('active');
  const [error, setError] = useState<string | null>(null);

  const loadTeamData = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const [usersRes, dealsRes] = await Promise.all([
          adminUsersService.listUsers({
            tenantUid: user?.tenantUid,
            page: 1,
            limit: 100,
            status: 'active',
          }),
          dealService.listDeals({ page: 1, limit: 200 }).catch(() => ({
            data: [],
            pagination: { page: 1, limit: 200, total: 0, totalPages: 1 },
            summary: {
              totalPipeline: 0,
              totalCommission: 0,
              collectedCommission: 0,
              outstandingCommission: 0,
              counts: {
                all: 0,
                token_received: 0,
                agreement_signed: 0,
                loan_in_process: 0,
                registered: 0,
                payout_pending: 0,
              },
            },
          })),
        ]);

        setMembers(usersRes.data || []);
        setDeals(dealsRes.data || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load team members');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.tenantUid]
  );

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const metricsByUser = useMemo(() => {
    const map: Record<string, { totalDeals: number; closedDeals: number; commission: number }> = {};
    for (const deal of deals) {
      const uid = deal.assignedAgentUid;
      if (!uid) continue;
      if (!map[uid]) {
        map[uid] = { totalDeals: 0, closedDeals: 0, commission: 0 };
      }
      map[uid].totalDeals += 1;
      if (deal.stage === 'registered') {
        map[uid].closedDeals += 1;
      }
      map[uid].commission += Number(deal.agentCommission || 0);
    }
    return map;
  }, [deals]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter(m => {
      const isActive = m.isActive === 1 && m.isDeleted !== 1;
      if (filter === 'active' && !isActive) return false;
      if (filter === 'inactive' && isActive) return false;

      if (!q) return true;
      const fullName = `${m.firstName} ${m.lastName || ''}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (m.roleName || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q)
      );
    });
  }, [members, filter, search]);

  const activeCount = useMemo(
    () => members.filter(m => m.isActive === 1 && m.isDeleted !== 1).length,
    [members]
  );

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
          <Text style={styles.headerSub}>
            {members.length} team members • {activeCount} active
          </Text>
        </View>
        {onManageUsers && (
          <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={onManageUsers}>
            <Text style={styles.addBtnText}>+ Manage Team</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search agents by name, role or email..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Icon name="x" size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {(['active', 'all', 'inactive'] as TeamFilter[]).map(key => {
            const active = filter === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(key)}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {error && (
        <TouchableOpacity style={styles.errorBanner} onPress={() => loadTeamData(true)}>
          <Text style={styles.errorText}>{error} — Tap to retry</Text>
        </TouchableOpacity>
      )}

      {loading && !refreshing ? (
        <LoadingState message="Loading team hierarchy..." accentColor="#0D9488" />
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={item => item.uid}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadTeamData(true)}
              tintColor="#0D9488"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Icon name="users" size={36} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No team members found</Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'Try adjusting your search or filter.'
                  : 'Add team members from Agency Users to see performance metrics.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const fullName = `${item.firstName} ${item.lastName || ''}`.trim();
            const initials = `${item.firstName?.[0] || ''}${item.lastName?.[0] || item.firstName?.[1] || ''}`.toUpperCase();
            const isActive = item.isActive === 1 && item.isDeleted !== 1;
            const stats = metricsByUser[item.uid] || {
              totalDeals: 0,
              closedDeals: 0,
              commission: 0,
            };

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials || 'AG'}</Text>
                  </View>
                  <View style={styles.details}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {fullName}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: isActive ? '#DCFCE7' : '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: isActive ? '#15803D' : '#B45309' },
                          ]}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.role}>{item.roleName || 'Agency Member'}</Text>
                  </View>
                </View>

                <View style={styles.cardBottom}>
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>PIPELINE DEALS</Text>
                    <Text style={styles.metricVal}>{stats.totalDeals}</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>DEALS CLOSED</Text>
                    <Text style={styles.metricVal}>{stats.closedDeals}</Text>
                  </View>
                  <View style={styles.metricItem}>
                    <Text style={styles.metricLabel}>COMMISSION</Text>
                    <Text style={[styles.metricVal, { color: '#16A34A' }]}>
                      {formatCurrencyCompact(stats.commission)}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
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
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  titleWrap: { flex: 1 },
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { ...typography.caption, fontSize: 12, color: '#64748B', marginTop: 1 },
  addBtn: { backgroundColor: '#0D9488', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  commandStrip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  searchBox: {
    height: 38,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 0 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterPill: {
    height: 28,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  filterPillText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filterPillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  errorBanner: {
    marginHorizontal: spacing.md,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  stateText: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  listContent: { padding: spacing.md, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#CCFBF1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 15, fontWeight: '800', color: '#0F766E' },
  details: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  role: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cardBottom: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metricItem: { flex: 1 },
  metricLabel: { fontSize: 9, fontWeight: '700', color: '#94A3B8', letterSpacing: 0.4 },
  metricVal: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', paddingHorizontal: 24 },
});

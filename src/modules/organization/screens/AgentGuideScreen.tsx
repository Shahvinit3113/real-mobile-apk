import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, spacing } from '../../../theme';
import { IMenuPermissionItem, IUserSafe } from '../../auth/interfaces/auth.interface';
import { IOrganizationMenuItem } from '../constants/organizationMenu.constants';
import {
  buildAgentGuideData,
  GuideCategory,
  IAgentGuideStep,
} from '../constants/agentGuide.constants';

interface AgentGuideScreenProps {
  user?: IUserSafe | null;
  permissions?: IMenuPermissionItem[];
  primaryMenus: IOrganizationMenuItem[];
  moreMenus: IOrganizationMenuItem[];
  onBack?: () => void;
  onNavigateTab?: (tabCode: string) => void;
  onReplayTour?: () => void;
}

type GuideFilter = 'all' | GuideCategory;

export const AgentGuideScreen: React.FC<AgentGuideScreenProps> = ({
  user,
  permissions,
  primaryMenus,
  moreMenus,
  onBack,
  onNavigateTab,
  onReplayTour,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GuideFilter>('all');
  const [expandedId, setExpandedId] = useState<string>('home');

  const { steps, settingItems, hasSettingsAccess, accessibleMenuCount } = useMemo(
    () => buildAgentGuideData(permissions, primaryMenus, moreMenus, user),
    [permissions, primaryMenus, moreMenus, user]
  );

  const filterTabs = useMemo(() => {
    const base: { key: GuideFilter; label: string }[] = [
      { key: 'all', label: 'All Steps' },
      { key: 'workflow', label: 'Daily Workflow' },
      { key: 'operations', label: 'Tools' },
    ];
    if (hasSettingsAccess) {
      base.push({ key: 'settings', label: 'Settings' });
    }
    return base;
  }, [hasSettingsAccess]);

  const filteredSteps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return steps.filter(step => {
      if (filter !== 'all' && step.category !== filter) return false;
      if (!q) return true;
      return (
        step.title.toLowerCase().includes(q) ||
        step.summary.toLowerCase().includes(q) ||
        step.steps.some(s => s.toLowerCase().includes(q))
      );
    });
  }, [steps, filter, search]);

  const renderStepCard = ({ item }: { item: IAgentGuideStep }) => {
    const isExpanded = expandedId === item.id || search.trim().length > 0;
    const permList = [
      { label: 'View', enabled: item.permissions.canView },
      { label: 'Create', enabled: item.permissions.canCreate },
      { label: 'Edit', enabled: item.permissions.canEdit },
      { label: 'Delete', enabled: item.permissions.canDelete },
    ];

    return (
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.cardHeaderRow}
          activeOpacity={0.75}
          onPress={() => setExpandedId(prev => (prev === item.id ? '' : item.id))}
        >
          <View style={[styles.cardIconWrap, { backgroundColor: `${item.accentColor}16` }]}>
            <Icon name={item.icon} size={20} color={item.accentColor} />
          </View>

          <View style={styles.cardTitleCol}>
            <Text style={styles.categoryTag}>{item.categoryLabel}</Text>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardSummary} numberOfLines={isExpanded ? undefined : 2}>
              {item.summary}
            </Text>
          </View>

          <View style={styles.chevronBox}>
            <Icon
              name={isExpanded ? 'chevron-down' : 'chevron-right'}
              size={16}
              color="#64748B"
            />
          </View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.expandedBody}>
            {item.code !== 'WELCOME' && (
              <View style={styles.permRow}>
                {permList.map(p => (
                  <View
                    key={p.label}
                    style={[
                      styles.permBadge,
                      p.enabled ? styles.permBadgeOn : styles.permBadgeOff,
                    ]}
                  >
                    <Text
                      style={[
                        styles.permBadgeText,
                        p.enabled ? styles.permBadgeTextOn : styles.permBadgeTextOff,
                      ]}
                    >
                      {p.enabled ? '✓ ' : '— '}
                      {p.label}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.stepsList}>
              {item.steps.map((line, idx) => (
                <View key={`${item.id}-s-${idx}`} style={styles.stepRow}>
                  <View style={[styles.stepBadge, { backgroundColor: item.accentColor }]}>
                    <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                  </View>
                  <Text style={styles.stepLine}>{line}</Text>
                </View>
              ))}
            </View>

            {/* Detailed Settings breakdown if this is the SETTINGS card */}
            {item.code === 'SETTINGS' && settingItems.length > 0 && (
              <View style={styles.settingsDetailBox}>
                <Text style={styles.settingsDetailHeading}>ACCESSIBLE SETTINGS MENUS</Text>
                {settingItems.map(setting => (
                  <View key={setting.title} style={styles.settingItemRow}>
                    <View style={styles.settingItemTop}>
                      <Text style={styles.settingItemTitle}>{setting.title}</Text>
                      <View
                        style={[
                          styles.settingModeBadge,
                          { backgroundColor: setting.editable ? '#DCFCE7' : '#F1F5F9' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.settingModeText,
                            { color: setting.editable ? '#15803D' : '#475569' },
                          ]}
                        >
                          {setting.editable ? 'Editable' : 'View Only'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.settingItemDesc}>{setting.description}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.tipBox}>
              <Text style={styles.tipLabel}>TIP:</Text>
              <Text style={styles.tipText}>{item.tip}</Text>
            </View>

            {item.targetTab && item.code !== 'WELCOME' && onNavigateTab && (
              <TouchableOpacity
                style={styles.openScreenBtn}
                activeOpacity={0.8}
                onPress={() => onNavigateTab(item.targetTab!)}
              >
                <Text style={styles.openScreenBtnText}>Go to Screen</Text>
                <Icon name="arrow-right" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Fixed Header matching TeamScreen */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>How to Use</Text>
          <Text style={styles.headerSub}>
            {user?.roleName || 'Agent'} • {accessibleMenuCount} screens enabled
          </Text>
        </View>
        {onReplayTour && (
          <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={onReplayTour}>
            <Text style={styles.addBtnText}>Replay Tour</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Command Strip */}
      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search workflows, screens or settings..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Icon name="x" size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {filterTabs.map(tab => {
            const active = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredSteps}
        keyExtractor={item => item.id}
        renderItem={renderStepCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.accessSummaryCard}>
            <View style={styles.accessIconWrap}>
              <Icon name="shield" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.accessTitle}>
                {user?.tenantPlanName ? `${user.tenantPlanName} • ` : ''}Personalized for Your Role
              </Text>
              <Text style={styles.accessSub}>
                Showing only the {accessibleMenuCount} screens
                {hasSettingsAccess ? ' and settings' : ''} included in your agency’s package plan
                and enabled for {user?.roleName || 'your role'}.
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Icon name="guide" size={36} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No matching guide steps</Text>
            <Text style={styles.emptySub}>Try clearing your search or switching the filter.</Text>
          </View>
        }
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B', marginTop: 1 },
  addBtn: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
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
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterPill: {
    height: 28,
    paddingHorizontal: 12,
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
  listContent: { padding: spacing.md, gap: 12, paddingBottom: 32 },
  accessSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 12,
  },
  accessIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  accessTitle: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  accessSub: { fontSize: 12, color: '#115E59', marginTop: 2, lineHeight: 17 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  cardIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  cardTitleCol: { flex: 1 },
  categoryTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  cardSummary: {
    fontSize: 12.5,
    color: '#475569',
    marginTop: 4,
    lineHeight: 18,
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  expandedBody: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 12,
  },
  permRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  permBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  permBadgeOn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  permBadgeOff: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  permBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permBadgeTextOn: { color: '#047857' },
  permBadgeTextOff: { color: '#94A3B8' },
  stepsList: { gap: 10 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepLine: {
    flex: 1,
    fontSize: 13,
    color: '#1E293B',
    lineHeight: 19,
  },
  settingsDetailBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  settingsDetailHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.7,
  },
  settingItemRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  settingItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  settingItemTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  settingModeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  settingModeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  settingItemDesc: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
    lineHeight: 17,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  tipLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F766E',
    marginTop: 1,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: '#115E59',
    lineHeight: 17,
  },
  openScreenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    gap: 6,
  },
  openScreenBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', paddingHorizontal: 24 },
});

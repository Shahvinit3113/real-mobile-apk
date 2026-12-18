import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { LoadingState } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import { itemService } from '../../items/services/item.service';
import { IItem } from '../../items/interfaces/item.interface';

interface AdminItemsScreenProps {
  onBack?: () => void;
}

type StatusFilter = 'active' | 'all' | 'deleted';

const STATUS_OPTIONS = ['available', 'subscription', 'addon', 'inactive'];

export const AdminItemsScreen: React.FC<AdminItemsScreenProps> = ({ onBack }) => {
  const [items, setItems] = useState<IItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [error, setError] = useState<string | null>(null);

  // Form Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<IItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [status, setStatus] = useState('available');
  const [description, setDescription] = useState('');

  const loadItems = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const res = await itemService.listItems({
          page: 1,
          limit: 50,
          search: search.trim() || undefined,
          status: statusFilter,
        });
        setItems(res.data || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load items catalog');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, statusFilter]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadItems]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setSku('');
    setPrice('');
    setStatus('available');
    setDescription('');
    setModalVisible(true);
  };

  const openEditModal = (item: IItem) => {
    setEditingItem(item);
    setName(item.name);
    setSku(item.sku || '');
    setPrice(item.price !== undefined && item.price !== null ? String(item.price) : '0');
    setStatus(item.status || 'available');
    setDescription(item.description || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      Swal.alert('Validation', 'Item name must be at least 2 characters.');
      return;
    }

    const parsedPrice = price.trim() === '' ? 0 : Number(price.trim());
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      Swal.alert('Validation', 'Price must be a valid non-negative number.');
      return;
    }

    try {
      setSaving(true);
      if (editingItem) {
        await itemService.updateItem(editingItem.uid, {
          name: trimmedName,
          sku: sku.trim() || undefined,
          description: description.trim() || undefined,
          price: parsedPrice,
          status: status.trim() || 'available',
        });
      } else {
        await itemService.createItem({
          name: trimmedName,
          sku: sku.trim() || undefined,
          description: description.trim() || undefined,
          price: parsedPrice,
          status: status.trim() || 'available',
        });
      }
      setModalVisible(false);
      loadItems(true);
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to save item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: IItem) => {
    Swal.alert('Delete Item', `Are you sure you want to delete "${item.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await itemService.deleteItem(item.uid);
            loadItems(true);
          } catch (err: any) {
            Swal.alert('Error', err?.message || 'Failed to delete item.');
          }
        },
      },
    ]);
  };

  const handleRestore = async (item: IItem) => {
    try {
      await itemService.restoreItem(item.uid);
      loadItems(true);
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to restore item.');
    }
  };

  const renderItem = ({ item }: { item: IItem }) => {
    const isDeleted = item.isDeleted === 1;
    const isActive = item.isActive === 1 && !isDeleted;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.iconWrap}>
            <Icon name="box" size={18} color="#EA580C" />
          </View>
          <View style={styles.detailsWrap}>
            <View style={styles.titleRow}>
              <Text style={styles.itemName} numberOfLines={1}>
                {item.name}
              </Text>
              <View
                style={[
                  styles.badge,
                  isDeleted
                    ? styles.badgeDeleted
                    : isActive
                      ? styles.badgeActive
                      : styles.badgeInactive,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    isDeleted
                      ? styles.badgeTextDeleted
                      : isActive
                        ? styles.badgeTextActive
                        : styles.badgeTextInactive,
                  ]}
                >
                  {isDeleted ? 'DELETED' : isActive ? 'ACTIVE' : 'INACTIVE'}
                </Text>
              </View>
            </View>
            {item.description ? (
              <Text style={styles.itemDesc} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.metaPill}>
            <Text style={styles.metaPillText}>
              {item.sku ? `SKU: ${item.sku}` : `TYPE: ${(item.status || 'available').toUpperCase()}`}
            </Text>
          </View>
          <Text style={styles.itemPrice}>
            ₹{Number(item.price || 0).toLocaleString('en-IN')}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {!isDeleted ? (
            <>
              <TouchableOpacity
                style={styles.actionBtn}
                activeOpacity={0.75}
                onPress={() => openEditModal(item)}
              >
                <Icon name="edit" size={14} color="#0F172A" />
                <Text style={styles.actionBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.deleteBtn]}
                activeOpacity={0.75}
                onPress={() => handleDelete(item)}
              >
                <Icon name="trash" size={14} color="#DC2626" />
                <Text style={[styles.actionBtnText, { color: '#DC2626' }]}>Delete</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.actionBtn, styles.restoreBtn]}
              activeOpacity={0.75}
              onPress={() => handleRestore(item)}
            >
              <Icon name="refresh" size={14} color="#15803D" />
              <Text style={[styles.actionBtnText, { color: '#15803D' }]}>Restore</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Layer 1: Top Header Bar */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Items & Catalog</Text>
          <Text style={styles.headerSub}>Platform catalog, add-ons & packages</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={openCreateModal}>
          <Icon name="plus" size={14} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add Item</Text>
        </TouchableOpacity>
      </View>

      {/* Layer 2: Command & Filter Strip */}
      <View style={styles.commandStrip}>
        <View style={styles.searchBox}>
          <Icon name="search" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by item name or SKU..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="x" size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {(['active', 'all', 'deleted'] as StatusFilter[]).map(filterKey => {
            const active = statusFilter === filterKey;
            return (
              <TouchableOpacity
                key={filterKey}
                style={[styles.filterPill, active && styles.filterPillActive]}
                activeOpacity={0.8}
                onPress={() => setStatusFilter(filterKey)}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {filterKey.charAt(0).toUpperCase() + filterKey.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {error && (
        <TouchableOpacity style={styles.errorBanner} onPress={() => loadItems(true)}>
          <Text style={styles.errorText}>{error} — Tap to retry</Text>
        </TouchableOpacity>
      )}

      {/* Layer 3: Content Area */}
      {loading && !refreshing ? (
        <LoadingState message="Loading items catalog..." accentColor="#7C3AED" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.uid}
          contentContainerStyle={styles.listContent}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadItems(true)} tintColor="#7C3AED" />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Icon name="box" size={36} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No items found</Text>
              <Text style={styles.emptySub}>
                {search ? 'Try clearing your search filter.' : 'Tap "+ Add Item" to create your first catalog item.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Layer 4: Create / Edit Bottom Sheet Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Edit Catalog Item' : 'New Catalog Item'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Icon name="x" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Item Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Custom WhatsApp CRM Add-on"
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.fieldLabel}>SKU Code</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. MOD_WAPP"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                value={sku}
                onChangeText={setSku}
              />

              <Text style={styles.fieldLabel}>Price (₹)</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
              />

              <Text style={styles.fieldLabel}>Category / Status</Text>
              <View style={styles.statusChipsRow}>
                {STATUS_OPTIONS.map(opt => {
                  const selected = status === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.statusChip, selected && styles.statusChipSelected]}
                      onPress={() => setStatus(opt)}
                    >
                      <Text style={[styles.statusChipText, selected && styles.statusChipTextSelected]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Optional description of this item or add-on..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>{editingItem ? 'Save Changes' : 'Create Item'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#7C3AED',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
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
  filterPillActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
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
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFEDD5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  detailsWrap: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemName: { flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A' },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeActive: { backgroundColor: '#DCFCE7' },
  badgeInactive: { backgroundColor: '#F1F5F9' },
  badgeDeleted: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 9, fontWeight: '800' },
  badgeTextActive: { color: '#15803D' },
  badgeTextInactive: { color: '#64748B' },
  badgeTextDeleted: { color: '#DC2626' },
  itemDesc: { fontSize: 12, lineHeight: 16, color: '#64748B', marginTop: 4 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metaPillText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  itemPrice: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  deleteBtn: { backgroundColor: '#FEF2F2' },
  restoreBtn: { backgroundColor: '#DCFCE7' },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', paddingHorizontal: 24 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalBody: { padding: 20, gap: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: { minHeight: 76, textAlignVertical: 'top' },
  statusChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusChipSelected: { backgroundColor: '#7C3AED', borderColor: '#7C3AED' },
  statusChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  statusChipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});

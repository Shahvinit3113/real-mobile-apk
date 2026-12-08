import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { KeyboardAwareScrollView } from '../../../components/common';
import { spacing, typography } from '../../../theme';
import {
  IContactItem,
  IContactCounts,
  ContactType,
} from '../../contacts/interfaces/contact.interface';
import { contactService } from '../../contacts/services/contact.service';

interface ContactsScreenProps {
  onBack?: () => void;
}

type FilterType = 'all' | 'buyer' | 'owner' | 'developer' | 'channel_partner';

const TYPE_META: Record<ContactType, { label: string; bg: string; text: string }> = {
  buyer:           { label: 'Buyer', bg: '#EFF6FF', text: '#1D4ED8' },
  owner:           { label: 'Owner', bg: '#F0FDFA', text: '#0D9488' },
  developer:       { label: 'Developer', bg: '#FEF3C7', text: '#B45309' },
  channel_partner: { label: 'Partner', bg: '#F3E8FF', text: '#7C3AED' },
  other:           { label: 'Other', bg: '#F1F5F9', text: '#475569' },
};

export const ContactsScreen: React.FC<ContactsScreenProps> = ({ onBack }) => {
  const [contacts, setContacts] = useState<IContactItem[]>([]);
  const [counts, setCounts] = useState<IContactCounts>({
    all: 0,
    buyer: 0,
    owner: 0,
    developer: 0,
    channel_partner: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState('');
  const [activeType, setActiveType] = useState<FilterType>('all');

  // ── Create / Edit Modal ──
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingContact, setEditingContact] = useState<IContactItem | null>(null);
  const [hasAttempted, setHasAttempted] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<ContactType>('developer');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchContacts = useCallback(
    async (showRefresh = false) => {
      try {
        if (showRefresh) setIsRefreshing(true);
        else setIsLoading(true);

        const res = await contactService.listContacts({
          type: activeType,
          search: search.trim() || undefined,
        });
        setContacts(res.data || []);
        setCounts(res.counts);
      } catch (err: any) {
        console.error('Failed to fetch contacts:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [activeType, search]
  );

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  useEffect(() => {
    const onBackPress = () => {
      if (isModalVisible) {
        setIsModalVisible(false);
        return true;
      }
      if (onBack) {
        onBack();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [isModalVisible, onBack]);

  const handleOpenCreate = () => {
    setEditingContact(null);
    setHasAttempted(false);
    setName('');
    setType('developer');
    setPhone('');
    setEmail('');
    setCompany('');
    setCity('');
    setNotes('');
    setIsModalVisible(true);
  };

  const handleOpenEdit = (item: IContactItem) => {
    setEditingContact(item);
    setHasAttempted(false);
    setName(item.name);
    setType(item.type);
    setPhone(item.phone);
    setEmail(item.email || '');
    setCompany(item.company || '');
    setCity(item.city || '');
    setNotes(item.notes || '');
    setIsModalVisible(true);
  };

  const handleSave = async () => {
    setHasAttempted(true);
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter contact name.');
      return;
    }
    if (!phone.trim()) {
      Alert.alert('Phone Required', 'Please enter phone number.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        name: name.trim(),
        type,
        phone: phone.trim(),
        email: email.trim() || null,
        company: company.trim() || null,
        city: city.trim() || null,
        notes: notes.trim() || null,
      };
      if (editingContact) {
        await contactService.updateContact(editingContact.uid, payload);
      } else {
        await contactService.createContact(payload);
      }
      setIsModalVisible(false);
      fetchContacts();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.message || err?.message || 'Failed to save contact.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (item: IContactItem) => {
    Alert.alert('Delete Contact', `Remove ${item.name} from contacts?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await contactService.deleteContact(item.uid);
            fetchContacts();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete contact.');
          }
        },
      },
    ]);
  };

  const handleCall = (phoneNumber: string) => {
    const clean = phoneNumber.replace(/[^0-9+]/g, '');
    if (!clean) return;
    Linking.openURL(`tel:${clean}`).catch(() => {});
  };

  const handleWhatsApp = (phoneNumber: string, contactName: string) => {
    const clean = phoneNumber.replace(/[^0-9]/g, '');
    if (!clean) return;
    const msg = encodeURIComponent(`Hi ${contactName}, connecting with you regarding real estate.`);
    Linking.openURL(`https://wa.me/${clean}?text=${msg}`).catch(() => {});
  };

  const FILTER_TABS: Array<{ key: FilterType; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'buyer', label: 'Buyers', count: counts.buyer },
    { key: 'owner', label: 'Owners', count: counts.owner },
    { key: 'developer', label: 'Developers', count: counts.developer },
    { key: 'channel_partner', label: 'Partners', count: counts.channel_partner },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
            <Icon name="chevron-left" size={20} color="#0F172A" />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.headerTitle}>Contacts</Text>
          <Text style={styles.headerSub}>
            {counts.all} buyers, owners, developers & partners
          </Text>
        </View>
      </View>

      <FlatList
        data={contacts}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchContacts(true)} colors={['#0D9488']} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.searchBar}>
              <Icon name="search" size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search name, phone, company..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Text style={styles.clearText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
              {FILTER_TABS.map(tab => {
                const active = activeType === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => setActiveType(tab.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>{tab.label}</Text>
                    <View style={[styles.countBadge, active && styles.countBadgeActive]}>
                      <Text style={[styles.countText, active && styles.countTextActive]}>{tab.count}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.loadingText}>Loading contacts directory...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Icon name="contacts" size={30} color="#0D9488" />
              </View>
              <Text style={styles.emptyTitle}>No Contacts Found</Text>
              <Text style={styles.emptySub}>
                Add developers, channel partners, or property owners to keep your brokerage directory organized.
              </Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={handleOpenCreate} activeOpacity={0.8}>
                <Icon name="plus" size={15} color="#FFFFFF" />
                <Text style={styles.emptyBtnText}>Add Contact</Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item }) => {
          const meta = TYPE_META[item.type] || TYPE_META.other;
          const isSaved = item.source === 'contact';

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={styles.details}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={[styles.typeBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.typeText, { color: meta.text }]}>{meta.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.phone}>
                    {item.phone}
                    {item.email ? ` · ${item.email}` : ''}
                  </Text>
                  {Boolean(item.contextLabel) && (
                    <Text style={styles.contextText} numberOfLines={1}>
                      {item.contextLabel}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.callBtn}
                  onPress={() => handleCall(item.phone)}
                  activeOpacity={0.75}
                >
                  <Icon name="phone" size={14} color="#0284C7" />
                  <Text style={styles.callBtnText}>Call</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.waBtn}
                  onPress={() => handleWhatsApp(item.phone, item.name)}
                  activeOpacity={0.75}
                >
                  <Icon name="whatsapp" size={14} color="#15803D" />
                  <Text style={styles.waBtnText}>WhatsApp</Text>
                </TouchableOpacity>
                {isSaved && (
                  <>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(item)}
                      activeOpacity={0.75}
                    >
                      <Icon name="edit" size={14} color="#475569" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(item)}
                      activeOpacity={0.75}
                    >
                      <Icon name="trash" size={14} color="#DC2626" />
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} activeOpacity={0.85} onPress={handleOpenCreate}>
        <Icon name="plus" size={18} color="#FFFFFF" />
        <Text style={styles.fabText}>Add Contact</Text>
      </TouchableOpacity>

      {/* Add / Edit Contact Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingContact ? 'Edit Contact' : 'Add Contact'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Save buyer, owner, developer, or channel partner
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              style={styles.modalFormScroll}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.formSectionLabel}>CONTACT TYPE *</Text>
              <View style={styles.chipsWrap}>
                {(
                  [
                    { key: 'developer', label: 'Developer' },
                    { key: 'channel_partner', label: 'Partner' },
                    { key: 'owner', label: 'Owner' },
                    { key: 'buyer', label: 'Buyer' },
                    { key: 'other', label: 'Other' },
                  ] as Array<{ key: ContactType; label: string }>
                ).map(t => {
                  const active = type === t.key;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      style={[styles.chipPill, active && styles.chipPillActive]}
                      onPress={() => setType(t.key)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.formSectionLabel}>FULL NAME *</Text>
              <TextInput
                style={[styles.formInput, hasAttempted && !name.trim() && styles.formInputError]}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Oberoi Sales Desk or Kunal Verma"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.formSectionLabel}>PHONE NUMBER *</Text>
              <TextInput
                style={[styles.formInput, hasAttempted && !phone.trim() && styles.formInputError]}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+91 98201 11223"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.formSectionLabel}>EMAIL</Text>
              <TextInput
                style={styles.formInput}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="Optional email address"
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.twoColRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.formSectionLabel}>COMPANY / AGENCY</Text>
                  <TextInput
                    style={styles.formInput}
                    value={company}
                    onChangeText={setCompany}
                    placeholder="Optional company"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.formSectionLabel}>CITY</Text>
                  <TextInput
                    style={styles.formInput}
                    value={city}
                    onChangeText={setCity}
                    placeholder="e.g. Mumbai"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              <Text style={styles.formSectionLabel}>NOTES</Text>
              <TextInput
                style={[styles.formInput, { height: 72, textAlignVertical: 'top' }]}
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder="Commission terms, project details, or notes..."
                placeholderTextColor="#94A3B8"
              />
            </KeyboardAwareScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsModalVisible(false)}
                disabled={isSubmitting}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, isSubmitting && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={isSubmitting}
              >
                <Text style={styles.modalPrimaryBtnText}>
                  {isSubmitting ? 'Saving...' : editingContact ? 'Save Changes' : 'Add Contact'}
                </Text>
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
    paddingBottom: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { marginRight: 10, padding: 4 },
  titleWrap: { flex: 1 },
  headerTitle: { ...typography.title, fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerSub: { ...typography.caption, color: '#64748B', marginTop: 1 },

  listContent: { padding: spacing.md, paddingBottom: 96 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  clearText: { fontSize: 14, color: '#94A3B8', fontWeight: '700' },

  filtersRow: { gap: 8, paddingBottom: 12 },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  filterPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  countBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10 },
  countBadgeActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  countText: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  countTextActive: { color: '#FFFFFF' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: '#1D4ED8' },
  details: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 15, fontWeight: '800', color: '#0F172A', flex: 1 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeText: { fontSize: 10, fontWeight: '800' },
  phone: { fontSize: 12, color: '#475569', marginTop: 2 },
  contextText: { fontSize: 11, fontWeight: '700', color: '#0D9488', marginTop: 3 },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  callBtnText: { fontSize: 12, fontWeight: '700', color: '#0284C7' },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
  },
  waBtnText: { fontSize: 12, fontWeight: '700', color: '#15803D' },
  editBtn: {
    marginLeft: 'auto',
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  deleteBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },

  centerBox: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 18 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    backgroundColor: '#0D9488',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    elevation: 6,
    shadowColor: '#0D9488',
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  fabText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalFormScroll: { maxHeight: 450 },

  formSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#64748B',
    marginTop: 12,
    marginBottom: 6,
  },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  formInputError: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  chipPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },

  twoColRow: { flexDirection: 'row', gap: 10 },

  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalCancelBtnText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalPrimaryBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0D9488',
    alignItems: 'center',
  },
  modalPrimaryBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});

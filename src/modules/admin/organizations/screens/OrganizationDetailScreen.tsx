import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { Swal } from '../../../../components/common/SwalModal';
import { Icon } from '../../../../components/common/Icon';
import { DatePickerField } from '../../../../components/common';
import { colors, spacing, typography } from '../../../../theme';
import {
  IOrganizationItem,
  IOrganizationPaymentsResponse,
} from '../interfaces/organization.interface';
import { organizationService } from '../services/organization.service';

interface OrganizationDetailScreenProps {
  org: IOrganizationItem;
  onBack: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
}

const AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' },
  { bg: '#F3E8FF', text: '#9333EA' },
  { bg: '#FFEDD5', text: '#EA580C' },
  { bg: '#DCFCE7', text: '#16A34A' },
  { bg: '#FEF3C7', text: '#D97706' },
];

function getAvatarDetails(name: string) {
  const parts = (name || '').trim().split(/\s+/);
  let initials = 'OR';
  if (parts.length >= 2 && parts[0] && parts[1]) {
    initials = `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  } else if (parts.length === 1 && parts[0].length >= 2) {
    initials = parts[0].slice(0, 2).toUpperCase();
  }
  const charCode = (name || '').charCodeAt(0) || 0;
  const palette = AVATAR_PALETTES[charCode % AVATAR_PALETTES.length];
  return { palette, initials };
}

export const OrganizationDetailScreen: React.FC<OrganizationDetailScreenProps> = ({
  org,
  onBack,
  onEdit,
  onToggleStatus,
}) => {
  const { palette, initials } = getAvatarDetails(org.name);

  const [paymentsData, setPaymentsData] = useState<IOrganizationPaymentsResponse | null>(null);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('bank_transfer');
  const [payRef, setPayRef] = useState('');
  const getTodayLocalYMD = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [payDate, setPayDate] = useState(getTodayLocalYMD);
  const [payNotes, setPayNotes] = useState('');

  const loadPayments = useCallback(async () => {
    try {
      setLoadingPayments(true);
      const res = await organizationService.getOrganizationPayments(org.uid);
      setPaymentsData(res);
    } catch {
      // Fall back to organization summary fields if payments endpoint fails
    } finally {
      setLoadingPayments(false);
    }
  }, [org.uid]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const planTotal = paymentsData?.summary.lockedPrice ?? Number(org.lockedPrice ?? org.basePrice ?? 0);
  const totalPaid = paymentsData?.summary.totalPaid ?? Number(org.totalPaid ?? 0);
  const dueAmount = paymentsData?.summary.dueAmount ?? Math.max(0, planTotal - totalPaid);

  const openPaymentModal = () => {
    setPayAmount(dueAmount > 0 ? String(dueAmount) : '');
    setPayMethod('bank_transfer');
    setPayRef('');
    setPayDate(getTodayLocalYMD());
    setPayNotes('');
    setPaymentModalVisible(true);
  };

  const handleRecordPayment = async () => {
    const amountNum = Number(payAmount.trim());
    if (!amountNum || Number.isNaN(amountNum) || amountNum <= 0) {
      Swal.alert('Validation', 'Enter a valid payment amount greater than 0.');
      return;
    }

    try {
      setSavingPayment(true);
      const updated = await organizationService.recordOrganizationPayment(org.uid, {
        amount: amountNum,
        paymentMethod: payMethod,
        referenceNumber: payRef.trim() || undefined,
        paymentDate: payDate.trim() || undefined,
        notes: payNotes.trim() || undefined,
      });
      setPaymentsData(updated);
      setPaymentModalVisible(false);
      Swal.alert('Recorded', `Payment of ₹${amountNum.toLocaleString('en-IN')} recorded.`);
    } catch (err: any) {
      Swal.alert('Error', err?.message || 'Failed to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  const startDateLabel = org.subscriptionStartDate
    ? new Date(org.subscriptionStartDate).toLocaleDateString()
    : 'Not set';
  const expiryDateLabel = org.subscriptionExpiresAt
    ? new Date(org.subscriptionExpiresAt).toLocaleDateString()
    : 'Not set';

  const adminFullName =
    org.adminFirstName && org.adminLastName
      ? `${org.adminFirstName} ${org.adminLastName}`
      : org.adminName || 'Primary Administrator';

  const formattedDate = org.createdAt
    ? new Date(org.createdAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Recently';

  const handleCall = () => {
    if (!org.adminPhone) {
      Swal.alert('No Phone', 'No phone number is registered for this administrator.');
      return;
    }
    Linking.openURL(`tel:${org.adminPhone}`).catch(() => {
      Swal.alert('Error', 'Unable to initiate phone call on this device.');
    });
  };

  const handleEmail = () => {
    if (!org.adminEmail) {
      Swal.alert('No Email', 'No work email is registered for this administrator.');
      return;
    }
    Linking.openURL(`mailto:${org.adminEmail}`).catch(() => {
      Swal.alert('Error', 'Unable to open mail client on this device.');
    });
  };

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <Text style={styles.backButtonArrow}>←</Text>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.navTitle} numberOfLines={1}>
          Organization Details
        </Text>

        <TouchableOpacity style={styles.editHeaderBtn} onPress={onEdit} activeOpacity={0.7}>
          <Text style={styles.editHeaderBtnText}>Edit</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Organization Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={[styles.largeAvatar, { backgroundColor: palette.bg }]}>
              <Text style={[styles.largeAvatarText, { color: palette.text }]}>{initials}</Text>
            </View>

            <View style={styles.heroTitleCol}>
              <Text style={styles.orgName}>{org.name}</Text>
              <View style={styles.codeAndStatusRow}>
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>#{org.code}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: org.isActive ? '#ECFDF5' : '#F1F5F9' },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: org.isActive ? '#10B981' : '#94A3B8' },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      { color: org.isActive ? '#065F46' : '#64748B' },
                    ]}
                  >
                    {org.isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Quick Stats Grid */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                {org.userCount !== undefined ? org.userCount : 1} / {org.maxUsers || 5}
              </Text>
              <Text style={styles.statLabel}>User Seats</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{org.planName || 'Starter Plan'}</Text>
              <Text style={styles.statLabel}>Active Plan</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: org.isActive ? '#00875A' : '#64748B' }]}>
                {org.isActive ? 'Active' : 'Inactive'}
              </Text>
              <Text style={styles.statLabel}>Access Status</Text>
            </View>
          </View>
        </View>

        {/* Subscription & Plan Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Text style={{ fontSize: 13 }}>💎</Text>
            </View>
            <Text style={[styles.sectionTitle, { color: '#4338CA' }]}>SUBSCRIPTION & PLAN</Text>
          </View>

          {/* Plan Header */}
          <View style={styles.planBanner}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.planBannerTitle}>{org.planName || 'Starter Plan'}</Text>
                <View style={styles.priceLockedTag}>
                  <Text style={styles.priceLockedTagText}>🔒 Price Locked</Text>
                </View>
              </View>
              <Text style={styles.planBannerSub}>
                ₹{Number(org.lockedPrice ?? org.basePrice ?? 1500).toLocaleString('en-IN')} / {org.billingCycle === 'annual' ? 'year' : 'month'}
              </Text>
            </View>
            <View style={styles.billingCycleBadge}>
              <Text style={styles.billingCycleBadgeText}>
                {(org.billingCycle || 'monthly').toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Plan Dates */}
          <View style={styles.planDatesRow}>
            <View style={styles.planDateBox}>
              <Text style={styles.planDateLabel}>START DATE</Text>
              <Text style={styles.planDateVal}>{startDateLabel}</Text>
            </View>
            <View style={styles.planDateBox}>
              <Text style={styles.planDateLabel}>RENEWAL / EXPIRY</Text>
              <Text style={styles.planDateVal}>{expiryDateLabel}</Text>
            </View>
          </View>

          {/* Seat Capacity Progress */}
          <View style={styles.seatProgressContainer}>
            <View style={styles.seatProgressHeader}>
              <Text style={styles.seatProgressLabel}>Seat Quota Utilization</Text>
              <Text style={styles.seatProgressCount}>
                {org.userCount ?? 1} of {org.maxUsers || 5} seats used
              </Text>
            </View>
            <View style={styles.seatProgressBarTrack}>
              <View
                style={[
                  styles.seatProgressBarFill,
                  {
                    width: `${Math.min(100, Math.round(((org.userCount ?? 1) / (org.maxUsers || 5)) * 100))}%`,
                    backgroundColor:
                      (org.userCount ?? 1) >= (org.maxUsers || 5) ? '#EF4444' : '#007A78',
                  },
                ]}
              />
            </View>
            {(org.userCount ?? 1) >= (org.maxUsers || 5) && (
              <Text style={styles.seatWarningText}>
                ⚠️ Seat limit reached. Upgrade plan or increase max users to invite more members.
              </Text>
            )}
          </View>

          {/* Discount Note if present */}
          {Boolean(org.discountAmount && org.discountAmount > 0) && (
            <View style={styles.discountRow}>
              <Text style={styles.discountBadge}>
                🎁 ₹{Number(org.discountAmount).toLocaleString('en-IN')} Discount Applied
              </Text>
              {Boolean(org.discountReason) && (
                <Text style={styles.discountReasonText}>{org.discountReason}</Text>
              )}
            </View>
          )}

          {/* Grandfathering Info Note */}
          <View style={styles.lockGuaranteeBox}>
            <Text style={styles.lockGuaranteeTitle}>🛡️ Price Grandfathering Active</Text>
            <Text style={styles.lockGuaranteeText}>
              This brokerage is locked at ₹{Number(org.lockedPrice ?? 1500).toLocaleString('en-IN')}/{org.billingCycle === 'annual' ? 'yr' : 'mo'}. Future platform price adjustments will not affect their rate.
            </Text>
          </View>
        </View>

        {/* Plan Payments & Dues Card */}
        <View style={styles.sectionCard}>
          <View style={styles.paymentsHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#ECFDF5' }]}>
                <Text style={{ fontSize: 13 }}>💳</Text>
              </View>
              <Text style={[styles.sectionTitle, { color: '#047857' }]}>PAYMENTS & DUES</Text>
            </View>
            <TouchableOpacity style={styles.recordPayBtn} onPress={openPaymentModal} activeOpacity={0.8}>
              <Text style={styles.recordPayBtnText}>+ Record Payment</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.duesSummaryRow}>
            <View style={styles.duesBox}>
              <Text style={styles.duesLabel}>PLAN TOTAL</Text>
              <Text style={styles.duesValue}>₹{planTotal.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.duesBox}>
              <Text style={styles.duesLabel}>PAID</Text>
              <Text style={[styles.duesValue, { color: '#15803D' }]}>
                ₹{totalPaid.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.duesBox}>
              <Text style={styles.duesLabel}>DUES</Text>
              <Text style={[styles.duesValue, { color: dueAmount > 0 ? '#DC2626' : '#15803D' }]}>
                ₹{dueAmount.toLocaleString('en-IN')}
              </Text>
            </View>
          </View>

          {loadingPayments ? (
            <ActivityIndicator size="small" color="#047857" style={{ marginVertical: 12 }} />
          ) : (paymentsData?.payments || []).length === 0 ? (
            <Text style={styles.noPaymentsText}>No payments recorded yet for this organization.</Text>
          ) : (
            <View style={styles.paymentHistoryList}>
              {(paymentsData?.payments || []).map(p => (
                <View key={p.uid} style={styles.paymentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.paymentMethodText}>
                      {p.paymentMethod.replace(/_/g, ' ').toUpperCase()}
                      {p.referenceNumber ? ` • ${p.referenceNumber}` : ''}
                    </Text>
                    <Text style={styles.paymentDateText}>
                      {new Date(p.paymentDate).toLocaleDateString()}
                      {p.notes ? ` — ${p.notes}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.paymentAmtText}>+₹{p.amount.toLocaleString('en-IN')}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Primary Administrator Section */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconCircle}>
              <Icon name="user" size={16} color="#007A78" />
            </View>
            <Text style={styles.sectionTitle}>PRIMARY ADMINISTRATOR</Text>
          </View>

          <View style={styles.adminMainRow}>
            <View style={styles.adminAvatarSmall}>
              <Text style={styles.adminAvatarText}>
                {adminFullName.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase()}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.adminNameText}>{adminFullName}</Text>
              <Text style={styles.adminRoleSubtitle}>Primary Account Administrator</Text>
            </View>
          </View>

          {/* Contact Details with Quick Action Buttons */}
          <View style={styles.contactItemRow}>
            <View style={styles.contactIconBox}>
              <Text style={styles.contactEmoji}>✉️</Text>
            </View>
            <View style={styles.contactInfoCol}>
              <Text style={styles.contactFieldLabel}>WORK EMAIL</Text>
              <Text style={styles.contactFieldValue}>{org.adminEmail || 'Not provided'}</Text>
            </View>
            {org.adminEmail ? (
              <TouchableOpacity style={styles.contactActionBtn} onPress={handleEmail}>
                <Text style={styles.contactActionBtnText}>Email</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.contactItemRow}>
            <View style={styles.contactIconBox}>
              <Text style={styles.contactEmoji}>📞</Text>
            </View>
            <View style={styles.contactInfoCol}>
              <Text style={styles.contactFieldLabel}>PHONE NUMBER</Text>
              <Text style={styles.contactFieldValue}>{org.adminPhone || 'Not provided'}</Text>
            </View>
            {org.adminPhone ? (
              <TouchableOpacity style={styles.contactActionBtn} onPress={handleCall}>
                <Text style={styles.contactActionBtnText}>Call</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Organization Information Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconCircle}>
              <Icon name="building" size={16} color="#007A78" />
            </View>
            <Text style={styles.sectionTitle}>ORGANIZATION DETAILS</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Organization Name</Text>
            <Text style={styles.infoValue}>{org.name}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Organization Code</Text>
            <Text style={styles.infoValue}>{org.code}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Seat Limit</Text>
            <Text style={styles.infoValue}>{org.maxUsers || 5} Users Max</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Created On</Text>
            <Text style={styles.infoValue}>{formattedDate}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>System UID</Text>
            <Text style={styles.infoValueCode} numberOfLines={1}>
              {org.uid}
            </Text>
          </View>
        </View>

        {/* Actions Section */}
        <View style={styles.actionsCard}>
          <TouchableOpacity
            style={org.isActive ? styles.inactivateButton : styles.activateButton}
            onPress={onToggleStatus}
            activeOpacity={0.7}
          >
            <Text style={org.isActive ? styles.inactivateButtonText : styles.activateButtonText}>
              {org.isActive ? 'Inactivate Organization' : 'Activate Organization'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Record Payment Modal */}
      <Modal
        visible={paymentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPaymentModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Record Payment</Text>
              <TouchableOpacity onPress={() => setPaymentModalVisible(false)}>
                <Icon name="x" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.modalFieldLabel}>Amount (₹) *</Text>
              <TextInput
                style={styles.modalInput}
                keyboardType="numeric"
                placeholder="e.g. 1500"
                placeholderTextColor="#94A3B8"
                value={payAmount}
                onChangeText={setPayAmount}
              />

              <Text style={styles.modalFieldLabel}>Payment Method</Text>
              <View style={styles.methodChipsRow}>
                {[
                  { key: 'bank_transfer', label: 'Bank Transfer' },
                  { key: 'upi', label: 'UPI' },
                  { key: 'card', label: 'Card' },
                  { key: 'cash', label: 'Cash' },
                  { key: 'cheque', label: 'Cheque' },
                ].map(m => {
                  const selected = payMethod === m.key;
                  return (
                    <TouchableOpacity
                      key={m.key}
                      style={[styles.methodChip, selected && styles.methodChipSelected]}
                      onPress={() => setPayMethod(m.key)}
                    >
                      <Text style={[styles.methodChipText, selected && styles.methodChipTextSelected]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <DatePickerField
                label="Payment Date"
                value={payDate}
                onChange={setPayDate}
                placeholder="Select payment date"
                accentColor="#047857"
              />

              <Text style={styles.modalFieldLabel}>Reference / UTR Number</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Optional transaction reference"
                placeholderTextColor="#94A3B8"
                value={payRef}
                onChangeText={setPayRef}
              />

              <Text style={styles.modalFieldLabel}>Notes</Text>
              <TextInput
                style={[styles.modalInput, { minHeight: 68, textAlignVertical: 'top' }]}
                placeholder="Optional remarks..."
                placeholderTextColor="#94A3B8"
                multiline
                value={payNotes}
                onChangeText={setPayNotes}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setPaymentModalVisible(false)}
                disabled={savingPayment}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, savingPayment && { opacity: 0.7 }]}
                onPress={handleRecordPayment}
                disabled={savingPayment}
              >
                {savingPayment ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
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
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonArrow: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginRight: 4,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  editHeaderBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  editHeaderBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#007A78',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  largeAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  largeAvatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  heroTitleCol: {
    flex: 1,
  },
  orgName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  codeAndStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  codeBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  codeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#007A78',
    letterSpacing: 0.6,
  },
  adminMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  adminAvatarSmall: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#132B45',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  adminAvatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  adminNameText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  adminRoleSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  contactItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  contactIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  contactEmoji: {
    fontSize: 15,
  },
  contactInfoCol: {
    flex: 1,
  },
  contactFieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  contactFieldValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 1,
  },
  contactActionBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  contactActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007A78',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  infoValueCode: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    maxWidth: '55%',
  },
  actionsCard: {
    marginTop: 4,
    marginBottom: 20,
  },
  inactivateButton: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  inactivateButtonText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
  activateButton: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  activateButtonText: {
    color: '#15803D',
    fontSize: 14,
    fontWeight: '700',
  },
  planBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planBannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginRight: 6,
  },
  planBannerSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4338CA',
    marginTop: 2,
  },
  priceLockedTag: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  priceLockedTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338CA',
  },
  billingCycleBadge: {
    backgroundColor: '#E0E7FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  billingCycleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#3730A3',
    letterSpacing: 0.5,
  },
  seatProgressContainer: {
    marginBottom: 14,
  },
  seatProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  seatProgressLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  seatProgressCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  seatProgressBarTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  seatProgressBarFill: {
    height: 8,
    borderRadius: 4,
  },
  seatWarningText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '600',
    marginTop: 6,
  },
  discountRow: {
    backgroundColor: '#FEF3C7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  discountBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  discountReasonText: {
    fontSize: 11,
    color: '#B45309',
    marginTop: 2,
  },
  lockGuaranteeBox: {
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  lockGuaranteeTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 2,
  },
  lockGuaranteeText: {
    fontSize: 11,
    color: '#15803D',
    lineHeight: 16,
  },
  planDatesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  planDateBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planDateLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 2,
  },
  planDateVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  paymentsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  recordPayBtn: {
    backgroundColor: '#047857',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  recordPayBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  duesSummaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  duesBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  duesLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  duesValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  noPaymentsText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    paddingVertical: 10,
  },
  paymentHistoryList: {
    gap: 8,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  paymentMethodText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  paymentDateText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  paymentAmtText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803D',
  },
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
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalBody: {
    padding: 20,
    gap: 10,
  },
  modalFieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  methodChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  methodChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  methodChipSelected: {
    backgroundColor: '#047857',
    borderColor: '#047857',
  },
  methodChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  methodChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  modalSaveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#047857',
    alignItems: 'center',
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});


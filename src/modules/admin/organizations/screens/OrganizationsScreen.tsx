import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  Keyboard,
  BackHandler,
} from 'react-native';
import { Swal } from '../../../../components/common/SwalModal';
import { Icon } from '../../../../components/common/Icon';
import { Button, Input, KeyboardAwareScrollView, LoadingState, DatePickerField } from '../../../../components/common';
import { colors, spacing, typography } from '../../../../theme';
import { organizationService } from '../services/organization.service';
import {
  IOrganizationItem,
  ICreateOrganizationPayload,
  IUpdateOrganizationPayload,
  IPlanDefinition,
} from '../interfaces/organization.interface';
import { OrganizationDetailScreen } from './OrganizationDetailScreen';

const DEFAULT_PLANS: IPlanDefinition[] = [
  {
    code: 'starter',
    name: 'Starter Plan',
    description: 'For solo brokers & boutique agencies (up to 5 users)',
    maxUsers: 5,
    monthlyPrice: 1500,
    annualPrice: 15000,
    includedMenuCodes: ['HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS', 'SETTINGS'],
  },
  {
    code: 'growth',
    name: 'Growth Plan',
    description: 'For active brokerages with team management & deal tracking (up to 15 users)',
    maxUsers: 15,
    monthlyPrice: 4500,
    annualPrice: 45000,
    includedMenuCodes: [
      'HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS',
      'CONTACTS', 'DEALS_COMMISSIONS', 'TEAM_MANAGEMENT', 'SETTINGS',
    ],
  },
  {
    code: 'enterprise',
    name: 'Enterprise Plan',
    description: 'Full suite for large agencies with reports & alerts (up to 50 users)',
    maxUsers: 50,
    monthlyPrice: 12000,
    annualPrice: 120000,
    includedMenuCodes: [
      'HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS',
      'DEALS_COMMISSIONS', 'CONTACTS', 'TEAM_MANAGEMENT',
      'REPORTS_ANALYTICS', 'NOTIFICATIONS', 'SETTINGS',
    ],
  },
  {
    code: 'custom',
    name: 'Custom Plan',
    description: 'Tailored seat limits, negotiated pricing, and custom module selection',
    maxUsers: 10,
    monthlyPrice: 2500,
    annualPrice: 25000,
    includedMenuCodes: ['HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS', 'SETTINGS'],
  },
];

const AGENCY_MENUS = [
  { code: 'HOME', label: 'Dashboard & Overview', tier: 'Starter+' },
  { code: 'PROPERTIES', label: 'Properties Catalog', tier: 'Starter+' },
  { code: 'LEADS', label: 'Lead Management Pipeline', tier: 'Starter+' },
  { code: 'VISITS', label: 'Site Visits Tracking', tier: 'Starter+' },
  { code: 'FOLLOW_UPS', label: 'Client Follow-ups', tier: 'Starter+' },
  { code: 'SETTINGS', label: 'Agency Settings', tier: 'Starter+' },
  { code: 'CONTACTS', label: 'Contacts Directory', tier: 'Growth+' },
  { code: 'DEALS_COMMISSIONS', label: 'Deals & Commission Tracking', tier: 'Growth+' },
  { code: 'TEAM_MANAGEMENT', label: 'Team & Agent Access', tier: 'Growth+' },
  { code: 'REPORTS_ANALYTICS', label: 'Reports & Performance Analytics', tier: 'Enterprise' },
  { code: 'NOTIFICATIONS', label: 'Broadcast Notifications & Alerts', tier: 'Enterprise' },
];

// Pastel avatar color palettes matching the design reference
const AVATAR_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue (like RM)
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple (like AS)
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange (like VI)
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green (like NK)
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
];

function getAvatarDetails(name: string, index: number) {
  const palette = AVATAR_PALETTES[index % AVATAR_PALETTES.length];
  const parts = (name || '').trim().split(/\s+/);
  let initials = 'OR';
  if (parts.length >= 2 && parts[0] && parts[1]) {
    initials = `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  } else if (parts.length === 1 && parts[0].length >= 2) {
    initials = parts[0].slice(0, 2).toUpperCase();
  } else if (parts.length === 1 && parts[0].length === 1) {
    initials = parts[0].toUpperCase();
  }
  return { palette, initials };
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return '';
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHour < 24) return `${diffHour} hr${diffHour > 1 ? 's' : ''} ago`;
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay} days ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

type SortOption = 'new_to_old' | 'old_to_new' | 'name_asc' | 'name_desc';

interface OrganizationsScreenProps {
  onBack?: () => void;
}

function getLocalYMD(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextMonthFirstYMD(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

export const OrganizationsScreen: React.FC<OrganizationsScreenProps> = ({ onBack }) => {
  const [organizations, setOrganizations] = useState<IOrganizationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [plans, setPlans] = useState<IPlanDefinition[]>(DEFAULT_PLANS);

  // Search input state & debounced search state
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');

  // Filter & Sort states
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortOption, setSortOption] = useState<SortOption>('new_to_old');
  const [isSortModalVisible, setIsSortModalVisible] = useState<boolean>(false);

  // Dedicated View Organization Page state
  const [viewingOrg, setViewingOrg] = useState<IOrganizationItem | null>(null);

  // Modals state
  const [isCreateModalVisible, setIsCreateModalVisible] = useState<boolean>(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Stepped Create form state (Step 1: Org Details, Step 2: Primary Administrator, Step 3: Plan & Pricing)
  const [createStep, setCreateStep] = useState<1 | 2 | 3>(1);
  const [createForm, setCreateForm] = useState<ICreateOrganizationPayload>({
    name: '',
    code: '',
    adminUser: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
    },
    subscription: {
      planCode: 'starter',
      planName: 'Starter Plan',
      maxUsers: 5,
      billingCycle: 'monthly',
      basePrice: 1500,
      discountType: 'none',
      discountValue: 0,
      discountAmount: 0,
      discountReason: '',
      lockedPrice: 1500,
      startDate: getLocalYMD(0),
      allowedMenuCodes: ['HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS', 'SETTINGS'],
    },
  });
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [customStartDateMode, setCustomStartDateMode] = useState(false);

  // Edit form state (All details except password)
  const [selectedOrg, setSelectedOrg] = useState<IOrganizationItem | null>(null);
  const [editForm, setEditForm] = useState<IUpdateOrganizationPayload>({
    name: '',
    code: '',
    isActive: 1,
    adminUser: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
    },
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [isKeyboardVisible, setIsKeyboardVisible] = useState<boolean>(false);

  // Monitor keyboard visibility so modals only expand when typing
  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Debouncing effect for search input (350ms delay)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);

    return () => {
      clearTimeout(handler);
    };
  }, [searchInput]);

  // Fetch organizations from API based on status & debounced search
  const fetchOrganizations = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const response = await organizationService.listOrganizations({
        status: statusFilter,
        search: debouncedSearch || undefined,
        limit: 50,
      });
      setOrganizations(response.data || []);
    } catch (err: any) {
      Swal.alert('Error', err.message || 'Failed to load organizations.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  useEffect(() => {
    organizationService
      .getPlans()
      .then(fetched => {
        if (fetched && fetched.length > 0) setPlans(fetched);
      })
      .catch(() => { });
  }, []);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isSortModalVisible) {
        setIsSortModalVisible(false);
        return true;
      }
      if (isCreateModalVisible) {
        setIsCreateModalVisible(false);
        return true;
      }
      if (isEditModalVisible) {
        setIsEditModalVisible(false);
        return true;
      }
      if (viewingOrg) {
        setViewingOrg(null);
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
  }, [isSortModalVisible, isCreateModalVisible, isEditModalVisible, viewingOrg, onBack]);

  // Client-side sorted organizations based on chosen sortOption
  const sortedOrganizations = useMemo(() => {
    const list = [...organizations];
    switch (sortOption) {
      case 'new_to_old':
        return list.sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeB - timeA;
        });
      case 'old_to_new':
        return list.sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return timeA - timeB;
        });
      case 'name_asc':
        return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      case 'name_desc':
        return list.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
      default:
        return list;
    }
  }, [organizations, sortOption]);

  // Open & Close Create Modal (clears all validation errors & resets subscription)
  const openCreateModal = () => {
    setCreateStep(1);
    setCreateErrors({});
    setCustomStartDateMode(false);
    setCreateForm({
      name: '',
      code: '',
      adminUser: { firstName: '', lastName: '', email: '', password: '', phone: '' },
      subscription: {
        planCode: 'starter',
        planName: 'Starter Plan',
        maxUsers: 5,
        billingCycle: 'monthly',
        basePrice: 1500,
        discountType: 'none',
        discountValue: 0,
        discountAmount: 0,
        discountReason: '',
        lockedPrice: 1500,
        allowedMenuCodes: ['HOME', 'PROPERTIES', 'LEADS', 'VISITS', 'FOLLOW_UPS', 'SETTINGS'],
      },
    });
    setIsCreateModalVisible(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalVisible(false);
    setCreateStep(1);
    setCreateErrors({});
  };

  // Step 1 -> Step 2 validation
  const handleProceedToStep2 = () => {
    const errors: Record<string, string> = {};
    if (!createForm.name.trim()) {
      errors.name = 'Organization name is required';
    }

    if (createForm.code?.trim()) {
      const sanitized = createForm.code
        .trim()
        .replace(/\s*-\s*/g, '-')
        .replace(/\s*_\s*/g, '_')
        .replace(/\s+/g, '_')
        .toUpperCase();
      if (sanitized.length < 2) {
        errors.code = 'Code must be at least 2 characters';
      } else if (sanitized.length > 50) {
        errors.code = 'Code must be at most 50 characters';
      } else if (!/^[A-Za-z0-9_-]+$/.test(sanitized)) {
        errors.code = 'Code must contain only letters, numbers, hyphens or underscores';
      }
    }

    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      return;
    }

    // Auto-normalize code in createForm if entered
    if (createForm.code?.trim()) {
      const sanitized = createForm.code
        .trim()
        .replace(/\s*-\s*/g, '-')
        .replace(/\s*_\s*/g, '_')
        .replace(/\s+/g, '_')
        .toUpperCase();
      setCreateForm(prev => ({ ...prev, code: sanitized }));
    }

    setCreateErrors({});
    setCreateStep(2);
  };

  // Step 2 -> Step 3 validation (Validates admin credentials)
  const handleProceedToStep3 = () => {
    const errors: Record<string, string> = {};
    if (!createForm.adminUser.firstName.trim()) {
      errors.firstName = 'First name is required';
    }
    if (!createForm.adminUser.lastName.trim()) {
      errors.lastName = 'Last name is required';
    }
    if (!createForm.adminUser.email.trim()) {
      errors.email = 'Work email is required';
    }
    if (!createForm.adminUser.password || createForm.adminUser.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    if (!createForm.adminUser.phone.trim()) {
      errors.phone = 'Phone number is required';
    }

    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors);
      return;
    }

    setCreateErrors({});
    setCreateStep(3);
  };

  // Plan Selection handler
  const handleSelectPlan = (code: string) => {
    const selected = plans.find(p => p.code === code) || DEFAULT_PLANS.find(p => p.code === code) || DEFAULT_PLANS[0];
    const cycle = createForm.subscription?.billingCycle || 'monthly';
    const basePrice = cycle === 'annual' ? selected.annualPrice : selected.monthlyPrice;

    const discType = createForm.subscription?.discountType || 'none';
    const discVal = createForm.subscription?.discountValue || 0;
    let discAmt = 0;
    if (discType === 'flat') discAmt = Math.min(basePrice, discVal);
    else if (discType === 'percentage') discAmt = Math.round((basePrice * Math.min(100, Math.max(0, discVal))) / 100);
    const locked = Math.max(0, basePrice - discAmt);

    setCreateForm(prev => ({
      ...prev,
      subscription: {
        ...prev.subscription,
        planCode: selected.code,
        planName: selected.name,
        maxUsers: selected.maxUsers,
        basePrice,
        discountAmount: discAmt,
        lockedPrice: locked,
        allowedMenuCodes: [...selected.includedMenuCodes],
      },
    }));
  };

  // Billing Cycle Toggle
  const handleToggleBillingCycle = (cycle: 'monthly' | 'annual') => {
    const currentCode = createForm.subscription?.planCode || 'starter';
    const selected = plans.find(p => p.code === currentCode) || DEFAULT_PLANS[0];
    const basePrice = cycle === 'annual' ? selected.annualPrice : selected.monthlyPrice;

    const discType = createForm.subscription?.discountType || 'none';
    const discVal = createForm.subscription?.discountValue || 0;
    let discAmt = 0;
    if (discType === 'flat') discAmt = Math.min(basePrice, discVal);
    else if (discType === 'percentage') discAmt = Math.round((basePrice * Math.min(100, Math.max(0, discVal))) / 100);
    const locked = Math.max(0, basePrice - discAmt);

    setCreateForm(prev => ({
      ...prev,
      subscription: {
        ...prev.subscription,
        billingCycle: cycle,
        basePrice,
        discountAmount: discAmt,
        lockedPrice: locked,
      },
    }));
  };

  // Discount changes
  const handleDiscountChange = (type: 'none' | 'percentage' | 'flat', val: number, reason?: string) => {
    const base = createForm.subscription?.basePrice || 1500;
    let discAmt = 0;
    if (type === 'flat') discAmt = Math.min(base, Math.max(0, val));
    else if (type === 'percentage') discAmt = Math.round((base * Math.min(100, Math.max(0, val))) / 100);
    const locked = Math.max(0, base - discAmt);

    setCreateForm(prev => ({
      ...prev,
      subscription: {
        ...prev.subscription,
        discountType: type,
        discountValue: val,
        discountAmount: discAmt,
        discountReason: reason !== undefined ? reason : prev.subscription?.discountReason,
        lockedPrice: locked,
      },
    }));
  };

  // Toggle included menus
  const handleToggleMenu = (menuCode: string) => {
    setCreateForm(prev => {
      const current = prev.subscription?.allowedMenuCodes || [];
      const updated = current.includes(menuCode)
        ? current.filter(c => c !== menuCode)
        : [...current, menuCode];
      return {
        ...prev,
        subscription: {
          ...prev.subscription,
          allowedMenuCodes: updated,
        },
      };
    });
  };

  // Final Step 3 submission with Plan Subscription & Price Lock
  const handleCreateSubmit = async () => {
    if (!createForm.name.trim()) {
      Swal.alert('Missing Name', 'Organization name is required.');
      setCreateStep(1);
      return;
    }

    const maxUsers = createForm.subscription?.maxUsers || 5;
    if (maxUsers < 1) {
      Swal.alert('Invalid Seats', 'Seat limit must be at least 1 user.');
      return;
    }

    setIsSubmitting(true);

    const sanitizedCode = createForm.code?.trim()
      ? createForm.code
        .trim()
        .replace(/\s*-\s*/g, '-')
        .replace(/\s*_\s*/g, '_')
        .replace(/\s+/g, '_')
        .toUpperCase()
      : undefined;

    try {
      await organizationService.createOrganization({
        name: createForm.name.trim(),
        code: sanitizedCode,
        adminUser: {
          firstName: createForm.adminUser.firstName.trim(),
          lastName: createForm.adminUser.lastName.trim(),
          email: createForm.adminUser.email.trim(),
          password: createForm.adminUser.password,
          phone: createForm.adminUser.phone.trim(),
        },
        subscription: createForm.subscription,
      });

      Swal.alert(
        'Success',
        `"${createForm.name.trim()}" created successfully with locked ${createForm.subscription?.planName || 'Starter Plan'} at ₹${Number(createForm.subscription?.lockedPrice ?? 1500).toLocaleString('en-IN')}/${createForm.subscription?.billingCycle === 'annual' ? 'yr' : 'mo'}!`
      );
      closeCreateModal();
      fetchOrganizations();
    } catch (err: any) {
      Swal.alert('Creation Failed', err.message || 'Could not create organization.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open & Close Edit Modal (clears all validation errors)
  const openEditModal = (org: IOrganizationItem) => {
    setSelectedOrg(org);
    setEditErrors({});
    setEditForm({
      name: org.name,
      code: org.code,
      isActive: org.isActive ? 1 : 0,
      adminUser: {
        firstName: org.adminFirstName || (org.adminName ? org.adminName.split(' ')[0] : ''),
        lastName: org.adminLastName || (org.adminName ? org.adminName.split(' ').slice(1).join(' ') : ''),
        email: org.adminEmail || '',
        phone: org.adminPhone || '',
      },
      subscription: {
        planCode: org.planCode || 'starter',
        planName: org.planName || 'Starter Plan',
        maxUsers: org.maxUsers || 5,
        billingCycle: org.billingCycle || 'monthly',
        basePrice: org.basePrice || 1500,
        discountType: org.discountType || 'none',
        discountAmount: org.discountAmount || 0,
        discountReason: org.discountReason || '',
        lockedPrice: org.lockedPrice || 1500,
        allowedMenuCodes: org.allowedMenuCodes || [],
      },
    });
    setIsEditModalVisible(true);
  };

  const closeEditModal = () => {
    setIsEditModalVisible(false);
    setEditErrors({});
    setSelectedOrg(null);
  };

  // Handle Edit Submit (Edits details, subscription seats & plan)
  const handleEditSubmit = async () => {
    if (!selectedOrg) return;

    const errors: Record<string, string> = {};
    if (!editForm.name?.trim()) errors.editName = 'Organization name is required';
    if (!editForm.adminUser?.firstName?.trim()) errors.editFirstName = 'First name is required';
    if (!editForm.adminUser?.lastName?.trim()) errors.editLastName = 'Last name is required';
    if (!editForm.adminUser?.email?.trim()) errors.editEmail = 'Work email is required';
    if (!editForm.adminUser?.phone?.trim()) errors.editPhone = 'Phone number is required';

    let sanitizedEditCode: string | undefined = undefined;
    if (editForm.code?.trim()) {
      sanitizedEditCode = editForm.code
        .trim()
        .replace(/\s*-\s*/g, '-')
        .replace(/\s*_\s*/g, '_')
        .replace(/\s+/g, '_')
        .toUpperCase();
      if (sanitizedEditCode.length < 2) {
        errors.editCode = 'Code must be at least 2 characters';
      } else if (sanitizedEditCode.length > 50) {
        errors.editCode = 'Code must be at most 50 characters';
      } else if (!/^[A-Za-z0-9_-]+$/.test(sanitizedEditCode)) {
        errors.editCode = 'Code must contain only letters, numbers, hyphens or underscores';
      }
    }

    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }

    setEditErrors({});
    setIsSubmitting(true);

    try {
      const updated = await organizationService.updateOrganization(selectedOrg.uid, {
        name: editForm.name?.trim(),
        code: sanitizedEditCode,
        isActive: editForm.isActive,
        adminUser: {
          firstName: editForm.adminUser?.firstName?.trim(),
          lastName: editForm.adminUser?.lastName?.trim(),
          email: editForm.adminUser?.email?.trim(),
          phone: editForm.adminUser?.phone?.trim(),
        },
        subscription: editForm.subscription,
      });

      Swal.alert('Success', 'Organization and subscription settings updated successfully!');
      closeEditModal();

      if (viewingOrg && viewingOrg.uid === selectedOrg.uid && updated) {
        setViewingOrg({
          ...viewingOrg,
          name: editForm.name?.trim() || viewingOrg.name,
          code: editForm.code?.trim().toUpperCase() || viewingOrg.code,
          isActive: editForm.isActive === 1,
          maxUsers: editForm.subscription?.maxUsers || viewingOrg.maxUsers,
          planCode: editForm.subscription?.planCode || viewingOrg.planCode,
          planName: editForm.subscription?.planName || viewingOrg.planName,
          lockedPrice: editForm.subscription?.lockedPrice || viewingOrg.lockedPrice,
          adminFirstName: editForm.adminUser?.firstName?.trim(),
          adminLastName: editForm.adminUser?.lastName?.trim(),
          adminEmail: editForm.adminUser?.email?.trim(),
          adminPhone: editForm.adminUser?.phone?.trim(),
          adminName: `${editForm.adminUser?.firstName?.trim()} ${editForm.adminUser?.lastName?.trim()}`,
        });
      }

      fetchOrganizations();
    } catch (err: any) {
      Swal.alert('Update Failed', err.message || 'Could not update organization.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete Confirmation
  const handleDeletePress = (org: IOrganizationItem) => {
    Swal.alert(
      'Delete Organization',
      `Are you sure you want to delete "${org.name}"? This action will disable tenant and administrator access.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await organizationService.deleteOrganization(org.uid);
              Swal.alert('Deleted', `"${org.name}" has been deleted.`);
              if (viewingOrg?.uid === org.uid) {
                setViewingOrg(null);
              }
              if (selectedOrg?.uid === org.uid) {
                closeEditModal();
              }
              fetchOrganizations();
            } catch (err: any) {
              Swal.alert('Delete Failed', err.message || 'Failed to delete organization.');
            }
          },
        },
      ]
    );
  };

  // Handle Activate / Inactivate Confirmation
  const handleToggleStatusPress = (org: IOrganizationItem) => {
    const nextIsActive = org.isActive ? 0 : 1;
    const actionLabel = org.isActive ? 'Inactivate' : 'Activate';
    const message = org.isActive
      ? `Are you sure you want to inactivate "${org.name}"? Tenant and administrator access will be paused.`
      : `Are you sure you want to activate "${org.name}"? Tenant and administrator access will be restored.`;

    Swal.alert(`${actionLabel} Organization`, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: actionLabel,
        style: org.isActive ? 'destructive' : 'default',
        onPress: async () => {
          try {
            const updated = await organizationService.updateOrganization(org.uid, {
              isActive: nextIsActive,
            });
            if (viewingOrg?.uid === org.uid) {
              setViewingOrg(updated || { ...org, isActive: nextIsActive === 1 });
            }
            Swal.alert(
              `${actionLabel}d`,
              `"${org.name}" is now ${nextIsActive === 1 ? 'Active' : 'Inactive'}.`
            );
            fetchOrganizations();
          } catch (err: any) {
            Swal.alert(
              `${actionLabel} Failed`,
              err.message || `Failed to ${actionLabel.toLowerCase()} organization.`
            );
          }
        },
      },
    ]);
  };

  // If currently viewing an organization in detail, render the dedicated View Organization screen
  if (viewingOrg) {
    return (
      <View style={styles.container}>
        <OrganizationDetailScreen
          org={viewingOrg}
          onBack={() => setViewingOrg(null)}
          onEdit={() => openEditModal(viewingOrg)}
          onToggleStatus={() => handleToggleStatusPress(viewingOrg)}
        />

        {/* Modal: Edit Organization */}
        <Modal
          visible={isEditModalVisible}
          animationType="fade"
          transparent={true}
          onRequestClose={closeEditModal}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
            style={styles.modalOverlay}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Edit Organization</Text>
                  <Text style={styles.stepIndicatorText}>
                    Update organization details & primary administrator
                  </Text>
                </View>
                <TouchableOpacity onPress={closeEditModal} style={styles.closeBtn}>
                  <Text style={styles.closeBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              <KeyboardAwareScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.modalScrollContent}
              >
                <Text style={styles.sectionHeading}>ORGANIZATION DETAILS</Text>
                <Input
                  label="Organization Name *"
                  value={editForm.name}
                  onChangeText={text => {
                    setEditForm(prev => ({ ...prev, name: text }));
                    if (editErrors.editName) setEditErrors(prev => ({ ...prev, editName: '' }));
                  }}
                  error={editErrors.editName}
                />
                <Input
                  label="Code"
                  value={editForm.code}
                  onChangeText={text => setEditForm(prev => ({ ...prev, code: text }))}
                  autoCapitalize="characters"
                />

                <Text style={[styles.sectionHeading, { marginTop: spacing.sm }]}>STATUS</Text>
                <View style={styles.statusToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.toggleBtn,
                      editForm.isActive === 1 && styles.toggleBtnActive,
                    ]}
                    onPress={() => setEditForm(prev => ({ ...prev, isActive: 1 }))}
                  >
                    <Text
                      style={[
                        styles.toggleBtnText,
                        editForm.isActive === 1 && styles.toggleBtnTextActive,
                      ]}
                    >
                      Active
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.toggleBtn,
                      editForm.isActive === 0 && styles.toggleBtnInactive,
                    ]}
                    onPress={() => setEditForm(prev => ({ ...prev, isActive: 0 }))}
                  >
                    <Text
                      style={[
                        styles.toggleBtnText,
                        editForm.isActive === 0 && styles.toggleBtnTextInactive,
                      ]}
                    >
                      Inactive
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                  PRIMARY ADMINISTRATOR
                </Text>
                <Input
                  label="First Name *"
                  placeholder="e.g. Rohan"
                  value={editForm.adminUser?.firstName}
                  onChangeText={text => {
                    setEditForm(prev => ({
                      ...prev,
                      adminUser: { ...prev.adminUser, firstName: text },
                    }));
                    if (editErrors.editFirstName) setEditErrors(prev => ({ ...prev, editFirstName: '' }));
                  }}
                  error={editErrors.editFirstName}
                />
                <Input
                  label="Last Name *"
                  placeholder="e.g. Mehta"
                  value={editForm.adminUser?.lastName}
                  onChangeText={text => {
                    setEditForm(prev => ({
                      ...prev,
                      adminUser: { ...prev.adminUser, lastName: text },
                    }));
                    if (editErrors.editLastName) setEditErrors(prev => ({ ...prev, editLastName: '' }));
                  }}
                  error={editErrors.editLastName}
                />
                <Input
                  label="Work Email *"
                  placeholder="e.g. rohan@skylinerealty.com"
                  value={editForm.adminUser?.email}
                  onChangeText={text => {
                    setEditForm(prev => ({
                      ...prev,
                      adminUser: { ...prev.adminUser, email: text },
                    }));
                    if (editErrors.editEmail) setEditErrors(prev => ({ ...prev, editEmail: '' }));
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={editErrors.editEmail}
                />
                <Input
                  label="Phone Number *"
                  placeholder="e.g. +91 98765 43210"
                  value={editForm.adminUser?.phone}
                  onChangeText={text => {
                    setEditForm(prev => ({
                      ...prev,
                      adminUser: { ...prev.adminUser, phone: text },
                    }));
                    if (editErrors.editPhone) setEditErrors(prev => ({ ...prev, editPhone: '' }));
                  }}
                  keyboardType="phone-pad"
                  error={editErrors.editPhone}
                />

                <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                  SUBSCRIPTION PLAN
                </Text>
                <Text style={styles.inputSubLabel}>Plan Tier</Text>
                <View style={styles.planPickerRow}>
                  {plans.map(p => {
                    const isSelected = (editForm.subscription?.planCode || 'starter') === p.code;
                    return (
                      <TouchableOpacity
                        key={p.code}
                        style={[styles.planPickerChip, isSelected && styles.planPickerChipActive]}
                        onPress={() => {
                          setEditForm(prev => ({
                            ...prev,
                            subscription: {
                              ...prev.subscription,
                              planCode: p.code,
                              planName: p.name,
                              maxUsers: p.maxUsers,
                              allowedMenuCodes: [...p.includedMenuCodes],
                            },
                          }));
                        }}
                      >
                        <Text style={[styles.planPickerChipText, isSelected && styles.planPickerChipTextActive]}>
                          {p.name.replace(' Plan', '')} ({p.maxUsers} seats)
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.planDerivedCard}>
                  <View style={styles.planDerivedIconCircle}>
                    <Text style={styles.planDerivedIcon}>👥</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.planDerivedValue}>
                      {editForm.subscription?.maxUsers || 5} Seats Included
                    </Text>
                    <Text style={styles.planDerivedCaption}>
                      Included in {editForm.subscription?.planName || 'Plan'}
                    </Text>
                  </View>
                  <View style={styles.planDerivedPill}>
                    <Text style={styles.planDerivedPillText}>From Plan</Text>
                  </View>
                </View>

                <Button
                  title="Save Changes"
                  onPress={handleEditSubmit}
                  loading={isSubmitting}
                  style={{ marginTop: spacing.md }}
                />
              </KeyboardAwareScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    );
  }

  const renderOrgItem = ({ item, index }: { item: IOrganizationItem; index: number }) => {
    const { palette, initials } = getAvatarDetails(item.name, index);
    const timeFormatted = formatRelativeTime(item.createdAt);
    const isFirst = index === 0;
    const isLast = index === sortedOrganizations.length - 1;

    const adminFullName =
      item.adminFirstName && item.adminLastName
        ? `${item.adminFirstName} ${item.adminLastName}`
        : item.adminName || 'Primary Administrator';

    return (
      <View
        style={[
          styles.tableRowContainer,
          isFirst && styles.tableRowFirst,
          isLast && styles.tableRowLast,
        ]}
      >
        <TouchableOpacity
          style={styles.tableRow}
          activeOpacity={0.7}
          onPress={() => setViewingOrg(item)}
        >
          {/* Left: Pastel Avatar with Initials */}
          <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
            <Text style={[styles.avatarText, { color: palette.text }]}>{initials}</Text>
          </View>

          {/* Center: Info Column */}
          <View style={styles.cardCenterCol}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.cardPlanBadgeRow}>
              <View style={styles.planMiniBadge}>
                <Text style={styles.planMiniBadgeText}>{item.planName || 'Starter Plan'}</Text>
              </View>
              <Text style={styles.seatQuotaText}>
                {item.userCount !== undefined ? item.userCount : 1} / {item.maxUsers || 5} Seats
              </Text>
            </View>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {adminFullName} · ₹{Number(item.lockedPrice ?? item.basePrice ?? 1500).toLocaleString('en-IN')}/{item.billingCycle === 'annual' ? 'yr' : 'mo'} 🔒
            </Text>
          </View>

          {/* Right: Status Pill & Chevron */}
          <View style={styles.cardRightCol}>
            <View
              style={[
                styles.statusPillBadge,
                { backgroundColor: item.isActive ? '#E6F7F2' : '#F1F5F9' },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: item.isActive ? '#00875A' : '#64748B' },
                ]}
              >
                {item.isActive ? 'Active' : 'Inactive'}
              </Text>
            </View>

            <View style={styles.chevronWrapper}>
              <Icon name="chevron-right" size={14} color="#94A3B8" />
            </View>
          </View>
        </TouchableOpacity>

        {!isLast && <View style={styles.tableDivider} />}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Organizations List */}
      <FlatList
        data={sortedOrganizations}
        keyExtractor={item => item.uid}
        renderItem={renderOrgItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchOrganizations(true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Top Screen Title & Notification Bell (no total numbers) */}
            <View style={styles.topHeaderRow}>
              <Text style={styles.screenTitle}>Organizations</Text>
              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() => Swal.alert('Notifications', 'All systems operational. No pending alerts.')}
              >
                <Icon name="bell" size={20} color="#0F172A" />
                <View style={styles.bellBadgeDot} />
              </TouchableOpacity>
            </View>

            {/* Search Bar & Filter Action Row */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search name, phone or locality"
                  placeholderTextColor="#94A3B8"
                  value={searchInput}
                  onChangeText={setSearchInput}
                  returnKeyType="search"
                />
                {searchInput.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchInput('');
                      setDebouncedSearch('');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.clearSearchText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.filterIconButton}
                activeOpacity={0.8}
                onPress={() => setIsSortModalVisible(true)}
              >
                <Icon name="filter" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Filter Pills (No total counts displayed) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterPillsScroll}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'all' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('all')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'active' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('active')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'active' && styles.filterChipTextActive,
                  ]}
                >
                  Active
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'inactive' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('inactive')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'inactive' && styles.filterChipTextActive,
                  ]}
                >
                  Inactive
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <LoadingState message="Loading organizations..." accentColor="#7C3AED" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="building" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Organizations Found</Text>
              <Text style={styles.emptySub}>
                {debouncedSearch
                  ? 'No results match your search keyword.'
                  : 'Get started by creating your first client organization.'}
              </Text>
            </View>
          )
        }
      />

      {/* Floating Action Button (FAB) labeled as "Create" */}
      <TouchableOpacity
        style={styles.floatingActionButton}
        activeOpacity={0.85}
        onPress={openCreateModal}
      >
        <Icon name="plus" size={16} color="#FFFFFF" />
        <Text style={styles.fabButtonText}>Create</Text>
      </TouchableOpacity>

      {/* Modal: Filter & Sort Options (No icons/emojis in filter) */}
      <Modal
        visible={isSortModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsSortModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.sortModalOverlay}
          activeOpacity={1}
          onPress={() => setIsSortModalVisible(false)}
        >
          <View style={styles.sortModalSheet}>
            <View style={styles.sortModalHeader}>
              <Text style={styles.sortModalTitle}>Filter & Sort</Text>
              <TouchableOpacity onPress={() => setIsSortModalVisible(false)}>
                <Text style={styles.sortModalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Sort Options Section - Clean text with no emojis */}
            <Text style={styles.sortSectionLabel}>SORT ORDER</Text>

            <TouchableOpacity
              style={[
                styles.sortOptionRow,
                sortOption === 'new_to_old' && styles.sortOptionRowActive,
              ]}
              onPress={() => {
                setSortOption('new_to_old');
                setIsSortModalVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === 'new_to_old' && styles.sortOptionTextActive,
                ]}
              >
                New to Old (Recent first)
              </Text>
              {sortOption === 'new_to_old' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sortOptionRow,
                sortOption === 'old_to_new' && styles.sortOptionRowActive,
              ]}
              onPress={() => {
                setSortOption('old_to_new');
                setIsSortModalVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === 'old_to_new' && styles.sortOptionTextActive,
                ]}
              >
                Old to New (Oldest first)
              </Text>
              {sortOption === 'old_to_new' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sortOptionRow,
                sortOption === 'name_asc' && styles.sortOptionRowActive,
              ]}
              onPress={() => {
                setSortOption('name_asc');
                setIsSortModalVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === 'name_asc' && styles.sortOptionTextActive,
                ]}
              >
                Name (A to Z)
              </Text>
              {sortOption === 'name_asc' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sortOptionRow,
                sortOption === 'name_desc' && styles.sortOptionRowActive,
              ]}
              onPress={() => {
                setSortOption('name_desc');
                setIsSortModalVisible(false);
              }}
            >
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === 'name_desc' && styles.sortOptionTextActive,
                ]}
              >
                Name (Z to A)
              </Text>
              {sortOption === 'name_desc' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            {/* Status Filter Section */}
            <Text style={[styles.sortSectionLabel, { marginTop: 14 }]}>STATUS FILTER</Text>
            <View style={styles.sortStatusChipsRow}>
              {(['all', 'active', 'inactive'] as const).map(status => (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.sortStatusChip,
                    statusFilter === status && styles.sortStatusChipActive,
                  ]}
                  onPress={() => {
                    setStatusFilter(status);
                    setIsSortModalVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sortStatusChipText,
                      statusFilter === status && styles.sortStatusChipTextActive,
                    ]}
                  >
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Modal: Stepped Create Organization (Solved keyboard overlapping) */}
      <Modal
        visible={isCreateModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={closeCreateModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>New Organization</Text>
                <Text style={styles.stepIndicatorText}>
                  Step {createStep} of 3:{' '}
                  {createStep === 1
                    ? 'Organization Details'
                    : createStep === 2
                      ? 'Administrator'
                      : 'Plan & Pricing'}
                </Text>
              </View>
              <TouchableOpacity onPress={closeCreateModal} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Stepper Progress Bar (3 steps) */}
            <View style={styles.stepperBar}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View
                style={[
                  styles.stepSegment,
                  createStep >= 2 ? styles.stepSegmentActive : styles.stepSegmentInactive,
                ]}
              />
              <View
                style={[
                  styles.stepSegment,
                  createStep >= 3 ? styles.stepSegmentActive : styles.stepSegmentInactive,
                ]}
              />
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              {createStep === 1 ? (
                /* STEP 1: ORGANIZATION DETAILS */
                <View>
                  <Text style={styles.sectionHeading}>ORGANIZATION DETAILS</Text>
                  <Input
                    label="Organization Name *"
                    placeholder="e.g. Skyline Realty Group"
                    value={createForm.name}
                    onChangeText={text => {
                      setCreateForm(prev => ({ ...prev, name: text }));
                      if (createErrors.name) setCreateErrors(prev => ({ ...prev, name: '' }));
                    }}
                    error={createErrors.name}
                  />
                  <Input
                    label="Code / Slug (Optional)"
                    placeholder="e.g. SKYLINE (auto-generated if empty)"
                    value={createForm.code}
                    onChangeText={text => {
                      const formatted = text.toUpperCase().replace(/\s*-\s*/g, '-').replace(/\s*_\s*/g, '_');
                      setCreateForm(prev => ({ ...prev, code: formatted }));
                      if (createErrors.code) setCreateErrors(prev => ({ ...prev, code: '' }));
                    }}
                    autoCapitalize="characters"
                    error={createErrors.code}
                  />

                  <Button
                    title="Next"
                    onPress={handleProceedToStep2}
                    style={{ marginTop: spacing.md, marginBottom: spacing.sm }}
                  />
                </View>
              ) : createStep === 2 ? (
                /* STEP 2: PRIMARY ADMINISTRATOR */
                <View>
                  <Text style={styles.sectionHeading}>PRIMARY ADMINISTRATOR</Text>
                  <Text style={styles.sectionSubHeading}>
                    Set up credentials for the organization's account owner
                  </Text>

                  <Input
                    label="First Name *"
                    placeholder="e.g. Rohan"
                    value={createForm.adminUser.firstName}
                    onChangeText={text => {
                      setCreateForm(prev => ({
                        ...prev,
                        adminUser: { ...prev.adminUser, firstName: text },
                      }));
                      if (createErrors.firstName) setCreateErrors(prev => ({ ...prev, firstName: '' }));
                    }}
                    error={createErrors.firstName}
                  />
                  <Input
                    label="Last Name *"
                    placeholder="e.g. Mehta"
                    value={createForm.adminUser.lastName}
                    onChangeText={text => {
                      setCreateForm(prev => ({
                        ...prev,
                        adminUser: { ...prev.adminUser, lastName: text },
                      }));
                      if (createErrors.lastName) setCreateErrors(prev => ({ ...prev, lastName: '' }));
                    }}
                    error={createErrors.lastName}
                  />
                  <Input
                    label="Work Email *"
                    placeholder="e.g. rohan@skylinerealty.com"
                    value={createForm.adminUser.email}
                    onChangeText={text => {
                      setCreateForm(prev => ({
                        ...prev,
                        adminUser: { ...prev.adminUser, email: text },
                      }));
                      if (createErrors.email) setCreateErrors(prev => ({ ...prev, email: '' }));
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    error={createErrors.email}
                  />
                  <Input
                    label="Password *"
                    placeholder="Min 6 characters"
                    value={createForm.adminUser.password}
                    onChangeText={text => {
                      setCreateForm(prev => ({
                        ...prev,
                        adminUser: { ...prev.adminUser, password: text },
                      }));
                      if (createErrors.password) setCreateErrors(prev => ({ ...prev, password: '' }));
                    }}
                    secureTextEntry
                    error={createErrors.password}
                  />
                  <Input
                    label="Phone Number *"
                    placeholder="e.g. +91 98765 43210"
                    value={createForm.adminUser.phone}
                    onChangeText={text => {
                      setCreateForm(prev => ({
                        ...prev,
                        adminUser: { ...prev.adminUser, phone: text },
                      }));
                      if (createErrors.phone) setCreateErrors(prev => ({ ...prev, phone: '' }));
                    }}
                    keyboardType="phone-pad"
                    error={createErrors.phone}
                  />

                  <View style={styles.stepButtonsRow}>
                    <Button
                      title="← Back"
                      variant="outline"
                      onPress={() => setCreateStep(1)}
                      style={{ flex: 1, marginRight: spacing.sm }}
                    />

                    <Button
                      title="Next"
                      onPress={handleProceedToStep3}
                      style={{ flex: 1.6 }}
                    />
                  </View>
                </View>
              ) : (
                /* STEP 3: PLAN & PRICING */
                <View>
                  <Text style={styles.sectionHeading}>SUBSCRIPTION PLAN</Text>
                  <Text style={styles.sectionSubHeading}>
                    Choose a plan tier
                  </Text>

                  {/* Plan Cards Grid */}
                  <View style={styles.planCardsGrid}>
                    {plans.map(p => {
                      const isSelected = (createForm.subscription?.planCode || 'starter') === p.code;
                      const displayPrice =
                        createForm.subscription?.billingCycle === 'annual'
                          ? p.annualPrice
                          : p.monthlyPrice;
                      return (
                        <TouchableOpacity
                          key={p.code}
                          style={[styles.planCard, isSelected && styles.planCardActive]}
                          onPress={() => handleSelectPlan(p.code)}
                          activeOpacity={0.8}
                        >
                          <View style={styles.planCardTop}>
                            <Text
                              style={[styles.planCardName, isSelected && styles.planCardNameActive]}
                            >
                              {p.name}
                            </Text>
                            {isSelected && (
                              <View style={styles.planSelectedBadge}>
                                <Text style={styles.planSelectedBadgeText}>Active</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.planCardPrice}>
                            ₹{Number(displayPrice).toLocaleString('en-IN')}
                            <Text style={styles.planCardCycleText}>
                              /{createForm.subscription?.billingCycle === 'annual' ? 'yr' : 'mo'}
                            </Text>
                          </Text>
                          <Text style={styles.planCardSeats}>👥 Up to {p.maxUsers} user seats</Text>
                          <Text style={styles.planCardDesc} numberOfLines={2}>
                            {p.description}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Billing Cycle Selector */}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                    BILLING CYCLE
                  </Text>
                  <View style={styles.cycleToggleRow}>
                    <TouchableOpacity
                      style={[
                        styles.cycleToggleBtn,
                        createForm.subscription?.billingCycle === 'monthly' &&
                        styles.cycleToggleBtnActive,
                      ]}
                      onPress={() => handleToggleBillingCycle('monthly')}
                    >
                      <Text
                        style={[
                          styles.cycleToggleBtnText,
                          createForm.subscription?.billingCycle === 'monthly' &&
                          styles.cycleToggleBtnTextActive,
                        ]}
                      >
                        Monthly Billing
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.cycleToggleBtn,
                        createForm.subscription?.billingCycle === 'annual' &&
                        styles.cycleToggleBtnActive,
                      ]}
                      onPress={() => handleToggleBillingCycle('annual')}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text
                          style={[
                            styles.cycleToggleBtnText,
                            createForm.subscription?.billingCycle === 'annual' &&
                            styles.cycleToggleBtnTextActive,
                          ]}
                        >
                          Annual Billing
                        </Text>
                        <View style={styles.savingsPill}>
                          <Text style={styles.savingsPillText}>Save 17%</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  </View>

                  {/* Plan Start Date & Billing Period */}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                    PLAN START DATE
                  </Text>
                  <View style={styles.startDateCard}>
                    <View style={styles.startDatePresetsGrid}>
                      {(() => {
                        const todayStr = getLocalYMD(0);
                        const plus7Str = getLocalYMD(7);
                        const nextMonthFirst = getNextMonthFirstYMD();
                        const currentStart = createForm.subscription?.startDate || todayStr;
                        const presets = [
                          { key: 'today', label: 'Today', date: todayStr },
                          { key: 'plus7', label: '+7 Days', date: plus7Str },
                          { key: 'next_month', label: '1st Next', date: nextMonthFirst },
                        ];

                        return (
                          <>
                            {presets.map(preset => {
                              const isSelected = !customStartDateMode && currentStart === preset.date;
                              return (
                                <TouchableOpacity
                                  key={preset.key}
                                  style={[
                                    styles.startDateChip,
                                    isSelected && styles.startDateChipActive,
                                  ]}
                                  activeOpacity={0.8}
                                  onPress={() => {
                                    setCustomStartDateMode(false);
                                    setCreateForm(prev => ({
                                      ...prev,
                                      subscription: {
                                        ...prev.subscription,
                                        startDate: preset.date,
                                      },
                                    }));
                                  }}
                                >
                                  <Text
                                    numberOfLines={1}
                                    style={[
                                      styles.startDateChipText,
                                      isSelected && styles.startDateChipTextActive,
                                    ]}
                                  >
                                    {preset.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                            <TouchableOpacity
                              style={[
                                styles.startDateChip,
                                (customStartDateMode ||
                                  (currentStart !== todayStr &&
                                    currentStart !== plus7Str &&
                                    currentStart !== nextMonthFirst)) &&
                                styles.startDateChipActive,
                              ]}
                              activeOpacity={0.8}
                              onPress={() => setCustomStartDateMode(true)}
                            >
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.startDateChipText,
                                  (customStartDateMode ||
                                    (currentStart !== todayStr &&
                                      currentStart !== plus7Str &&
                                      currentStart !== nextMonthFirst)) &&
                                  styles.startDateChipTextActive,
                                ]}
                              >
                                Custom
                              </Text>
                            </TouchableOpacity>
                          </>
                        );
                      })()}
                    </View>

                    {(customStartDateMode ||
                      (() => {
                        const t = getLocalYMD(0);
                        const p7 = getLocalYMD(7);
                        const nm = getNextMonthFirstYMD();
                        const cur = createForm.subscription?.startDate || t;
                        return cur !== t && cur !== p7 && cur !== nm;
                      })()) && (
                        <DatePickerField
                          value={createForm.subscription?.startDate || ''}
                          onChange={val =>
                            setCreateForm(prev => ({
                              ...prev,
                              subscription: { ...prev.subscription, startDate: val },
                            }))
                          }
                          placeholder="Select start date"
                          accentColor="#7C3AED"
                        />
                      )}

                    {/* Computed Billing Period Preview */}
                    {(() => {
                      const rawStart = createForm.subscription?.startDate;
                      const parsed = rawStart ? new Date(rawStart) : new Date();
                      const startDt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
                      const endDt = new Date(startDt);
                      if (createForm.subscription?.billingCycle === 'annual') {
                        endDt.setFullYear(endDt.getFullYear() + 1);
                      } else {
                        endDt.setMonth(endDt.getMonth() + 1);
                      }
                      const fmt = (d: Date) =>
                        d.toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        });
                      return (
                        <View style={styles.periodPreviewRow}>
                          <View style={styles.periodPreviewCol}>
                            <Text style={styles.periodPreviewLabel}>STARTS ON</Text>
                            <Text style={styles.periodPreviewVal}>{fmt(startDt)}</Text>
                          </View>
                          <Text style={styles.periodPreviewArrow}>→</Text>
                          <View style={[styles.periodPreviewCol, { alignItems: 'flex-end' }]}>
                            <Text style={styles.periodPreviewLabel}>RENEWS / EXPIRES</Text>
                            <Text style={styles.periodPreviewVal}>{fmt(endDt)}</Text>
                          </View>
                        </View>
                      );
                    })()}
                  </View>

                  {/* Seat Quota (Derived from Plan) */}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                    SEAT QUOTA
                  </Text>
                  <View style={styles.planDerivedCard}>
                    <View style={styles.planDerivedIconCircle}>
                      <Text style={styles.planDerivedIcon}>👥</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.planDerivedValue}>
                        {createForm.subscription?.maxUsers || 5} Seats Included
                      </Text>
                      <Text style={styles.planDerivedCaption}>
                        Included in {createForm.subscription?.planName || 'Plan'}
                      </Text>
                    </View>
                    <View style={styles.planDerivedPill}>
                      <Text style={styles.planDerivedPillText}>From Plan</Text>
                    </View>
                  </View>

                  {/* Custom Discount / Concession */}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.sm }]}>
                    DISCOUNT / CONCESSION
                  </Text>
                  <View style={styles.discountTypeRow}>
                    {(['none', 'percentage', 'flat'] as const).map(dType => {
                      const isActive =
                        (createForm.subscription?.discountType || 'none') === dType;
                      return (
                        <TouchableOpacity
                          key={dType}
                          style={[styles.dTypeBtn, isActive && styles.dTypeBtnActive]}
                          onPress={() =>
                            handleDiscountChange(
                              dType,
                              createForm.subscription?.discountValue || 0,
                              createForm.subscription?.discountReason
                            )
                          }
                        >
                          <Text style={[styles.dTypeBtnText, isActive && styles.dTypeBtnTextActive]}>
                            {dType === 'none'
                              ? 'No Discount'
                              : dType === 'percentage'
                                ? '% Percentage'
                                : '₹ Flat Off'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {createForm.subscription?.discountType !== 'none' && (
                    <View style={styles.discountInputsBox}>
                      <Input
                        label={
                          createForm.subscription?.discountType === 'percentage'
                            ? 'Discount Percentage (%)'
                            : 'Flat Discount Amount (₹)'
                        }
                        placeholder={
                          createForm.subscription?.discountType === 'percentage'
                            ? 'e.g. 15'
                            : 'e.g. 500'
                        }
                        value={String(createForm.subscription?.discountValue || '')}
                        onChangeText={text => {
                          const num = parseFloat(text) || 0;
                          handleDiscountChange(
                            createForm.subscription?.discountType || 'flat',
                            num,
                            createForm.subscription?.discountReason
                          );
                        }}
                        keyboardType="numeric"
                      />

                      <Input
                        label="Concession Reason / Reference"
                        placeholder="e.g. Special brokerage concession / Early partner deal"
                        value={createForm.subscription?.discountReason || ''}
                        onChangeText={text => {
                          setCreateForm(prev => ({
                            ...prev,
                            subscription: { ...prev.subscription, discountReason: text },
                          }));
                        }}
                      />
                    </View>
                  )}

                  {/* Contract & Price Grandfathering Summary Card */}
                  <View style={styles.priceSummaryCard}>
                    <View style={styles.priceSummaryRow}>
                      <Text style={styles.priceSummaryLabel}>Catalog Base Price:</Text>
                      <Text style={styles.priceSummaryVal}>
                        ₹
                        {Number(
                          createForm.subscription?.basePrice || 1500
                        ).toLocaleString('en-IN')}
                        /
                        {createForm.subscription?.billingCycle === 'annual' ? 'yr' : 'mo'}
                      </Text>
                    </View>

                    {Boolean(
                      createForm.subscription?.discountAmount &&
                      createForm.subscription.discountAmount > 0
                    ) && (
                        <View style={styles.priceSummaryRow}>
                          <Text style={[styles.priceSummaryLabel, { color: '#B45309' }]}>
                            Negotiated Concession:
                          </Text>
                          <Text style={[styles.priceSummaryVal, { color: '#B45309' }]}>
                            - ₹
                            {Number(createForm.subscription?.discountAmount).toLocaleString(
                              'en-IN'
                            )}
                          </Text>
                        </View>
                      )}

                    <View style={styles.priceSummaryDivider} />

                    <View style={styles.priceSummaryRow}>
                      <Text style={styles.priceFinalLabel}>Final Locked Rate:</Text>
                      <Text style={styles.priceFinalVal}>
                        ₹
                        {Number(
                          createForm.subscription?.lockedPrice ?? 1500
                        ).toLocaleString('en-IN')}
                        /
                        {createForm.subscription?.billingCycle === 'annual' ? 'yr' : 'mo'}
                      </Text>
                    </View>

                    <View style={styles.grandfatheredNotice}>
                      <Text style={styles.grandfatheredNoticeTitle}>
                        🔒 Price Grandfathering Guarantee
                      </Text>
                      <Text style={styles.grandfatheredNoticeDesc}>
                        This organization will remain locked at ₹
                        {Number(createForm.subscription?.lockedPrice ?? 1500).toLocaleString(
                          'en-IN'
                        )}
                        /
                        {createForm.subscription?.billingCycle === 'annual' ? 'yr' : 'mo'}. Future
                        catalog price increases will never affect this rate.
                      </Text>
                    </View>
                  </View>

                  {/* Feature Menu Access (Read-Only decided by plan) */}
                  <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                    FEATURES & MENUS
                  </Text>
                  <Text style={styles.sectionSubHeading}>
                    Included in {createForm.subscription?.planName || 'Plan'}
                  </Text>
                  <View style={styles.menuListCard}>
                    {AGENCY_MENUS.map(m => {
                      const isAllowed = (
                        createForm.subscription?.allowedMenuCodes || []
                      ).includes(m.code);
                      return (
                        <View
                          key={m.code}
                          style={[
                            styles.menuCheckRow,
                            !isAllowed && { opacity: 0.6, backgroundColor: '#FAFAFA' },
                          ]}
                        >
                          <View
                            style={[
                              styles.menuBadgeCircle,
                              isAllowed
                                ? styles.menuBadgeCircleActive
                                : styles.menuBadgeCircleLocked,
                            ]}
                          >
                            <Text
                              style={
                                isAllowed
                                  ? styles.menuBadgeCheck
                                  : styles.menuBadgeLock
                              }
                            >
                              {isAllowed ? '✓' : '🔒'}
                            </Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text
                              style={[
                                styles.menuItemLabel,
                                !isAllowed && { color: colors.textSecondary },
                              ]}
                            >
                              {m.label}
                            </Text>
                            <Text style={styles.menuItemTier}>{m.tier}</Text>
                          </View>
                          <View
                            style={[
                              styles.statusPill,
                              isAllowed
                                ? styles.statusPillActive
                                : styles.statusPillLocked,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                isAllowed
                                  ? styles.statusPillTextActive
                                  : styles.statusPillTextLocked,
                              ]}
                            >
                              {isAllowed ? 'Unlocked' : 'Locked'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* Buttons */}
                  <View style={styles.stepButtonsRow}>
                    <Button
                      title="← Back"
                      variant="outline"
                      onPress={() => setCreateStep(2)}
                      style={{ flex: 1, marginRight: spacing.sm }}
                    />

                    <Button
                      title="Create"
                      onPress={handleCreateSubmit}
                      loading={isSubmitting}
                      style={{ flex: 1.6 }}
                    />
                  </View>
                </View>
              )}
            </KeyboardAwareScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Edit Organization (Solved keyboard overlapping) */}
      <Modal
        visible={isEditModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={closeEditModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Edit Organization</Text>
                <Text style={styles.stepIndicatorText}>
                  Update organization details & primary administrator
                </Text>
              </View>
              <TouchableOpacity onPress={closeEditModal} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              <Text style={styles.sectionHeading}>ORGANIZATION DETAILS</Text>
              <Input
                label="Organization Name *"
                value={editForm.name}
                onChangeText={text => {
                  setEditForm(prev => ({ ...prev, name: text }));
                  if (editErrors.editName) setEditErrors(prev => ({ ...prev, editName: '' }));
                }}
                error={editErrors.editName}
              />
              <Input
                label="Code"
                value={editForm.code}
                onChangeText={text => {
                  const formatted = text.toUpperCase().replace(/\s*-\s*/g, '-').replace(/\s*_\s*/g, '_');
                  setEditForm(prev => ({ ...prev, code: formatted }));
                  if (editErrors.editCode) setEditErrors(prev => ({ ...prev, editCode: '' }));
                }}
                autoCapitalize="characters"
                error={editErrors.editCode}
              />

              <Text style={[styles.sectionHeading, { marginTop: spacing.sm }]}>STATUS</Text>
              <View style={styles.statusToggleRow}>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    editForm.isActive === 1 && styles.toggleBtnActive,
                  ]}
                  onPress={() => setEditForm(prev => ({ ...prev, isActive: 1 }))}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      editForm.isActive === 1 && styles.toggleBtnTextActive,
                    ]}
                  >
                    Active
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    editForm.isActive === 0 && styles.toggleBtnInactive,
                  ]}
                  onPress={() => setEditForm(prev => ({ ...prev, isActive: 0 }))}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      editForm.isActive === 0 && styles.toggleBtnTextInactive,
                    ]}
                  >
                    Inactive
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                PRIMARY ADMINISTRATOR
              </Text>
              <Input
                label="First Name *"
                placeholder="e.g. Rohan"
                value={editForm.adminUser?.firstName}
                onChangeText={text => {
                  setEditForm(prev => ({
                    ...prev,
                    adminUser: { ...prev.adminUser, firstName: text },
                  }));
                  if (editErrors.editFirstName) setEditErrors(prev => ({ ...prev, editFirstName: '' }));
                }}
                error={editErrors.editFirstName}
              />
              <Input
                label="Last Name *"
                placeholder="e.g. Mehta"
                value={editForm.adminUser?.lastName}
                onChangeText={text => {
                  setEditForm(prev => ({
                    ...prev,
                    adminUser: { ...prev.adminUser, lastName: text },
                  }));
                  if (editErrors.editLastName) setEditErrors(prev => ({ ...prev, editLastName: '' }));
                }}
                error={editErrors.editLastName}
              />
              <Input
                label="Work Email *"
                placeholder="e.g. rohan@skylinerealty.com"
                value={editForm.adminUser?.email}
                onChangeText={text => {
                  setEditForm(prev => ({
                    ...prev,
                    adminUser: { ...prev.adminUser, email: text },
                  }));
                  if (editErrors.editEmail) setEditErrors(prev => ({ ...prev, editEmail: '' }));
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                error={editErrors.editEmail}
              />
              <Input
                label="Phone Number *"
                placeholder="e.g. +91 98765 43210"
                value={editForm.adminUser?.phone}
                onChangeText={text => {
                  setEditForm(prev => ({
                    ...prev,
                    adminUser: { ...prev.adminUser, phone: text },
                  }));
                  if (editErrors.editPhone) setEditErrors(prev => ({ ...prev, editPhone: '' }));
                }}
                keyboardType="phone-pad"
                error={editErrors.editPhone}
              />

              <Text style={[styles.sectionHeading, { marginTop: spacing.md }]}>
                SUBSCRIPTION PLAN
              </Text>
              <Text style={styles.inputSubLabel}>Plan Tier</Text>
              <View style={styles.planPickerRow}>
                {plans.map(p => {
                  const isSelected = (editForm.subscription?.planCode || 'starter') === p.code;
                  return (
                    <TouchableOpacity
                      key={p.code}
                      style={[styles.planPickerChip, isSelected && styles.planPickerChipActive]}
                      onPress={() => {
                        setEditForm(prev => ({
                          ...prev,
                          subscription: {
                            ...prev.subscription,
                            planCode: p.code,
                            planName: p.name,
                            maxUsers: p.maxUsers,
                            allowedMenuCodes: [...p.includedMenuCodes],
                          },
                        }));
                      }}
                    >
                      <Text style={[styles.planPickerChipText, isSelected && styles.planPickerChipTextActive]}>
                        {p.name.replace(' Plan', '')} ({p.maxUsers} seats)
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.planDerivedCard}>
                <View style={styles.planDerivedIconCircle}>
                  <Text style={styles.planDerivedIcon}>👥</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.planDerivedValue}>
                    {editForm.subscription?.maxUsers || 5} Seats Included
                  </Text>
                  <Text style={styles.planDerivedCaption}>
                    Included in {editForm.subscription?.planName || 'Plan'}
                  </Text>
                </View>
                <View style={styles.planDerivedPill}>
                  <Text style={styles.planDerivedPillText}>From Plan</Text>
                </View>
              </View>

              <Button
                title="Save Changes"
                onPress={handleEditSubmit}
                loading={isSubmitting}
                style={{ marginTop: spacing.md }}
              />

              {selectedOrg && (
                <TouchableOpacity
                  style={styles.deleteOrgButton}
                  activeOpacity={0.7}
                  onPress={() => handleDeletePress(selectedOrg)}
                >
                  <Text style={styles.deleteOrgButtonText}>Delete Organization</Text>
                </TouchableOpacity>
              )}
            </KeyboardAwareScrollView>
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
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 90,
  },
  headerSection: {
    paddingBottom: 12,
  },
  topHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  bellBadgeDot: {
    position: 'absolute',
    top: 11,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  searchBoxContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearSearchText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  filterIconButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#132B45',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    shadowColor: '#132B45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  filterPillsScroll: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#132B45',
    borderColor: '#132B45',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  /* Unified Table Design matching reference screenshot */
  tableRowContainer: {
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#EAECF0',
  },
  tableRowFirst: {
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  tableRowLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  tableDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardCenterCol: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 2,
  },
  cardMeta: {
    fontSize: 11.5,
    color: '#94A3B8',
    fontWeight: '400',
  },
  cardRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 42,
    paddingLeft: 8,
  },
  statusPillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  chevronWrapper: {
    padding: 2,
  },
  floatingActionButton: {
    position: 'absolute',
    bottom: 22,
    right: 18,
    backgroundColor: '#007A78',
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
    marginLeft: 7,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
    paddingHorizontal: spacing.xl,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    ...typography.caption,
    textAlign: 'center',
    color: '#64748B',
  },
  loadingText: {
    ...typography.caption,
    marginTop: spacing.sm,
    color: '#64748B',
  },
  sortModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sortModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 34,
  },
  sortModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sortModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  sortModalCloseText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748B',
    padding: 4,
  },
  sortSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#007A78',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 4,
  },
  sortOptionRowActive: {
    backgroundColor: '#F0FDFA',
  },
  sortOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#334155',
  },
  sortOptionTextActive: {
    color: '#007A78',
    fontWeight: '700',
  },
  checkIcon: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007A78',
  },
  sortStatusChipsRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  sortStatusChip: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  sortStatusChipActive: {
    backgroundColor: '#132B45',
    borderColor: '#132B45',
  },
  sortStatusChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  sortStatusChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    padding: spacing.lg,
    paddingBottom: Platform.OS === 'android' ? 16 : spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  modalTitle: {
    ...typography.title,
    fontSize: 20,
    color: colors.navy,
  },
  stepIndicatorText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  stepperBar: {
    flexDirection: 'row',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  stepSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    marginRight: 4,
  },
  stepSegmentActive: {
    backgroundColor: '#007A78',
  },
  stepSegmentInactive: {
    backgroundColor: colors.gray200,
  },
  modalScrollContent: {
    paddingBottom: 24,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#007A78',
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  sectionSubHeading: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  stepButtonsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  backStepBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.gray300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backStepBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  statusToggleRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.gray300,
    marginRight: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  toggleBtnInactive: {
    backgroundColor: '#F3F4F6',
    borderColor: '#9CA3AF',
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  toggleBtnTextActive: {
    color: '#065F46',
    fontWeight: '700',
  },
  toggleBtnTextInactive: {
    color: '#4B5563',
    fontWeight: '700',
  },
  deleteOrgButton: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteOrgButtonText: {
    color: '#DC2626',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cardPlanBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 2,
  },
  planMiniBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginRight: 6,
  },
  planMiniBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338CA',
  },
  seatQuotaText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  inputSubLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  planPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.md,
  },
  planPickerChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  planPickerChipActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#6366F1',
  },
  planPickerChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  planPickerChipTextActive: {
    color: '#4338CA',
    fontWeight: '700',
  },
  planCardsGrid: {
    marginBottom: spacing.md,
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  planCardActive: {
    borderColor: '#4338CA',
    backgroundColor: '#F5F7FF',
  },
  planCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  planCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  planCardNameActive: {
    color: '#3730A3',
    fontWeight: '800',
  },
  planSelectedBadge: {
    backgroundColor: '#4338CA',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  planSelectedBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  planCardPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  planCardCycleText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },
  planCardSeats: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007A78',
    marginTop: 2,
  },
  planCardDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 15,
  },
  cycleToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: spacing.md,
  },
  cycleToggleBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  cycleToggleBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  cycleToggleBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  cycleToggleBtnTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  savingsPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    marginLeft: 5,
  },
  savingsPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#166534',
  },
  discountTypeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: spacing.sm,
  },
  dTypeBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  dTypeBtnActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  dTypeBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  dTypeBtnTextActive: {
    color: '#B45309',
    fontWeight: '800',
  },
  discountInputsBox: {
    backgroundColor: '#FFFBEB',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FEF3C7',
    marginBottom: spacing.sm,
  },
  priceSummaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  priceSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  priceSummaryLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  priceSummaryVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  priceSummaryDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 6,
  },
  priceFinalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  priceFinalVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#16A34A',
  },
  grandfatheredNotice: {
    backgroundColor: '#F0FDF4',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  grandfatheredNoticeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 2,
  },
  grandfatheredNoticeDesc: {
    fontSize: 10.5,
    color: '#15803D',
    lineHeight: 14,
  },
  menuListCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 8,
    marginBottom: spacing.md,
  },
  menuCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxBoxActive: {
    backgroundColor: '#007A78',
    borderColor: '#007A78',
  },
  checkboxCheck: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  menuItemLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  menuItemTier: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  planDerivedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 6,
    marginBottom: spacing.md,
  },
  planDerivedIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planDerivedIcon: {
    fontSize: 16,
  },
  planDerivedValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  planDerivedCaption: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  planDerivedPill: {
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  planDerivedPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#007A78',
  },
  menuBadgeCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBadgeCircleActive: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  menuBadgeCircleLocked: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  menuBadgeCheck: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '900',
  },
  menuBadgeLock: {
    fontSize: 11,
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  statusPillLocked: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: '#16A34A',
  },
  statusPillTextLocked: {
    color: '#94A3B8',
  },
  startDateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  startDatePresetsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  startDateChip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startDateChipActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  startDateChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center',
  },
  startDateChipTextActive: {
    color: '#FFFFFF',
  },
  periodPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  periodPreviewCol: {
    flex: 1,
  },
  periodPreviewLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  periodPreviewVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  periodPreviewArrow: {
    fontSize: 14,
    fontWeight: '700',
    color: '#7C3AED',
    marginHorizontal: 8,
  },
});

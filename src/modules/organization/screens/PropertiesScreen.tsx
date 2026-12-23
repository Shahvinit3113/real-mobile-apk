import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  Image,
  BackHandler,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { Icon } from '../../../components/common/Icon';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { KeyboardAwareScrollView, LoadingState } from '../../../components/common';
import { colors, spacing } from '../../../theme';
import { propertyService } from '../../properties/services/property.service';
import {
  IPropertyItem,
  ICreatePropertyPayload,
} from '../../properties/interfaces/property.interface';
import { PropertyDetailScreen } from './PropertyDetailScreen';
import { AssignedUserPicker } from '../components/AssignedUserPicker';
import { resolveApiFileUrl } from '../../../config';
import {
  isPickerCancelledError,
  MAX_PROPERTY_IMAGES,
  PickedUploadFile,
  pickPropertyImages,
} from '../../../utils/mediaPicker';

interface PropertiesScreenProps {
  onBack?: () => void;
}

const PROPERTY_PALETTES = [
  { bg: '#E0F2FE', text: '#0284C7' }, // Sky Blue
  { bg: '#FEF3C7', text: '#D97706' }, // Amber / Gold
  { bg: '#DCFCE7', text: '#16A34A' }, // Mint / Green
  { bg: '#F3E8FF', text: '#9333EA' }, // Lavender / Purple
  { bg: '#FFEDD5', text: '#EA580C' }, // Peach / Orange
];

function getPropertyAvatar(name: string, index: number) {
  const palette = PROPERTY_PALETTES[index % PROPERTY_PALETTES.length];
  const words = (name || '').trim().split(/\s+/);
  let initials = 'PR';
  if (words.length >= 2 && words[0] && words[1]) {
    initials = `${words[0][0]}${words[1][0]}`.toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].slice(0, 2).toUpperCase();
  } else if (words.length === 1 && words[0].length === 1) {
    initials = words[0].toUpperCase();
  }
  return { palette, initials };
}

export function formatPriceINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '₹0';
  const val = Number(amount);
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 1 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${val.toLocaleString('en-IN')}`;
}

export const PropertiesScreen: React.FC<PropertiesScreenProps> = ({ onBack }) => {
  const [properties, setProperties] = useState<IPropertyItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'under_offer' | 'sold'>('all');

  // Modals & Navigation state
  const [selectedProperty, setSelectedProperty] = useState<IPropertyItem | null>(null);
  const [viewingProperty, setViewingProperty] = useState<IPropertyItem | null>(null);
  const [isFormModalVisible, setIsFormModalVisible] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [keptExistingImages, setKeptExistingImages] = useState<string[]>([]);
  const [selectedNewImages, setSelectedNewImages] = useState<PickedUploadFile[]>([]);

  // Multi-tab form state (Specs moved to Step 4, required steps 1, 2, 3 come first)
  type FormTab = 'basic' | 'pricing' | 'location' | 'specs' | 'owner' | 'amenities';
  const [activeFormTab, setActiveFormTab] = useState<FormTab>('basic');
  const [hasAttemptedNext, setHasAttemptedNext] = useState<{
    basic?: boolean;
    pricing?: boolean;
    location?: boolean;
  }>({});

  const FORM_TABS: Array<{ key: FormTab; label: string; stepNumber: number; hasRequired: boolean }> = [
    { key: 'basic', label: '1. Basic', stepNumber: 1, hasRequired: true },
    { key: 'pricing', label: '2. Pricing', stepNumber: 2, hasRequired: true },
    { key: 'location', label: '3. Location', stepNumber: 3, hasRequired: true },
    { key: 'specs', label: '4. Specs', stepNumber: 4, hasRequired: false },
    { key: 'owner', label: '5. Owner', stepNumber: 5, hasRequired: false },
    { key: 'amenities', label: '6. Media & Amenities', stepNumber: 6, hasRequired: false },
  ];

  const AVAILABLE_AMENITIES = [
    'Lift / Elevator',
    '24x7 Security',
    'Power Backup',
    'Covered Parking',
    'Gym / Fitness',
    'Swimming Pool',
    'Clubhouse',
    'Kids Play Area',
    'Gas Pipeline',
    'CCTV Surveillance',
    'Gated Community',
    'EV Charging',
    'Intercom',
    'Rainwater Harvesting',
    'Park / Garden',
    'Fire Fighting System',
  ];

  // Completely blank default values - NO prefilled dummy data
  const defaultForm: ICreatePropertyPayload = {
    title: '',
    description: '',
    listingType: 'sale',
    propertyCategory: 'residential',
    propertySubType: 'apartment',
    bhk: '',
    bedrooms: undefined,
    bathrooms: undefined,
    balconies: undefined,
    carpetArea: undefined,
    superBuiltupArea: undefined,
    floorNumber: undefined,
    totalFloors: undefined,
    facing: '',
    furnishingStatus: '',
    possessionStatus: '',
    possessionDate: '',
    price: undefined as any,
    priceNegotiable: false,
    maintenanceCharges: undefined,
    bookingTokenAmount: undefined,
    securityDeposit: undefined,
    projectName: '',
    addressLine1: '',
    locality: '',
    city: '',
    state: '',
    pincode: '',
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
    ownershipType: '',
    reraNumber: '',
    parkingSpaces: undefined,
    coverImageUrl: '',
    amenities: [],
    status: 'available',
    assignedAgentUid: undefined,
    assignedAgentName: '',
  };

  // Form state
  const [form, setForm] = useState<ICreatePropertyPayload>(defaultForm);

  // Strict Validation Rules
  const isStep1Valid = Boolean(form.title && form.title.trim().length >= 3);
  const isStep2Valid = Boolean(form.price !== undefined && form.price !== null && Number(form.price) > 0);
  const isStep3Valid = Boolean(
    form.locality &&
    form.locality.trim().length >= 2 &&
    form.city &&
    form.city.trim().length >= 2 &&
    form.state &&
    form.state.trim().length >= 2
  );
  const isAllRequiredValid = isStep1Valid && isStep2Valid && isStep3Valid;

  const isCurrentStepValid = useMemo(() => {
    if (activeFormTab === 'basic') return isStep1Valid;
    if (activeFormTab === 'pricing') return isStep2Valid;
    if (activeFormTab === 'location') return isStep3Valid;
    return true; // Step 4 (specs), Step 5 (owner), Step 6 (amenities) have no required fields
  }, [activeFormTab, isStep1Valid, isStep2Valid, isStep3Valid]);

  const handleNextStep = () => {
    if (activeFormTab === 'basic') {
      if (!form.title || form.title.trim().length < 3) {
        setHasAttemptedNext(prev => ({ ...prev, basic: true }));
        return;
      }
    } else if (activeFormTab === 'pricing') {
      if (form.price === undefined || form.price === null || Number(form.price) <= 0) {
        setHasAttemptedNext(prev => ({ ...prev, pricing: true }));
        return;
      }
    } else if (activeFormTab === 'location') {
      if (
        !form.locality ||
        form.locality.trim().length < 2 ||
        !form.city ||
        form.city.trim().length < 2 ||
        !form.state ||
        form.state.trim().length < 2
      ) {
        setHasAttemptedNext(prev => ({ ...prev, location: true }));
        return;
      }
    }

    const currentIdx = FORM_TABS.findIndex(t => t.key === activeFormTab);
    if (currentIdx < FORM_TABS.length - 1) {
      setActiveFormTab(FORM_TABS[currentIdx + 1].key);
    }
  };

  const toggleAmenity = (amenity: string) => {
    setForm(prev => {
      const current = prev.amenities || [];
      if (current.includes(amenity)) {
        return { ...prev, amenities: current.filter(a => a !== amenity) };
      } else {
        return { ...prev, amenities: [...current, amenity] };
      }
    });
  };

  // 1. Fetch properties from backend API
  const fetchProperties = useCallback(async (showRefreshIndicator = false) => {
    try {
      if (showRefreshIndicator) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      const res = await propertyService.listProperties({
        page: 1,
        limit: 100,
        status: 'all',
      });
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setProperties(list);
    } catch (err: any) {
      console.error('Error fetching properties:', err);
      Swal.alert('Error', err?.message || 'Unable to load properties catalog.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  // Handle hardware back press / swipe gesture
  useEffect(() => {
    const onBackPress = () => {
      if (isFormModalVisible) {
        setIsFormModalVisible(false);
        return true;
      }
      if (viewingProperty) {
        setViewingProperty(null);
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
  }, [isFormModalVisible, viewingProperty, onBack]);

  // Compute status counts for filter pills
  const counts = useMemo(() => {
    let available = 0;
    let underOffer = 0;
    let sold = 0;
    for (const p of properties) {
      const s = (p.status || '').toLowerCase();
      if (s === 'available') available++;
      else if (s === 'under_offer') underOffer++;
      else if (s === 'sold') sold++;
    }
    return { all: properties.length, available, underOffer, sold };
  }, [properties]);

  // Filtered properties
  const filteredProperties = useMemo(() => {
    return properties.filter(p => {
      const s = (p.status || '').toLowerCase();
      if (statusFilter === 'available' && s !== 'available') return false;
      if (statusFilter === 'under_offer' && s !== 'under_offer') return false;
      if (statusFilter === 'sold' && s !== 'sold') return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;

      const matchesSearch =
        p.title.toLowerCase().includes(q) ||
        (p.propertyCode && p.propertyCode.toLowerCase().includes(q)) ||
        (p.projectName && p.projectName.toLowerCase().includes(q)) ||
        (p.locality && p.locality.toLowerCase().includes(q)) ||
        (p.city && p.city.toLowerCase().includes(q)) ||
        (p.bhk && p.bhk.toLowerCase().includes(q));

      return matchesSearch;
    });
  }, [properties, search, statusFilter]);

  // Open property details
  const handleOpenDetail = (item: IPropertyItem) => {
    setViewingProperty(item);
  };

  // Open create form
  const handleOpenCreate = () => {
    setIsEditing(false);
    setSelectedProperty(null);
    setActiveFormTab('basic');
    setHasAttemptedNext({});
    setForm(defaultForm);
    setKeptExistingImages([]);
    setSelectedNewImages([]);
    setIsFormModalVisible(true);
  };

  // Open edit form
  const handleOpenEdit = (item: IPropertyItem) => {
    setIsEditing(true);
    setSelectedProperty(item);
    setActiveFormTab('basic');
    setHasAttemptedNext({});
    setForm({
      title: item.title || '',
      description: item.description || '',
      listingType: item.listingType || 'sale',
      propertyCategory: item.propertyCategory || 'residential',
      propertySubType: item.propertySubType || 'apartment',
      bhk: item.bhk || '3 BHK',
      bedrooms: item.bedrooms || 0,
      bathrooms: item.bathrooms || 0,
      balconies: item.balconies || 0,
      carpetArea: item.carpetArea || undefined,
      superBuiltupArea: item.superBuiltupArea || undefined,
      floorNumber: item.floorNumber !== null ? item.floorNumber : undefined,
      totalFloors: item.totalFloors !== null ? item.totalFloors : undefined,
      facing: item.facing || '',
      furnishingStatus: item.furnishingStatus || 'semi_furnished',
      possessionStatus: item.possessionStatus || 'ready_to_move',
      possessionDate: item.possessionDate || '',
      price: item.price || 0,
      priceNegotiable: !!item.priceNegotiable,
      maintenanceCharges: item.maintenanceCharges || undefined,
      bookingTokenAmount: item.bookingTokenAmount || undefined,
      securityDeposit: item.securityDeposit || undefined,
      projectName: item.projectName || '',
      addressLine1: item.addressLine1 || '',
      locality: item.locality || '',
      city: item.city || 'Mumbai',
      state: item.state || 'Maharashtra',
      pincode: item.pincode || '',
      ownerName: item.ownerName || '',
      ownerPhone: item.ownerPhone || '',
      ownerEmail: item.ownerEmail || '',
      ownershipType: item.ownershipType || 'freehold',
      reraNumber: item.reraNumber || '',
      parkingSpaces: item.parkingSpaces !== undefined ? item.parkingSpaces : 1,
      coverImageUrl: item.coverImageUrl || '',
      amenities: Array.isArray(item.amenities) ? item.amenities : [],
      status: item.status || 'available',
      assignedAgentUid: item.assignedAgentUid || undefined,
      assignedAgentName: item.assignedAgentName || '',
    });
    const initialExisting: string[] = [];
    const pushImg = (raw?: string | null) => {
      const resolved = resolveApiFileUrl(raw);
      if (resolved && !initialExisting.includes(resolved)) {
        initialExisting.push(resolved);
      }
    };
    if (Array.isArray(item.images) && item.images.length > 0) {
      item.images.forEach(img => pushImg(typeof img === 'string' ? img : img?.url));
    }
    pushImg(item.coverImageUrl);
    setKeptExistingImages(initialExisting.slice(0, MAX_PROPERTY_IMAGES));
    setSelectedNewImages([]);
    setViewingProperty(null);
    setIsFormModalVisible(true);
  };

  type PhotoGallerySlot =
    | { kind: 'existing'; key: string; uri: string; index: number }
    | { kind: 'new'; key: string; uri: string; index: number };

  const propertyPhotoSlots = useMemo<PhotoGallerySlot[]>(() => {
    const existingSlots: PhotoGallerySlot[] = keptExistingImages.map((url, index) => ({
      kind: 'existing',
      key: `existing-${index}-${url}`,
      uri: resolveApiFileUrl(url),
      index,
    }));
    const newSlots: PhotoGallerySlot[] = selectedNewImages.map((file, index) => ({
      kind: 'new',
      key: `new-${index}-${file.uri}`,
      uri: file.uri,
      index,
    }));
    return [...existingSlots, ...newSlots].slice(0, MAX_PROPERTY_IMAGES);
  }, [keptExistingImages, selectedNewImages]);

  const handlePickPropertyPhotos = async () => {
    const totalCurrent = keptExistingImages.length + selectedNewImages.length;
    const remaining = MAX_PROPERTY_IMAGES - totalCurrent;
    if (remaining <= 0) {
      Swal.alert('Photo Limit Reached', `You can upload up to ${MAX_PROPERTY_IMAGES} photos per property.`);
      return;
    }

    try {
      const picked = await pickPropertyImages(remaining);
      setSelectedNewImages(prev => [...prev, ...picked].slice(0, MAX_PROPERTY_IMAGES - keptExistingImages.length));
    } catch (err: any) {
      if (!isPickerCancelledError(err)) {
        Swal.alert('Photo Upload Error', err?.message || 'Unable to select photos.');
      }
    }
  };

  const handleRemovePhotoSlot = (slot: PhotoGallerySlot) => {
    if (slot.kind === 'existing') {
      setKeptExistingImages(prev => prev.filter((_, idx) => idx !== slot.index));
    } else {
      setSelectedNewImages(prev => prev.filter((_, idx) => idx !== slot.index));
    }
  };

  const handleMakeCoverPhoto = (slot: PhotoGallerySlot) => {
    if (slot.kind === 'existing') {
      setKeptExistingImages(prev => {
        const chosen = prev[slot.index];
        if (!chosen) return prev;
        return [chosen, ...prev.filter((_, idx) => idx !== slot.index)];
      });
    } else {
      setSelectedNewImages(prev => {
        const chosen = prev[slot.index];
        if (!chosen) return prev;
        return [chosen, ...prev.filter((_, idx) => idx !== slot.index)];
      });
      if (keptExistingImages.length > 0) {
        Swal.alert(
          'Cover Order Updated',
          'Remove earlier existing photos if you want a newly uploaded photo to become the cover.'
        );
      }
    }
  };

  // Submit create or edit
  const handleSubmitForm = async () => {
    if (!form.title || form.title.trim().length < 3) {
      setActiveFormTab('basic');
      Swal.alert('Required Field *', 'Property Title * must be at least 3 characters.');
      return;
    }
    if (!form.price || Number(form.price) <= 0) {
      setActiveFormTab('pricing');
      Swal.alert('Required Field *', 'Valid Asking Price (INR) * is required.');
      return;
    }
    if (!form.locality || !form.locality.trim()) {
      setActiveFormTab('location');
      Swal.alert('Required Field *', 'Locality / Landmark * is required.');
      return;
    }
    if (!form.city || !form.city.trim()) {
      setActiveFormTab('location');
      Swal.alert('Required Field *', 'City * is required.');
      return;
    }
    if (!form.state || !form.state.trim()) {
      setActiveFormTab('location');
      Swal.alert('Required Field *', 'State * is required.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: ICreatePropertyPayload = {
        ...form,
        title: form.title.trim(),
        price: Number(form.price),
        carpetArea: form.carpetArea ? Number(form.carpetArea) : undefined,
        superBuiltupArea: form.superBuiltupArea ? Number(form.superBuiltupArea) : undefined,
        bedrooms: form.bedrooms !== undefined && form.bedrooms !== null && String(form.bedrooms).trim() !== '' ? Number(form.bedrooms) : 0,
        bathrooms: form.bathrooms !== undefined && form.bathrooms !== null && String(form.bathrooms).trim() !== '' ? Number(form.bathrooms) : 0,
        balconies: form.balconies !== undefined && form.balconies !== null && String(form.balconies).trim() !== '' ? Number(form.balconies) : 0,
        floorNumber: form.floorNumber !== undefined && form.floorNumber !== null && String(form.floorNumber).trim() !== '' ? Number(form.floorNumber) : undefined,
        totalFloors: form.totalFloors !== undefined && form.totalFloors !== null && String(form.totalFloors).trim() !== '' ? Number(form.totalFloors) : undefined,
        maintenanceCharges: form.maintenanceCharges ? Number(form.maintenanceCharges) : undefined,
        bookingTokenAmount: form.bookingTokenAmount ? Number(form.bookingTokenAmount) : undefined,
        securityDeposit: form.securityDeposit ? Number(form.securityDeposit) : undefined,
        parkingSpaces: form.parkingSpaces !== undefined ? Number(form.parkingSpaces) : 0,
        ownerEmail: form.ownerEmail?.trim() ? form.ownerEmail.trim() : undefined,
        possessionDate: form.possessionDate?.trim() ? form.possessionDate.trim() : undefined,
        assignedAgentUid: form.assignedAgentUid || undefined,
        status: (form.status || 'available').toLowerCase(),
        listingType: (form.listingType || 'sale').toLowerCase(),
        propertyCategory: (form.propertyCategory || 'residential').toLowerCase(),
        existingImages: isEditing ? keptExistingImages : undefined,
        newImages: selectedNewImages,
        coverImageUrl:
          keptExistingImages[0] ??
          (selectedNewImages.length > 0 ? undefined : form.coverImageUrl || undefined),
      };

      if (isEditing && selectedProperty) {
        await propertyService.updateProperty(selectedProperty.uid, payload);
        Swal.alert('Success', 'Property updated successfully!');
      } else {
        await propertyService.createProperty(payload);
        Swal.alert('Success', 'New property listed successfully!');
      }
      setIsFormModalVisible(false);
      fetchProperties();
    } catch (err: any) {
      console.error('Failed to save property:', err);
      const detailMsg = Array.isArray(err?.response?.data?.errors)
        ? err.response.data.errors.map((e: any) => `${e.field || ''}: ${e.message}`).join('\n')
        : (err?.response?.data?.message || err?.message || 'Could not save property.');
      Swal.alert('Could Not Save Property', detailMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Property
  const handleDeleteProperty = (item: IPropertyItem, onSuccess?: () => void) => {
    Swal.alert(
      'Remove Property',
      `Are you sure you want to remove "${item.title}" from your agency listings?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await propertyService.deleteProperty(item.uid);
              Swal.alert('Removed', 'Property removed from inventory.');
              onSuccess?.();
              fetchProperties();
            } catch (err: any) {
              console.error('Error deleting property:', err);
              Swal.alert('Error', err?.message || 'Failed to remove property.');
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'available') return { bg: '#E6F7F2', text: '#00875A' };
    if (s === 'under_offer') return { bg: '#FEF3C7', text: '#D97706' };
    if (s === 'sold') return { bg: '#F1F5F9', text: '#64748B' };
    if (s === 'reserved') return { bg: '#E0F2FE', text: '#0284C7' };
    return { bg: '#F1F5F9', text: '#64748B' };
  };

  if (viewingProperty) {
    return (
      <PropertyDetailScreen
        property={viewingProperty}
        onBack={() => setViewingProperty(null)}
        onEdit={item => {
          handleOpenEdit(item);
        }}
        onDelete={item => {
          handleDeleteProperty(item, () => {
            setViewingProperty(null);
          });
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredProperties}
        keyExtractor={item => item.uid}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchProperties(true)}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerSection}>
            {/* Top Screen Title, Optional Back Button & Notification Bell */}
            <View style={styles.topHeaderRow}>
              <View style={styles.titleWithBackRow}>
                {onBack && (
                  <TouchableOpacity
                    onPress={onBack}
                    style={styles.backIconButton}
                    activeOpacity={0.7}
                  >
                    <Icon name="chevron-left" size={20} color="#0F172A" />
                  </TouchableOpacity>
                )}
                <Text style={styles.screenTitle}>Properties</Text>
              </View>
              <TouchableOpacity
                style={styles.bellButton}
                activeOpacity={0.8}
                onPress={() =>
                  Swal.alert(
                    'Properties Portfolio',
                    `Total Listings: ${properties.length}\nAvailable: ${counts.available}\nUnder Offer: ${counts.underOffer}\nSold: ${counts.sold}`
                  )
                }
              >
                <Icon name="bell" size={20} color="#0F172A" />
                <View style={styles.bellBadgeDot} />
              </TouchableOpacity>
            </View>

            {/* Search Bar & Filter Row */}
            <View style={styles.searchRow}>
              <View style={styles.searchBoxContainer}>
                <Icon name="search" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search title, project, locality, BHK..."
                  placeholderTextColor="#94A3B8"
                  value={search}
                  onChangeText={setSearch}
                  returnKeyType="search"
                />
                {search.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setSearch('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.clearSearchText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.filterIconButton}
                activeOpacity={0.8}
                onPress={() =>
                  Swal.alert(
                    'Inventory Summary',
                    `Total Listings: ${properties.length}\nAvailable: ${counts.available}\nUnder Offer: ${counts.underOffer}\nSold: ${counts.sold}`
                  )
                }
              >
                <Icon name="filter" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Filter Pills */}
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
                  All ({counts.all})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'available' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('available')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'available' && styles.filterChipTextActive,
                  ]}
                >
                  Available ({counts.available})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'under_offer' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('under_offer')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'under_offer' && styles.filterChipTextActive,
                  ]}
                >
                  Under Offer ({counts.underOffer})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.filterChip,
                  statusFilter === 'sold' && styles.filterChipActive,
                ]}
                onPress={() => setStatusFilter('sold')}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    statusFilter === 'sold' && styles.filterChipTextActive,
                  ]}
                >
                  Sold ({counts.sold})
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        }
        renderItem={({ item, index }) => {
          const isFirst = index === 0;
          const isLast = index === filteredProperties.length - 1;
          const { palette, initials } = getPropertyAvatar(item.title, index);
          const statusStyle = getStatusColor(item.status);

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
                onPress={() => handleOpenDetail(item)}
              >
                {/* Left: Thumbnail Image or Pastel Avatar Circle */}
                {resolveApiFileUrl(item.coverImageUrl || item.images?.[0]?.url) ? (
                  <Image
                    source={{ uri: resolveApiFileUrl(item.coverImageUrl || item.images?.[0]?.url) }}
                    style={styles.propertyThumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.avatarCircle, { backgroundColor: palette.bg }]}>
                    <Text style={[styles.avatarText, { color: palette.text }]}>{initials}</Text>
                  </View>
                )}

                {/* Center: Property Info */}
                <View style={styles.cardCenterCol}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={styles.cardBadgeRow}>
                    <View style={styles.planMiniBadge}>
                      <Text style={styles.planMiniBadgeText}>
                        {(item.bhk || item.propertySubType || 'RESIDENTIAL').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.priceHighlightText}>
                      {formatPriceINR(item.price)}
                    </Text>
                  </View>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {item.carpetArea ? `${item.carpetArea} sq.ft · ` : ''}
                    {item.locality}, {item.city}
                  </Text>
                </View>

                {/* Right: Status Pill & Chevron */}
                <View style={styles.cardRightCol}>
                  <View
                    style={[
                      styles.statusPillBadge,
                      { backgroundColor: statusStyle.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: statusStyle.text },
                      ]}
                    >
                      {item.status.replace('_', ' ').toUpperCase()}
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
        }}
        ListEmptyComponent={
          isLoading ? (
            <LoadingState message="Loading property listings..." accentColor="#0D9488" />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <Icon name="home" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>No Properties Found</Text>
              <Text style={styles.emptySub}>
                {search || statusFilter !== 'all'
                  ? 'No listings match your search criteria or status filter.'
                  : 'Start building your agency portfolio by adding your first property.'}
              </Text>
            </View>
          )
        }
      />

      {/* Floating Action Button (+ New Property) */}
      <TouchableOpacity
        style={styles.floatingActionButton}
        activeOpacity={0.85}
        onPress={handleOpenCreate}
      >
        <Icon name="plus" size={18} color="#FFFFFF" />
        <Text style={styles.fabText}>New Property</Text>
      </TouchableOpacity>

      {/* ========================================================================= */}
      {/* CREATE & EDIT PROPERTY MULTI-TAB MODAL */}
      {/* ========================================================================= */}
      <Modal
        visible={isFormModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsFormModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.editModalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {isEditing ? 'Edit Property' : 'New Property Listing'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {FORM_TABS.find(t => t.key === activeFormTab)?.label} • Enter all details easily
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsFormModalVisible(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Horizontal Step / Category Tabs */}
            <View style={styles.tabBarContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabsScrollContent}
              >
                {FORM_TABS.map(tab => {
                  const isActive = activeFormTab === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[
                        styles.stepTabPill,
                        isActive && styles.stepTabPillActive,
                      ]}
                      onPress={() => setActiveFormTab(tab.key)}
                      activeOpacity={0.7}
                      accessibilityRole="tab"
                      accessibilityLabel={tab.label}
                    >
                      <Text
                        style={[
                          styles.stepTabPillText,
                          isActive && styles.stepTabPillTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                      {tab.hasRequired && (
                        <Text
                          style={[
                            styles.stepTabRequiredStar,
                            isActive && styles.stepTabRequiredStarActive,
                          ]}
                        >
                          {' '}*
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Form Scroll Area */}
            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              style={{ maxHeight: 420 }}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              {/* ================= STEP 1: BASIC ================= */}
              {activeFormTab === 'basic' && (
                <View>
                  <Input
                    label="Property Title *"
                    placeholder="e.g. Oberoi Sky City - Tower C"
                    value={form.title}
                    onChangeText={text => setForm(prev => ({ ...prev, title: text }))}
                    error={
                      hasAttemptedNext.basic && (!form.title || form.title.trim().length < 3)
                        ? 'Property Title * is required (min 3 chars)'
                        : form.title.length > 0 && form.title.trim().length < 3
                          ? 'Title must be at least 3 characters'
                          : undefined
                    }
                  />


                  {/* Listing Type */}
                  <Text style={styles.formSectionLabel}>LISTING PURPOSE *</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'sale', label: 'For Sale' },
                      { key: 'rent', label: 'For Rent' },
                      { key: 'lease', label: 'Commercial Lease' },
                    ].map(t => {
                      const isSelected = (form.listingType || 'sale') === t.key;
                      return (
                        <TouchableOpacity
                          key={t.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, listingType: t.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {t.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Property Category */}
                  <Text style={styles.formSectionLabel}>PROPERTY CATEGORY *</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'residential', label: 'Residential' },
                      { key: 'commercial', label: 'Commercial' },
                      { key: 'plot', label: 'Plot / Land' },
                      { key: 'industrial', label: 'Industrial' },
                    ].map(c => {
                      const isSelected = (form.propertyCategory || 'residential') === c.key;
                      return (
                        <TouchableOpacity
                          key={c.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, propertyCategory: c.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Property Sub-Type */}
                  <Text style={styles.formSectionLabel}>PROPERTY SUB-TYPE</Text>
                  <View style={styles.chipsPickerRow}>
                    {['Apartment', 'Villa', 'Penthouse', 'Studio', 'Office', 'Shop', 'Plot'].map(st => {
                      const isSelected = (form.propertySubType || 'apartment').toLowerCase() === st.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={st}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, propertySubType: st.toLowerCase() }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Status Picker */}
                  <Text style={styles.formSectionLabel}>LISTING STATUS</Text>
                  <View style={styles.statusToggleRow}>
                    {[
                      { key: 'available', label: 'Available' },
                      { key: 'under_offer', label: 'Under Offer' },
                      { key: 'sold', label: 'Sold' },
                    ].map(s => {
                      const isSelected = (form.status || 'available') === s.key;
                      return (
                        <TouchableOpacity
                          key={s.key}
                          style={[
                            styles.statusToggleBtn,
                            isSelected && styles.statusToggleBtnActive,
                          ]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, status: s.key }))}
                        >
                          <Text
                            style={[
                              styles.statusToggleBtnText,
                              isSelected && styles.statusToggleBtnTextActive,
                            ]}
                          >
                            {s.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Input
                    label="Description / Key Highlights"
                    placeholder="Overview, scenic views, nearby metro, high rental yield..."
                    value={form.description || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, description: text }))}
                    multiline
                    numberOfLines={3}
                    style={{ minHeight: 70 }}
                  />
                </View>
              )}

              {/* ================= STEP 2: PRICING ================= */}
              {activeFormTab === 'pricing' && (
                <View>
                  <Input
                    label="Asking Price (INR) *"
                    placeholder="e.g. 2,50,00,000"
                    value={form.price ? String(form.price) : ''}
                    onChangeText={text => setForm(prev => ({ ...prev, price: Number(text) || 0 }))}
                    keyboardType="numeric"
                    error={
                      hasAttemptedNext.pricing && (!form.price || Number(form.price) <= 0)
                        ? 'Valid Asking Price (INR) * is required'
                        : form.price !== undefined && form.price !== null && Number(form.price) <= 0 && String(form.price).length > 0
                          ? 'Valid price greater than ₹0 is required'
                          : undefined
                    }
                  />

                  {form.price && Number(form.price) > 0 ? (
                    <View style={styles.pricePreviewStrip}>
                      <Text style={styles.pricePreviewLabel}>Formatted Amount:</Text>
                      <Text style={styles.pricePreviewVal}>{formatPriceINR(form.price)}</Text>
                    </View>
                  ) : null}

                  {/* Price Negotiable */}
                  <Text style={styles.formSectionLabel}>PRICE NEGOTIABILITY</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: false, label: 'Fixed Price' },
                      { key: true, label: 'Price Negotiable' },
                    ].map(n => {
                      const isSelected = !!form.priceNegotiable === n.key;
                      return (
                        <TouchableOpacity
                          key={String(n.key)}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, priceNegotiable: n.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {n.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Input
                    label="Maintenance Charges (₹/month)"
                    placeholder="e.g. 4500"
                    value={form.maintenanceCharges ? String(form.maintenanceCharges) : ''}
                    onChangeText={text => setForm(prev => ({ ...prev, maintenanceCharges: Number(text) || undefined }))}
                    keyboardType="numeric"
                  />

                  <Input
                    label="Booking / Token Advance (₹)"
                    placeholder="e.g. 200000"
                    value={form.bookingTokenAmount ? String(form.bookingTokenAmount) : ''}
                    onChangeText={text => setForm(prev => ({ ...prev, bookingTokenAmount: Number(text) || undefined }))}
                    keyboardType="numeric"
                  />

                  <Input
                    label="Security Deposit (₹) - For Rentals"
                    placeholder="e.g. 100000"
                    value={form.securityDeposit ? String(form.securityDeposit) : ''}
                    onChangeText={text => setForm(prev => ({ ...prev, securityDeposit: Number(text) || undefined }))}
                    keyboardType="numeric"
                  />
                </View>
              )}

              {/* ================= STEP 3: LOCATION ================= */}
              {activeFormTab === 'location' && (
                <View>
                  <Input
                    label="Project / Society Name"
                    placeholder="e.g. Oberoi Sky City"
                    value={form.projectName || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, projectName: text }))}
                  />

                  <Input
                    label="Locality / Landmark *"
                    placeholder="e.g. Borivali East"
                    value={form.locality || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, locality: text }))}
                    error={
                      hasAttemptedNext.location && (!form.locality || form.locality.trim().length < 2)
                        ? 'Locality / Landmark * is required'
                        : form.locality && form.locality.trim().length < 2
                          ? 'Locality must be at least 2 characters'
                          : undefined
                    }
                  />

                  <View style={styles.formRowTwoCol}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Input
                        label="City *"
                        placeholder="e.g. Mumbai"
                        value={form.city || ''}
                        onChangeText={text => setForm(prev => ({ ...prev, city: text }))}
                        error={
                          hasAttemptedNext.location && (!form.city || form.city.trim().length < 2)
                            ? 'City * is required'
                            : form.city && form.city.trim().length < 2
                              ? 'City is required'
                              : undefined
                        }
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="State *"
                        placeholder="e.g. Maharashtra"
                        value={form.state || ''}
                        onChangeText={text => setForm(prev => ({ ...prev, state: text }))}
                        error={
                          hasAttemptedNext.location && (!form.state || form.state.trim().length < 2)
                            ? 'State * is required'
                            : form.state && form.state.trim().length < 2
                              ? 'State is required'
                              : undefined
                        }
                      />
                    </View>
                  </View>


                  <Input
                    label="Pincode"
                    placeholder="e.g. 400066"
                    value={form.pincode || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, pincode: text }))}
                    keyboardType="numeric"
                  />

                  <Input
                    label="Street / Address Line 1"
                    placeholder="e.g. Off Western Express Highway"
                    value={form.addressLine1 || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, addressLine1: text }))}
                  />
                </View>
              )}

              {/* ================= STEP 4: SPECS (NO REQUIRED FIELDS) ================= */}
              {activeFormTab === 'specs' && (
                <View>

                  {/* BHK Selection */}
                  <Text style={styles.formSectionLabel}>CONFIGURATION (BHK)</Text>
                  <View style={styles.chipsPickerRow}>
                    {['1 RK', '1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK', 'Villa', 'Commercial'].map(b => {
                      const isSelected = form.bhk === b;
                      return (
                        <TouchableOpacity
                          key={b}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, bhk: prev.bhk === b ? '' : b }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {b}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Bedrooms */}
                  <Text style={styles.formSectionLabel}>BEDROOMS</Text>
                  <View style={styles.chipsPickerRow}>
                    {[0, 1, 2, 3, 4, 5].map(num => {
                      const isSelected = form.bedrooms === num;
                      return (
                        <TouchableOpacity
                          key={num}
                          style={[styles.counterChip, isSelected && styles.counterChipSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, bedrooms: prev.bedrooms === num ? undefined : num }))}
                        >
                          <Text
                            style={[
                              styles.counterChipText,
                              isSelected && styles.counterChipTextSelected,
                            ]}
                          >
                            {num === 5 ? '5+' : num}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Bathrooms */}
                  <Text style={styles.formSectionLabel}>BATHROOMS</Text>
                  <View style={styles.chipsPickerRow}>
                    {[1, 2, 3, 4, 5].map(num => {
                      const isSelected = form.bathrooms === num;
                      return (
                        <TouchableOpacity
                          key={num}
                          style={[styles.counterChip, isSelected && styles.counterChipSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, bathrooms: prev.bathrooms === num ? undefined : num }))}
                        >
                          <Text
                            style={[
                              styles.counterChipText,
                              isSelected && styles.counterChipTextSelected,
                            ]}
                          >
                            {num === 5 ? '5+' : num}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Balconies */}
                  <Text style={styles.formSectionLabel}>BALCONIES</Text>
                  <View style={styles.chipsPickerRow}>
                    {[0, 1, 2, 3, 4].map(num => {
                      const isSelected = form.balconies === num;
                      return (
                        <TouchableOpacity
                          key={num}
                          style={[styles.counterChip, isSelected && styles.counterChipSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, balconies: prev.balconies === num ? undefined : num }))}
                        >
                          <Text
                            style={[
                              styles.counterChipText,
                              isSelected && styles.counterChipTextSelected,
                            ]}
                          >
                            {num === 4 ? '4+' : num}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Areas: Carpet & Super built-up */}
                  <View style={styles.formRowTwoCol}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Input
                        label="Carpet Area (sq.ft)"
                        placeholder="e.g. 1200"
                        value={form.carpetArea ? String(form.carpetArea) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, carpetArea: Number(text) || undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Super Built-up (sq.ft)"
                        placeholder="e.g. 1550"
                        value={form.superBuiltupArea ? String(form.superBuiltupArea) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, superBuiltupArea: Number(text) || undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  {/* Floor Number & Total Floors */}
                  <View style={styles.formRowTwoCol}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Input
                        label="Floor Number"
                        placeholder="e.g. 14"
                        value={form.floorNumber !== undefined && form.floorNumber !== null ? String(form.floorNumber) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, floorNumber: text ? Number(text) : undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Input
                        label="Total Floors"
                        placeholder="e.g. 35"
                        value={form.totalFloors !== undefined && form.totalFloors !== null ? String(form.totalFloors) : ''}
                        onChangeText={text => setForm(prev => ({ ...prev, totalFloors: text ? Number(text) : undefined }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  {/* Facing */}
                  <Text style={styles.formSectionLabel}>FACING DIRECTION</Text>
                  <View style={styles.chipsPickerRow}>
                    {['East', 'North-East', 'North', 'West', 'South', 'Sea-Facing'].map(f => {
                      const isSelected = form.facing === f;
                      return (
                        <TouchableOpacity
                          key={f}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, facing: prev.facing === f ? '' : f }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {f}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Furnishing Status */}
                  <Text style={styles.formSectionLabel}>FURNISHING STATUS</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'unfurnished', label: 'Unfurnished' },
                      { key: 'semi_furnished', label: 'Semi-Furnished' },
                      { key: 'fully_furnished', label: 'Fully Furnished' },
                    ].map(fn => {
                      const isSelected = form.furnishingStatus === fn.key;
                      return (
                        <TouchableOpacity
                          key={fn.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, furnishingStatus: prev.furnishingStatus === fn.key ? '' : fn.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {fn.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Possession Status */}
                  <Text style={styles.formSectionLabel}>POSSESSION STATUS</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 'ready_to_move', label: 'Ready to Move' },
                      { key: 'under_construction', label: 'Under Construction' },
                    ].map(p => {
                      const isSelected = form.possessionStatus === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, possessionStatus: prev.possessionStatus === p.key ? '' : p.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* ================= STEP 5: OWNER ================= */}
              {activeFormTab === 'owner' && (
                <View>

                  <Input
                    label="Owner / Seller Full Name"
                    placeholder="e.g. Rajesh Malhotra"
                    value={form.ownerName || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, ownerName: text }))}
                  />

                  <Input
                    label="Owner Phone Number"
                    placeholder="e.g. 9820123456"
                    value={form.ownerPhone || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, ownerPhone: text }))}
                    keyboardType="phone-pad"
                  />

                  <Input
                    label="Owner Email Address"
                    placeholder="e.g. rajesh.m@gmail.com"
                    value={form.ownerEmail || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, ownerEmail: text }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />

                  {/* Ownership Type */}
                  <Text style={styles.formSectionLabel}>LEGAL OWNERSHIP TYPE</Text>
                  <View style={styles.chipsPickerRow}>
                    {['Freehold', 'Leasehold', 'Co-op Society', 'Power of Attorney'].map(o => {
                      const isSelected = (form.ownershipType || '').toLowerCase() === o.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={o}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, ownershipType: isSelected ? '' : o.toLowerCase() }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {o}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Input
                    label="RERA Registration Number"
                    placeholder="e.g. P51800001234"
                    value={form.reraNumber || ''}
                    onChangeText={text => setForm(prev => ({ ...prev, reraNumber: text }))}
                  />

                  {/* Assigned Agent / Staff */}
                  <AssignedUserPicker
                    label="ASSIGNED AGENT / STAFF"
                    placeholder="Select agent or Self"
                    selectedUid={form.assignedAgentUid}
                    selectedName={form.assignedAgentName}
                    onSelect={({ uid, name }) => {
                      setForm(prev => ({
                        ...prev,
                        assignedAgentUid: uid,
                        assignedAgentName: name,
                      }));
                    }}
                    onClear={() => {
                      setForm(prev => ({
                        ...prev,
                        assignedAgentUid: undefined,
                        assignedAgentName: '',
                      }));
                    }}
                  />
                </View>
              )}

              {/* ================= STEP 6: AMENITIES ================= */}
              {activeFormTab === 'amenities' && (
                <View>

                  {/* Parking */}
                  <Text style={styles.formSectionLabel}>DEDICATED PARKING SPACES</Text>
                  <View style={styles.chipsPickerRow}>
                    {[
                      { key: 0, label: 'No Dedicated Parking' },
                      { key: 1, label: '1 Car Slot' },
                      { key: 2, label: '2 Car Slots' },
                      { key: 3, label: '3+ Covered Slots' },
                    ].map(p => {
                      const isSelected = form.parkingSpaces === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          style={[styles.filterChipSmall, isSelected && styles.filterChipSmallSelected]}
                          activeOpacity={0.7}
                          onPress={() => setForm(prev => ({ ...prev, parkingSpaces: prev.parkingSpaces === p.key ? undefined : p.key }))}
                        >
                          <Text
                            style={[
                              styles.filterChipSmallText,
                              isSelected && styles.filterChipSmallTextSelected,
                            ]}
                          >
                            {p.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Property Photos Multi-Upload (Max 5) */}
                  <View style={styles.photoUploadHeader}>
                    <Text style={styles.formSectionLabel}>
                      PROPERTY PHOTOS ({propertyPhotoSlots.length} / {MAX_PROPERTY_IMAGES})
                    </Text>
                    <Text style={styles.photoUploadHint}>JPG, PNG, WEBP · Max 10 MB</Text>
                  </View>

                  <View style={styles.photoUploadCard}>
                    {propertyPhotoSlots.length > 0 ? (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.photoStripContent}
                      >
                        {propertyPhotoSlots.map((slot, idx) => (
                          <View key={slot.key} style={styles.photoThumbWrap}>
                            <Image source={{ uri: slot.uri }} style={styles.photoThumbImg} resizeMode="cover" />
                            {idx === 0 ? (
                              <View style={styles.coverPhotoBadge}>
                                <Text style={styles.coverPhotoBadgeText}>COVER</Text>
                              </View>
                            ) : (
                              <TouchableOpacity
                                style={styles.makeCoverBadge}
                                activeOpacity={0.8}
                                onPress={() => handleMakeCoverPhoto(slot)}
                              >
                                <Text style={styles.makeCoverBadgeText}>Set Cover</Text>
                              </TouchableOpacity>
                            )}
                            <TouchableOpacity
                              style={styles.removePhotoBtn}
                              activeOpacity={0.8}
                              onPress={() => handleRemovePhotoSlot(slot)}
                            >
                              <Icon name="x" size={12} color="#FFFFFF" />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </ScrollView>
                    ) : (
                      <Text style={styles.photoEmptyText}>
                        No photos selected yet. Upload up to {MAX_PROPERTY_IMAGES} property images.
                      </Text>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.addPhotosBtn,
                        propertyPhotoSlots.length >= MAX_PROPERTY_IMAGES && styles.addPhotosBtnDisabled,
                      ]}
                      activeOpacity={0.75}
                      disabled={propertyPhotoSlots.length >= MAX_PROPERTY_IMAGES}
                      onPress={() => void handlePickPropertyPhotos()}
                    >
                      <Icon
                        name="plus"
                        size={16}
                        color={propertyPhotoSlots.length >= MAX_PROPERTY_IMAGES ? '#94A3B8' : '#007A78'}
                      />
                      <Text
                        style={[
                          styles.addPhotosBtnText,
                          propertyPhotoSlots.length >= MAX_PROPERTY_IMAGES && styles.addPhotosBtnTextDisabled,
                        ]}
                      >
                        {propertyPhotoSlots.length >= MAX_PROPERTY_IMAGES
                          ? `Maximum ${MAX_PROPERTY_IMAGES} Photos Added`
                          : propertyPhotoSlots.length === 0
                          ? `Upload Photos (Max ${MAX_PROPERTY_IMAGES})`
                          : `Add More Photos (${MAX_PROPERTY_IMAGES - propertyPhotoSlots.length} left)`}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Amenities Multi-Select Grid */}
                  <Text style={styles.formSectionLabel}>
                    AMENITIES & LIFESTYLE ({form.amenities?.length || 0} SELECTED)
                  </Text>
                  <View style={styles.amenitiesToggleGrid}>
                    {AVAILABLE_AMENITIES.map(amenity => {
                      const isSelected = form.amenities?.includes(amenity);
                      return (
                        <TouchableOpacity
                          key={amenity}
                          style={[
                            styles.amenityToggleChip,
                            isSelected && styles.amenityToggleChipSelected,
                          ]}
                          activeOpacity={0.7}
                          onPress={() => toggleAmenity(amenity)}
                        >
                          <Text
                            style={[
                              styles.amenityToggleText,
                              isSelected && styles.amenityToggleTextSelected,
                            ]}
                          >
                            {isSelected ? '✓ ' : '+ '}
                            {amenity}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </KeyboardAwareScrollView>

            {/* Bottom Actions Row */}
            <View style={styles.formBtnRow}>
              {FORM_TABS.findIndex(t => t.key === activeFormTab) > 0 ? (
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.7}
                  onPress={() => {
                    const idx = FORM_TABS.findIndex(t => t.key === activeFormTab);
                    if (idx > 0) setActiveFormTab(FORM_TABS[idx - 1].key);
                  }}
                >
                  <Text style={styles.cancelBtnText}>← Back</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.7}
                  onPress={() => setIsFormModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              )}

              {FORM_TABS.findIndex(t => t.key === activeFormTab) < FORM_TABS.length - 1 && (
                <TouchableOpacity
                  style={styles.nextStepBtn}
                  activeOpacity={0.8}
                  onPress={handleNextStep}
                  accessibilityRole="button"
                  accessibilityLabel="Next"
                >
                  <Text style={styles.nextStepBtnText}>Next →</Text>
                </TouchableOpacity>
              )}

              <Button
                title={isEditing ? 'Save Changes' : 'List Property'}
                onPress={handleSubmitForm}
                loading={isSubmitting}
                disabled={!isAllRequiredValid}
                accessibilityLabel={isEditing ? 'Save Changes' : 'List Property'}
                style={{ flex: 1, marginLeft: 8 }}
              />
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
  titleWithBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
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

  /* Search & Filter Row */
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

  /* Unified Table Row Styling */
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
  propertyThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    marginRight: 12,
    backgroundColor: '#F1F5F9',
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
    marginBottom: 3,
  },
  cardBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  planMiniBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  planMiniBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.4,
  },
  priceHighlightText: {
    fontSize: 12.5,
    color: '#007A78',
    fontWeight: '700',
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
    fontSize: 10,
    fontWeight: '700',
  },
  chevronWrapper: {
    padding: 2,
  },

  /* Empty & Loading States */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
    paddingHorizontal: 24,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    color: '#64748B',
    lineHeight: 18,
  },
  loadingText: {
    fontSize: 13,
    marginTop: spacing.sm,
    color: '#64748B',
  },

  /* Floating Action Button */
  floatingActionButton: {
    position: 'absolute',
    bottom: 22,
    right: 18,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007A78',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    shadowColor: '#007A78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    gap: 8,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  /* Modal Base Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Edit & Create Modal Card */
  editModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    maxHeight: '92%',
  },

  /* Step / Category Tabs */
  tabBarContainer: {
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
  },
  tabsScrollContent: {
    gap: 8,
  },
  stepTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepTabPillActive: {
    backgroundColor: '#007A78',
    borderColor: '#007A78',
  },
  stepTabPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  stepTabPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  stepTabRequiredStar: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EF4444',
  },
  stepTabRequiredStarActive: {
    color: '#FEF08A',
  },

  formSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 4,
  },
  chipsPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  filterChipSmall: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipSmallSelected: {
    backgroundColor: '#132B45',
    borderColor: '#132B45',
  },
  filterChipSmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipSmallTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* Counter Chips (Bedrooms, Bathrooms, Balconies) */
  counterChip: {
    width: 44,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterChipSelected: {
    backgroundColor: '#007A78',
    borderColor: '#007A78',
  },
  counterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  counterChipTextSelected: {
    color: '#FFFFFF',
  },

  formRowTwoCol: {
    flexDirection: 'row',
  },

  pricePreviewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 14,
    marginTop: -8,
    gap: 6,
  },
  pricePreviewLabel: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '500',
  },
  pricePreviewVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#047857',
  },

  /* Amenities Toggle Grid */
  photoUploadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 8,
  },
  photoUploadHint: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  photoUploadCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  photoStripContent: {
    gap: 10,
    paddingVertical: 2,
  },
  photoThumbWrap: {
    width: 96,
    height: 96,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  photoThumbImg: {
    width: '100%',
    height: '100%',
  },
  coverPhotoBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: '#007A78',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  coverPhotoBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  makeCoverBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  makeCoverBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(220, 38, 38, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoEmptyText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    paddingVertical: 6,
  },
  addPhotosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#007A78',
    backgroundColor: '#F0FDFA',
  },
  addPhotosBtnDisabled: {
    borderColor: '#CBD5E1',
    backgroundColor: '#F1F5F9',
  },
  addPhotosBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#007A78',
  },
  addPhotosBtnTextDisabled: {
    color: '#94A3B8',
  },
  amenitiesToggleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  amenityToggleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  amenityToggleChipSelected: {
    backgroundColor: '#E6F7F2',
    borderColor: '#007A78',
  },
  amenityToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  amenityToggleTextSelected: {
    color: '#007A78',
    fontWeight: '700',
  },

  statusToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statusToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusToggleBtnActive: {
    backgroundColor: '#E6F7F2',
    borderColor: '#007A78',
  },
  statusToggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  statusToggleBtnTextActive: {
    color: '#007A78',
    fontWeight: '700',
  },
  formBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  nextStepBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#0F172A',
  },
  nextStepBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nextStepBtnDisabled: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
    opacity: 0.5,
  },
  nextStepBtnTextDisabled: {
    color: '#94A3B8',
  },
});

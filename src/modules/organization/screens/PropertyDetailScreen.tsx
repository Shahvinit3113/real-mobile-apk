import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Linking,
  BackHandler,
  Animated,
  StatusBar,
  Platform,
} from 'react-native';
import { Swal } from '../../../components/common/SwalModal';
import { IPropertyItem } from '../../properties/interfaces/property.interface';
import { Icon } from '../../../components/common/Icon';
import { resolveApiFileUrl } from '../../../config';
import { sharePropertyListing } from '../../../utils/propertyShare';

interface PropertyDetailScreenProps {
  property: IPropertyItem;
  onBack: () => void;
  onEdit: (property: IPropertyItem) => void;
  onDelete: (property: IPropertyItem) => void;
}

const COVER_HEIGHT = 270;

function formatPriceINR(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '₹0';
  const val = Number(amount);
  if (val >= 10000000) {
    const cr = val / 10000000;
    return `₹${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  if (val >= 100000) {
    const lk = val / 100000;
    return `₹${lk % 1 === 0 ? lk.toFixed(0) : lk.toFixed(2)} L`;
  }
  return `₹${val.toLocaleString('en-IN')}`;
}

type PropertyTab = 'specs' | 'financial' | 'location' | 'amenities' | 'owner';

export const PropertyDetailScreen: React.FC<PropertyDetailScreenProps> = ({
  property,
  onBack,
  onEdit,
  onDelete,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [activeTab, setActiveTab] = useState<PropertyTab>('specs');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);

  const galleryUrls = useMemo(() => {
    const urls: string[] = [];
    const pushUrl = (raw?: string | null) => {
      const resolved = resolveApiFileUrl(raw);
      if (resolved && !urls.includes(resolved)) {
        urls.push(resolved);
      }
    };
    pushUrl(property.coverImageUrl);
    if (Array.isArray(property.images)) {
      property.images.forEach(img => pushUrl(typeof img === 'string' ? img : img?.url));
    }
    return urls;
  }, [property.coverImageUrl, property.images]);

  useEffect(() => {
    setSelectedPhotoIdx(0);
  }, [property.uid]);

  useEffect(() => {
    galleryUrls.slice(0, 5).forEach(url => {
      if (url && /^https?:\/\//i.test(url)) {
        Image.prefetch(url).catch(() => {});
      }
    });
  }, [galleryUrls]);

  const activeCoverUrl = galleryUrls[selectedPhotoIdx] || galleryUrls[0] || '';

  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const onBackPress = () => {
      onBack();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [onBack]);

  const getStatusColor = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'available') return { bg: '#E6F7F2', text: '#00875A' };
    if (s === 'under_offer') return { bg: '#FEF3C7', text: '#D97706' };
    if (s === 'sold') return { bg: '#F1F5F9', text: '#64748B' };
    if (s === 'reserved') return { bg: '#E0F2FE', text: '#0284C7' };
    return { bg: '#F1F5F9', text: '#64748B' };
  };

  const statusStyle = getStatusColor(property.status);

  // Phone dialer
  const handleCallOwner = () => {
    if (!property.ownerPhone) {
      Swal.alert('No Phone', 'No contact phone number is available for this owner.');
      return;
    }
    Linking.openURL(`tel:${property.ownerPhone}`).catch(err => {
      console.error('Failed to open dialer:', err);
    });
  };

  // Email client
  const handleEmailOwner = () => {
    if (!property.ownerEmail) {
      Swal.alert('No Email', 'No contact email address is available for this owner.');
      return;
    }
    Linking.openURL(`mailto:${property.ownerEmail}?subject=Inquiry on ${encodeURIComponent(property.title)}`).catch(
      err => {
        console.error('Failed to open email:', err);
      }
    );
  };

  // Google Maps navigation
  const handleOpenMaps = () => {
    const query = encodeURIComponent(
      [property.addressLine1, property.locality, property.city, property.state, property.pincode]
        .filter(Boolean)
        .join(', ') || property.city || 'India'
    );
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
  };

  // Share property (up to 5 photos + formatted details, excluding owner details)
  const handleShareProperty = async () => {
    if (isSharing) return;
    try {
      setIsSharing(true);
      await sharePropertyListing(property, galleryUrls);
    } catch (err: any) {
      if (err?.code === 'E_SHARE_IMAGES_UNAVAILABLE') {
        Swal.alert(
          'Property Images Unavailable',
          `${err?.message || 'Could not load property images for sharing.'}\n\nShare property text details without photos?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Share Text Only',
              onPress: () => {
                sharePropertyListing(property, []).catch(fallbackErr => {
                  Swal.alert(
                    'Share Failed',
                    fallbackErr?.message || 'Unable to share property right now.'
                  );
                });
              },
            },
          ]
        );
        return;
      }
      Swal.alert('Share Failed', err?.message || 'Unable to share property right now.');
    } finally {
      setIsSharing(false);
    }
  };

  // ── Parallax & Header Animations ──
  const coverTranslateY = scrollY.interpolate({
    inputRange: [-COVER_HEIGHT, 0, COVER_HEIGHT],
    outputRange: [COVER_HEIGHT * 0.5, 0, -COVER_HEIGHT * 0.55],
    extrapolate: 'clamp',
  });

  const coverScale = scrollY.interpolate({
    inputRange: [-COVER_HEIGHT, 0],
    outputRange: [1.8, 1],
    extrapolateRight: 'clamp',
  });

  const coverOpacity = scrollY.interpolate({
    inputRange: [0, COVER_HEIGHT * 0.85],
    outputRange: [1, 0.2],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* ── 1. Fixed Top Header (Does not scroll, permanently fixed at top) ── */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.headerBackBtn}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back to properties"
        >
          <Icon name="chevron-left" size={20} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerScreenTitle}>Property Details</Text>
        </View>

        <View style={styles.headerRightActions}>
          <TouchableOpacity
            onPress={() => void handleShareProperty()}
            style={styles.headerCircleBtn}
            activeOpacity={0.7}
            disabled={isSharing}
            accessibilityRole="button"
            accessibilityLabel="Share property"
          >
            {isSharing ? (
              <ActivityIndicator size="small" color="#0D9488" />
            ) : (
              <Icon name="share" size={18} color="#0D9488" />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsMenuOpen(prev => !prev)}
            style={styles.headerCircleBtn}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="More options"
          >
            <Icon name="dots-vertical" size={18} color="#0F172A" />
          </TouchableOpacity>
        </View>

        {/* ── Dropdown Menu (Edit / Delete) ── */}
        {isMenuOpen && (
          <>
            <TouchableOpacity
              style={styles.menuBackdrop}
              activeOpacity={1}
              onPress={() => setIsMenuOpen(false)}
            />
            <View style={styles.dropdownMenu}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsMenuOpen(false);
                  onEdit(property);
                }}
              >
                <Icon name="edit" size={16} color="#0D9488" />
                <Text style={styles.menuItemText}>Edit Property</Text>
              </TouchableOpacity>

              <View style={styles.menuDivider} />

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.7}
                onPress={() => {
                  setIsMenuOpen(false);
                  onDelete(property);
                }}
              >
                <Icon name="trash" size={16} color="#DC2626" />
                <Text style={[styles.menuItemText, { color: '#DC2626' }]}>Delete Property</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* ── 2. Scrollable Body (Parallax Cover + Content Sheet) ── */}
      <View style={styles.scrollAreaWrap}>
        {/* Parallax Sinking Cover Image */}
        <Animated.View
          style={[
            styles.coverContainer,
            {
              transform: [{ translateY: coverTranslateY }, { scale: coverScale }],
              opacity: coverOpacity,
            },
          ]}
          pointerEvents="none"
        >
          {activeCoverUrl ? (
            <Image
              source={{ uri: activeCoverUrl }}
              style={styles.coverImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.coverPlaceholder}>
              <View style={styles.placeholderIconRing}>
                <Icon name="building" size={44} color="#007A78" />
              </View>
              <Text style={styles.heroPlaceholderCode}>
                {property.propertyCode || 'PROPERTY'}
              </Text>
            </View>
          )}
          {/* Soft gradient overlay for high contrast on real photos only */}
          {activeCoverUrl ? <View style={styles.coverGradientOverlay} /> : null}
        </Animated.View>

        {/* Single Unified Scroll Area */}
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={styles.mainScrollContent}
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
        >
        {/* Spacer that covers the image area with top photo counter & centered carousel controls */}
        <View style={styles.coverSpacer}>
          {galleryUrls.length > 1 ? (
            <View style={styles.coverTopRow}>
              <View style={styles.photoCounterBadge}>
                <Text style={styles.photoCounterBadgeText}>
                  {selectedPhotoIdx + 1} / {galleryUrls.length}
                </Text>
              </View>
            </View>
          ) : null}

          {galleryUrls.length > 1 ? (
            <View style={styles.carouselControlsRow}>
              <TouchableOpacity
                style={styles.carouselArrowBtn}
                activeOpacity={0.8}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Previous photo"
                onPress={() =>
                  setSelectedPhotoIdx(
                    prev => (prev - 1 + galleryUrls.length) % galleryUrls.length
                  )
                }
              >
                <Icon name="chevron-left" size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.carouselArrowBtn}
                activeOpacity={0.8}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Next photo"
                onPress={() =>
                  setSelectedPhotoIdx(prev => (prev + 1) % galleryUrls.length)
                }
              >
                <Icon name="chevron-right" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Details Sheet: slides smoothly over the sinking cover image */}
        <View style={styles.sheetContainer}>
          {/* Main Title & Price Card */}
          <View style={styles.titleCard}>
            <Text style={styles.propertyTitle}>{property.title}</Text>

            <View style={styles.locationRow}>
              <Icon name="pin" size={15} color="#0D9488" />
              <Text style={styles.locationText} numberOfLines={2}>
                {property.locality ? `${property.locality}, ` : ''}
                {property.city}
                {property.state ? `, ${property.state}` : ''}
                {property.pincode ? ` - ${property.pincode}` : ''}
              </Text>
            </View>

            <View style={styles.propertyBadgesRow}>
              {property.propertyCode ? (
                <View style={styles.codeBadge}>
                  <Text style={styles.codeBadgeText}>{property.propertyCode}</Text>
                </View>
              ) : null}

              <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                <Text style={[styles.statusBadgeText, { color: statusStyle.text }]}>
                  {(property.status || 'available').replace('_', ' ').toUpperCase()}
                </Text>
              </View>

              <View style={styles.listingTypeBadge}>
                <Text style={styles.listingTypeBadgeText}>
                  {(property.listingType || 'sale').toUpperCase()}
                </Text>
              </View>

              {property.propertySubType ? (
                <View style={styles.subTypeBadge}>
                  <Text style={styles.subTypeBadgeText}>
                    {property.propertySubType.toUpperCase()}
                  </Text>
                </View>
              ) : null}

              {property.isFeatured ? (
                <View style={styles.featuredBadge}>
                  <Text style={styles.featuredBadgeText}>FEATURED</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.priceContainer}>
              <View>
                <Text style={styles.priceLabel}>ASKING PRICE</Text>
                <Text style={styles.priceValue}>{formatPriceINR(property.price)}</Text>
              </View>

              <View style={styles.priceExtraCol}>
                <View style={styles.negotiablePill}>
                  <Text style={styles.negotiablePillText}>
                    {property.priceNegotiable ? 'Negotiable' : 'Fixed Price'}
                  </Text>
                </View>
                {property.carpetArea && property.carpetArea > 0 ? (
                  <Text style={styles.pricePerSqftText}>
                    ₹{Math.round(property.price / property.carpetArea).toLocaleString('en-IN')} / sq.ft
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* ── Category Tabs: Specs, Financials, Location, Amenities, Owner & Legal ── */}
          <View style={styles.tabBarScrollWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabBarScrollContent}
            >
              {[
                { key: 'specs' as PropertyTab, label: 'Specs', icon: 'building' as const },
                { key: 'financial' as PropertyTab, label: 'Financials', icon: 'deals' as const },
                { key: 'location' as PropertyTab, label: 'Location', icon: 'pin' as const },
                { key: 'amenities' as PropertyTab, label: 'Amenities', icon: 'check' as const },
                { key: 'owner' as PropertyTab, label: 'Owner & Legal', icon: 'user' as const },
              ].map(tab => {
                const isActive = activeTab === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.tabButton, isActive && styles.tabButtonActive]}
                    onPress={() => setActiveTab(tab.key)}
                    activeOpacity={0.7}
                  >
                    <Icon
                      name={tab.icon}
                      size={15}
                      color={isActive ? '#FFFFFF' : '#64748B'}
                    />
                    <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* ── Active Tab Content (Seamlessly rendered in main scroll flow) ── */}

          {/* ── TAB 1: SPECIFICATIONS ── */}
          {activeTab === 'specs' && (
            <View>
              {/* Quick Highlights Grid */}
              <View style={styles.metricsGrid}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{property.bhk || '—'}</Text>
                  <Text style={styles.metricLabel}>Rooms (BHK)</Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>
                    {property.carpetArea ? `${property.carpetArea} sq.ft` : '—'}
                  </Text>
                  <Text style={styles.metricLabel}>Carpet Area</Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>
                    {property.floorNumber !== null && property.floorNumber !== undefined
                      ? `${property.floorNumber}${property.totalFloors ? ` of ${property.totalFloors}` : ''}`
                      : '—'}
                  </Text>
                  <Text style={styles.metricLabel}>Floor Elevation</Text>
                </View>
                <View style={styles.metricItem}>
                  <Text style={styles.metricVal}>{property.facing || '—'}</Text>
                  <Text style={styles.metricLabel}>Facing</Text>
                </View>
              </View>

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Icon name="building" size={18} color="#0D9488" />
                  <Text style={styles.sectionHeaderTitle}>SPECIFICATIONS & SIZING</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Project / Society</Text>
                  <Text style={styles.infoVal}>{property.projectName || property.title}</Text>
                </View>
                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Room Layout</Text>
                  <Text style={styles.infoVal}>
                    {property.bedrooms ?? 0} Beds · {property.bathrooms ?? 0} Baths · {property.balconies ?? 0} Balconies
                  </Text>
                </View>
                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Carpet Area</Text>
                  <Text style={styles.infoVal}>
                    {property.carpetArea ? `${property.carpetArea} sq.ft` : 'N/A'}
                  </Text>
                </View>
                {property.superBuiltupArea ? (
                  <>
                    <View style={styles.divider} />
                    <View style={styles.infoRow}>
                      <Text style={styles.infoKey}>Super Built-up Area</Text>
                      <Text style={styles.infoVal}>{property.superBuiltupArea} sq.ft</Text>
                    </View>
                  </>
                ) : null}
                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Furnishing Status</Text>
                  <Text style={styles.infoVal}>
                    {(property.furnishingStatus || 'Not Specified').replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Possession Status</Text>
                  <Text style={styles.infoVal}>
                    {(property.possessionStatus || 'Not Specified').replace('_', ' ').toUpperCase()}
                  </Text>
                </View>

                {property.possessionDate ? (
                  <>
                    <View style={styles.divider} />
                    <View style={styles.infoRow}>
                      <Text style={styles.infoKey}>Possession Date</Text>
                      <Text style={styles.infoVal}>{property.possessionDate}</Text>
                    </View>
                  </>
                ) : null}

                {property.parkingSpaces !== undefined ? (
                  <>
                    <View style={styles.divider} />
                    <View style={styles.infoRow}>
                      <Text style={styles.infoKey}>Dedicated Parking</Text>
                      <Text style={styles.infoVal}>
                        {property.parkingSpaces === 0
                          ? 'No Dedicated Parking'
                          : `${property.parkingSpaces} Parking Slot${property.parkingSpaces > 1 ? 's' : ''}`}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>

              {property.description ? (
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeaderRow}>
                    <Icon name="sparkle" size={18} color="#0D9488" />
                    <Text style={styles.sectionHeaderTitle}>OVERVIEW & HIGHLIGHTS</Text>
                  </View>
                  <Text style={styles.descriptionText}>{property.description}</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* ── TAB 2: FINANCIALS ── */}
          {activeTab === 'financial' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Icon name="deals" size={18} color="#0D9488" />
                <Text style={styles.sectionHeaderTitle}>FINANCIALS & CHARGES</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>Asking Price</Text>
                <Text style={[styles.infoVal, { color: '#0F766E', fontWeight: '700' }]}>
                  {formatPriceINR(property.price)}
                </Text>
              </View>
              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>Price Negotiability</Text>
                <Text style={styles.infoVal}>
                  {property.priceNegotiable ? 'Negotiable' : 'Fixed Price'}
                </Text>
              </View>

              {property.maintenanceCharges ? (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Maintenance Charges</Text>
                    <Text style={styles.infoVal}>
                      ₹{Number(property.maintenanceCharges).toLocaleString('en-IN')}/mo
                    </Text>
                  </View>
                </>
              ) : null}

              {property.bookingTokenAmount ? (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Booking Token Amount</Text>
                    <Text style={styles.infoVal}>
                      ₹{Number(property.bookingTokenAmount).toLocaleString('en-IN')}
                    </Text>
                  </View>
                </>
              ) : null}

              {property.securityDeposit ? (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Security Deposit</Text>
                    <Text style={styles.infoVal}>
                      ₹{Number(property.securityDeposit).toLocaleString('en-IN')}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>
          )}

          {/* ── TAB 3: LOCATION ── */}
          {activeTab === 'location' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Icon name="pin" size={18} color="#0D9488" />
                <Text style={styles.sectionHeaderTitle}>LOCATION & ADDRESS</Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>Locality & City</Text>
                <Text style={styles.infoVal}>
                  {property.locality}, {property.city}
                </Text>
              </View>
              <View style={styles.divider} />

              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>State & Pincode</Text>
                <Text style={styles.infoVal}>
                  {property.state}
                  {property.pincode ? ` - ${property.pincode}` : ''}
                </Text>
              </View>

              {property.addressLine1 ? (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Street Address</Text>
                    <Text style={styles.infoVal}>{property.addressLine1}</Text>
                  </View>
                </>
              ) : null}

              <TouchableOpacity
                style={styles.openMapBtn}
                onPress={handleOpenMaps}
                activeOpacity={0.7}
              >
                <Icon name="pin" size={16} color="#0D9488" />
                <Text style={styles.openMapBtnText}>View on Google Maps</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── TAB 4: AMENITIES ── */}
          {activeTab === 'amenities' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Icon name="check" size={18} color="#0D9488" />
                <Text style={styles.sectionHeaderTitle}>
                  AMENITIES & FEATURES ({Array.isArray(property.amenities) ? property.amenities.length : 0})
                </Text>
              </View>

              {Array.isArray(property.amenities) && property.amenities.length > 0 ? (
                <View style={styles.amenitiesWrap}>
                  {property.amenities.map(a => (
                    <View key={a} style={styles.amenityChip}>
                      <Text style={styles.amenityChipCheck}>✓</Text>
                      <Text style={styles.amenityChipText}>{a}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyNoticeText}>No specific amenities listed for this property.</Text>
              )}
            </View>
          )}

          {/* ── TAB 5: OWNER & LEGAL ── */}
          {activeTab === 'owner' && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Icon name="user" size={18} color="#0D9488" />
                <Text style={styles.sectionHeaderTitle}>CUSTOMER / OWNER & LEGAL</Text>
              </View>

              <View style={styles.ownerHeaderRow}>
                <View style={styles.ownerAvatar}>
                  <Text style={styles.ownerAvatarText}>
                    {(property.ownerName || 'O').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ownerNameText}>
                    {property.ownerName || 'Direct Agency Listing'}
                  </Text>
                  <Text style={styles.ownerRoleSubtext}>Property Owner / Seller</Text>
                </View>
              </View>

              {property.ownerPhone ? (
                <TouchableOpacity
                  style={styles.contactActionRow}
                  onPress={handleCallOwner}
                  activeOpacity={0.7}
                >
                  <View style={styles.contactIconCircle}>
                    <Icon name="phone" size={16} color="#0D9488" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactActionLabel}>Owner Phone</Text>
                    <Text style={styles.contactActionValue}>{property.ownerPhone}</Text>
                  </View>
                  <Text style={styles.callBadge}>Tap to Call</Text>
                </TouchableOpacity>
              ) : null}

              {property.ownerEmail ? (
                <TouchableOpacity
                  style={styles.contactActionRow}
                  onPress={handleEmailOwner}
                  activeOpacity={0.7}
                >
                  <View style={[styles.contactIconCircle, { backgroundColor: '#EFF6FF' }]}>
                    <Icon name="briefcase" size={16} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactActionLabel}>Owner Email</Text>
                    <Text style={styles.contactActionValue}>{property.ownerEmail}</Text>
                  </View>
                  <Text style={[styles.callBadge, { backgroundColor: '#EFF6FF', color: '#2563EB' }]}>
                    Tap to Email
                  </Text>
                </TouchableOpacity>
              ) : null}

              <View style={styles.divider} />
              <View style={styles.infoRow}>
                <Text style={styles.infoKey}>Legal Ownership</Text>
                <Text style={styles.infoVal}>
                  {(property.ownershipType || 'freehold').toUpperCase()}
                </Text>
              </View>

              {property.reraNumber ? (
                <>
                  <View style={styles.divider} />
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>RERA Registration</Text>
                    <Text style={[styles.infoVal, { color: '#0369A1', fontWeight: '600' }]}>
                      {property.reraNumber}
                    </Text>
                  </View>
                </>
              ) : null}
            </View>
          )}

          <View style={{ height: 40 }} />
        </View>
      </Animated.ScrollView>
    </View>
  </View>
);
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  /* ── 1. Top Header (Fixed at top, does not scroll) ── */
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    zIndex: 50,
  },
  headerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerScreenTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  /* ── Scroll Area Below Fixed Header ── */
  scrollAreaWrap: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },

  /* ── Parallax Cover Image Background ── */
  coverContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: COVER_HEIGHT,
    zIndex: 0,
    elevation: 0,
    backgroundColor: '#0F172A',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0FDFA',
  },
  placeholderIconRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroPlaceholderCode: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#007A78',
    letterSpacing: 1.2,
  },
  coverGradientOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.32)',
  },

  /* ── Dropdown Menu ── */
  menuBackdrop: {
    position: 'absolute',
    top: -100,
    bottom: -1000,
    left: -100,
    right: -100,
    zIndex: 120,
    elevation: 35,
  },
  dropdownMenu: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 95 : 56,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 6,
    width: 170,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 40,
    zIndex: 130,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuItemText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 2,
  },

  /* ── 3. Scroll Content & Spacer ── */
  mainScrollContent: {
    paddingBottom: 40,
  },
  coverSpacer: {
    height: COVER_HEIGHT - 32,
    justifyContent: 'center',
    paddingHorizontal: 16,
    position: 'relative',
  },
  coverTopRow: {
    position: 'absolute',
    top: 12,
    right: 16,
    zIndex: 26,
  },
  carouselControlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 25,
  },
  carouselArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  propertyBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  codeBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  codeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  listingTypeBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  listingTypeBadgeText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  subTypeBadge: {
    backgroundColor: '#007A78',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  subTypeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  featuredBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  featuredBadgeText: {
    color: '#B45309',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  photoCounterBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  photoCounterBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },

  /* ── 4. Sliding Sheet Container ── */
  sheetContainer: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    zIndex: 25,
  },

  /* ── Title Card ── */
  titleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 14,
  },
  propertyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    lineHeight: 26,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  locationText: {
    fontSize: 13,
    color: '#64748B',
    marginLeft: 6,
    flex: 1,
  },
  priceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  priceLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  priceValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0D9488',
  },
  priceExtraCol: {
    alignItems: 'flex-end',
  },
  negotiablePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 4,
  },
  negotiablePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  pricePerSqftText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
  },

  /* ── Category Tab Bar ── */
  tabBarScrollWrap: {
    marginBottom: 14,
  },
  tabBarScrollContent: {
    gap: 8,
    paddingVertical: 2,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabButtonActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  tabButtonText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  /* ── Specifications Cards ── */
  metricsGrid: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
    textAlign: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginLeft: 8,
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  infoKey: {
    fontSize: 13,
    color: '#64748B',
    flex: 1,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 8,
  },

  /* ── Owner / Customer ── */
  ownerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  ownerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  ownerAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ownerNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  ownerRoleSubtext: {
    fontSize: 12,
    color: '#64748B',
  },
  contactActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  contactIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  contactActionLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  contactActionValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  callBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D9488',
    backgroundColor: '#E6FFFA',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },

  /* ── Amenities ── */
  amenitiesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  amenityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  amenityChipCheck: {
    color: '#0D9488',
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
  },
  amenityChipText: {
    color: '#134E4A',
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyNoticeText: {
    fontSize: 13,
    color: '#94A3B8',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 12,
  },
  descriptionText: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
  },

  /* ── Location Map Action ── */
  openMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 10,
  },
  openMapBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D9488',
  },
});

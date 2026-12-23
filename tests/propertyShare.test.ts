import { NativeModules, Platform } from 'react-native';
import { API_ORIGIN } from '../src/config';
import { IPropertyItem } from '../src/modules/properties/interfaces/property.interface';
import {
  formatPropertyShareMessage,
  getShareablePropertyImageUrls,
  sharePropertyListing,
} from '../src/utils/propertyShare';

const sampleProperty: IPropertyItem = {
  uid: 'prop-1',
  tenantUid: 'tenant-1',
  propertyCode: 'PROP-1009',
  title: 'Sea View Luxury 3BHK',
  description: 'Spacious sea-facing home near metro station.',
  listingType: 'sale',
  propertyCategory: 'residential',
  propertySubType: 'apartment',
  bhk: '3 BHK',
  bedrooms: 3,
  bathrooms: 3,
  balconies: 2,
  carpetArea: 1450,
  superBuiltupArea: 1850,
  plotArea: null,
  areaUnit: 'sq.ft',
  floorNumber: 9,
  totalFloors: 20,
  facing: 'East',
  furnishingStatus: 'semi_furnished',
  possessionStatus: 'ready_to_move',
  possessionDate: null,
  price: 24500000,
  pricePerSqft: null,
  priceNegotiable: true,
  maintenanceCharges: 8500,
  bookingTokenAmount: null,
  securityDeposit: null,
  projectName: 'Ocean Crest',
  addressLine1: 'Carter Road',
  addressLine2: null,
  locality: 'Bandra West',
  city: 'Mumbai',
  state: 'Maharashtra',
  pincode: '400050',
  latitude: null,
  longitude: null,
  amenities: ['Lift / Elevator', '24x7 Security', 'Covered Parking'],
  parkingSpaces: 2,
  coverImageUrl: '/public/uploads/properties/prop-1/images/1.jpg',
  images: [
    { url: '/public/uploads/properties/prop-1/images/1.jpg', sortOrder: 0 },
    { url: '/public/uploads/properties/prop-1/images/2.jpg', sortOrder: 1 },
    { url: '/public/uploads/properties/prop-1/images/3.jpg', sortOrder: 2 },
    { url: '/public/uploads/properties/prop-1/images/4.jpg', sortOrder: 3 },
    { url: '/public/uploads/properties/prop-1/images/5.jpg', sortOrder: 4 },
    { url: '/public/uploads/properties/prop-1/images/6.jpg', sortOrder: 5 },
  ],
  floorPlanUrls: [],
  brochureUrl: null,
  videoTourUrl: null,
  ownerName: 'SECRET OWNER RAJESH',
  ownerPhone: '9999988888',
  ownerEmail: 'secret.owner@example.com',
  reraNumber: 'P51900001234',
  ownershipType: 'freehold',
  assignedAgentUid: null,
  assignedAgentName: null,
  status: 'available',
  isFeatured: true,
  isVerified: true,
  viewsCount: 0,
  inquiriesCount: 0,
  visitsCount: 0,
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

describe('propertyShare', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    delete NativeModules.PropertyShareModule;
    jest.restoreAllMocks();
  });

  test('formats basic details and strictly excludes owner details', () => {
    const msg = formatPropertyShareMessage(sampleProperty);

    expect(msg).toContain('Sea View Luxury 3BHK (PROP-1009)');
    expect(msg).toContain('₹2.45 Cr (Negotiable)');
    expect(msg).toContain('Bandra West, Mumbai, Maharashtra');
    expect(msg).toContain('3 BHK • 3 Bed • 3 Bath');
    expect(msg).toContain('1450 sq.ft (Carpet)');
    expect(msg).toContain('Lift / Elevator');
    expect(msg).toContain('Spacious sea-facing home near metro station.');

    // Owner details must never appear
    expect(msg).not.toContain('SECRET OWNER RAJESH');
    expect(msg).not.toContain('9999988888');
    expect(msg).not.toContain('secret.owner@example.com');
  });

  test('collects at most 5 unique resolved image URLs and invokes native PropertyShareModule', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const shareProperty = jest.fn().mockResolvedValue(5);
    NativeModules.PropertyShareModule = { shareProperty };

    const urls = getShareablePropertyImageUrls(sampleProperty);
    expect(urls).toHaveLength(5);
    expect(urls[0]).toBe(`${API_ORIGIN}/public/uploads/properties/prop-1/images/1.jpg`);

    const count = await sharePropertyListing(sampleProperty);
    expect(count).toBe(5);
    expect(shareProperty).toHaveBeenCalledWith(
      expect.not.stringContaining('SECRET OWNER RAJESH'),
      urls,
      'Sea View Luxury 3BHK'
    );
  });

  test('respects explicit empty image list when falling back to text-only share', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const shareProperty = jest.fn().mockResolvedValue(0);
    NativeModules.PropertyShareModule = { shareProperty };

    const count = await sharePropertyListing(sampleProperty, []);
    expect(count).toBe(0);
    expect(shareProperty).toHaveBeenCalledWith(
      expect.stringContaining('Sea View Luxury 3BHK'),
      [],
      'Sea View Luxury 3BHK'
    );
  });

  test('throws on Android if PropertyShareModule is missing when property has images', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    delete NativeModules.PropertyShareModule;

    await expect(sharePropertyListing(sampleProperty)).rejects.toThrow(
      /Native photo sharing is unavailable/i
    );
  });
});

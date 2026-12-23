import { PickedUploadFile } from '../../../utils/mediaPicker';

export interface IPropertyItem {
  uid: string;
  tenantUid: string;
  propertyCode: string;
  
  title: string;
  description: string | null;
  listingType: 'sale' | 'rent' | 'lease' | string;
  propertyCategory: 'residential' | 'commercial' | 'plot' | 'industrial' | string;
  propertySubType: string;
  
  bhk: string | null;
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  carpetArea: number | null;
  superBuiltupArea: number | null;
  plotArea: number | null;
  areaUnit: string;
  floorNumber: number | null;
  totalFloors: number | null;
  facing: string | null;
  furnishingStatus: string;
  possessionStatus: string;
  possessionDate: string | null;

  price: number;
  pricePerSqft: number | null;
  priceNegotiable: boolean;
  maintenanceCharges: number | null;
  bookingTokenAmount: number | null;
  securityDeposit: number | null;

  projectName: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  locality: string;
  city: string;
  state: string;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;

  amenities: string[];
  parkingSpaces: number;

  coverImageUrl: string | null;
  images: Array<{ url: string; caption?: string; sortOrder?: number }>;
  floorPlanUrls: string[];
  brochureUrl: string | null;
  videoTourUrl: string | null;

  ownerName: string | null;
  ownerPhone: string | null;
  ownerEmail: string | null;
  reraNumber: string | null;
  ownershipType: string;

  assignedAgentUid: string | null;
  assignedAgentName: string | null;

  status: 'available' | 'under_offer' | 'reserved' | 'sold' | 'rented' | string;
  isFeatured: boolean;
  isVerified: boolean;
  viewsCount: number;
  inquiriesCount: number;
  visitsCount: number;

  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICreatePropertyPayload {
  title: string;
  description?: string;
  listingType?: string;
  propertyCategory?: string;
  propertySubType?: string;
  bhk?: string;
  bedrooms?: number;
  bathrooms?: number;
  balconies?: number;
  carpetArea?: number;
  superBuiltupArea?: number;
  plotArea?: number;
  areaUnit?: string;
  floorNumber?: number;
  totalFloors?: number;
  facing?: string;
  furnishingStatus?: string;
  possessionStatus?: string;
  possessionDate?: string;
  price: number;
  pricePerSqft?: number;
  priceNegotiable?: boolean;
  maintenanceCharges?: number;
  bookingTokenAmount?: number;
  securityDeposit?: number;
  projectName?: string;
  addressLine1?: string;
  locality: string;
  city: string;
  state: string;
  pincode?: string;
  amenities?: string[];
  parkingSpaces?: number;
  coverImageUrl?: string;
  images?: Array<{ url: string; caption?: string; sortOrder?: number }>;
  existingImages?: string[];
  newImages?: PickedUploadFile[];
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  reraNumber?: string;
  ownershipType?: string;
  status?: string;
  isFeatured?: boolean;
  assignedAgentUid?: string;
  assignedAgentName?: string;
}

export interface IUpdatePropertyPayload extends Partial<ICreatePropertyPayload> {
  isActive?: number;
}

export interface IPropertyListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  listingType?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  bhk?: string;
}

export interface IPropertyStats {
  total: number;
  available: number;
  underOffer: number;
  sold: number;
  totalInventoryValue: number;
}

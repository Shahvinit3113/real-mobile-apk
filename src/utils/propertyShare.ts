import { NativeModules, Platform, Share } from 'react-native';
import { resolveApiFileUrl } from '../config';
import { IPropertyItem } from '../modules/properties/interfaces/property.interface';

interface NativePropertyShareModule {
  shareProperty(text: string, imageUrls: string[], title?: string): Promise<number>;
}

function getNativePropertyShareModule(): NativePropertyShareModule | undefined {
  return NativeModules.PropertyShareModule as NativePropertyShareModule | undefined;
}

function formatPriceLabel(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return '';
  const val = Number(amount);
  if (val <= 0) return '';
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

function formatReadableLabel(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .trim()
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

/**
 * Formats basic property details into a clean shareable text message.
 * Strictly excludes all owner details (ownerName, ownerPhone, ownerEmail, etc.).
 */
export function formatPropertyShareMessage(property: IPropertyItem): string {
  const lines: string[] = [];

  const headerTitle = property.propertyCode
    ? `${property.title} (${property.propertyCode})`
    : property.title;
  lines.push(`*${headerTitle}*`);

  const listingText = property.listingType
    ? `For ${formatReadableLabel(property.listingType)}`
    : '';
  const typeText = [
    formatReadableLabel(property.propertyCategory),
    formatReadableLabel(property.propertySubType),
  ]
    .filter(Boolean)
    .join(' ');
  const subtitle = [listingText, typeText].filter(Boolean).join(' • ');
  if (subtitle) {
    lines.push(subtitle);
  }

  lines.push('');

  const priceStr = formatPriceLabel(property.price);
  if (priceStr) {
    lines.push(`Price: ${priceStr}${property.priceNegotiable ? ' (Negotiable)' : ''}`);
  }

  const locationParts = [
    property.projectName,
    property.locality,
    property.city,
    property.state,
    property.pincode,
  ]
    .map(p => (p || '').trim())
    .filter(Boolean);
  const uniqueLocation: string[] = [];
  locationParts.forEach(part => {
    if (!uniqueLocation.includes(part)) uniqueLocation.push(part);
  });
  if (uniqueLocation.length > 0) {
    lines.push(`Location: ${uniqueLocation.join(', ')}`);
  }

  const configParts: string[] = [];
  if (property.bhk) configParts.push(property.bhk);
  if (property.bedrooms > 0) configParts.push(`${property.bedrooms} Bed`);
  if (property.bathrooms > 0) configParts.push(`${property.bathrooms} Bath`);
  if (property.balconies > 0) configParts.push(`${property.balconies} Balcony`);
  if (configParts.length > 0) {
    lines.push(`Configuration: ${configParts.join(' • ')}`);
  }

  const areaParts: string[] = [];
  const unit = property.areaUnit || 'sq.ft';
  if (property.carpetArea) areaParts.push(`${property.carpetArea} ${unit} (Carpet)`);
  if (property.superBuiltupArea) areaParts.push(`${property.superBuiltupArea} ${unit} (Built-up)`);
  if (property.plotArea) areaParts.push(`${property.plotArea} ${unit} (Plot)`);
  if (areaParts.length > 0) {
    lines.push(`Area: ${areaParts.join(' • ')}`);
  }

  const floorParts: string[] = [];
  if (property.floorNumber !== null && property.floorNumber !== undefined) {
    floorParts.push(
      property.totalFloors
        ? `Floor ${property.floorNumber} of ${property.totalFloors}`
        : `Floor ${property.floorNumber}`
    );
  }
  if (property.facing) {
    floorParts.push(`${formatReadableLabel(property.facing)} Facing`);
  }
  if (floorParts.length > 0) {
    lines.push(`Elevation: ${floorParts.join(' • ')}`);
  }

  const statusParts: string[] = [];
  if (property.furnishingStatus) {
    statusParts.push(formatReadableLabel(property.furnishingStatus));
  }
  if (property.possessionStatus) {
    statusParts.push(formatReadableLabel(property.possessionStatus));
  }
  if (statusParts.length > 0) {
    lines.push(`Status: ${statusParts.join(' • ')}`);
  }

  if (property.parkingSpaces > 0) {
    lines.push(
      `Parking: ${property.parkingSpaces} Dedicated Slot${property.parkingSpaces > 1 ? 's' : ''}`
    );
  }

  if (Array.isArray(property.amenities) && property.amenities.length > 0) {
    lines.push(`Amenities: ${property.amenities.slice(0, 8).join(', ')}`);
  }

  if (property.description && property.description.trim()) {
    lines.push('');
    lines.push(property.description.trim());
  }

  return lines.join('\n').trim();
}

export function getShareablePropertyImageUrls(property: IPropertyItem): string[] {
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
  return urls.slice(0, 5);
}

export async function sharePropertyListing(
  property: IPropertyItem,
  explicitImageUrls?: string[]
): Promise<number> {
  const message = formatPropertyShareMessage(property);
  const imageUrls = (
    explicitImageUrls !== undefined
      ? explicitImageUrls.map(u => resolveApiFileUrl(u)).filter(Boolean)
      : getShareablePropertyImageUrls(property)
  ).slice(0, 5);

  const nativeShare = getNativePropertyShareModule();
  if (Platform.OS === 'android') {
    if (nativeShare?.shareProperty) {
      return nativeShare.shareProperty(message, imageUrls, property.title);
    }
    if (imageUrls.length > 0) {
      throw new Error(
        'Native photo sharing is unavailable in this build. Please update or rebuild the app.'
      );
    }
  }

  await Share.share({
    title: property.title,
    message,
  });
  return 0;
}

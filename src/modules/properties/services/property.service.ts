import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS, resolveApiFileUrl } from '../../../config';
import {
  IPropertyItem,
  ICreatePropertyPayload,
  IUpdatePropertyPayload,
  IPropertyListQuery,
  IPropertyStats,
} from '../interfaces/property.interface';

function normalizePropertyItem(item: IPropertyItem): IPropertyItem {
  if (!item) return item;
  const normalizedImages = Array.isArray(item.images)
    ? item.images
        .map((img, idx) => {
          const rawUrl = typeof img === 'string' ? img : img?.url;
          const resolved = resolveApiFileUrl(rawUrl);
          if (!resolved) return null;
          return {
            url: resolved,
            ...(typeof img === 'object' && img?.caption ? { caption: img.caption } : {}),
            sortOrder: typeof img === 'object' && typeof img?.sortOrder === 'number' ? img.sortOrder : idx,
          };
        })
        .filter((img): img is { url: string; caption?: string; sortOrder?: number } => img !== null)
    : [];

  const resolvedCover =
    resolveApiFileUrl(item.coverImageUrl) || normalizedImages[0]?.url || null;

  return {
    ...item,
    coverImageUrl: resolvedCover,
    images: normalizedImages,
  };
}

function buildPropertyFormData(payload: ICreatePropertyPayload | IUpdatePropertyPayload): FormData {
  const formData = new FormData();
  const { newImages, existingImages, amenities, images, ...rest } = payload;

  Object.entries(rest).forEach(([key, value]) => {
    if (value === undefined || key === 'assignedAgentName') return;
    if (value === null) {
      formData.append(key, '');
      return;
    }
    if (Array.isArray(value) || typeof value === 'object') {
      formData.append(key, JSON.stringify(value));
      return;
    }
    formData.append(key, String(value));
  });

  if (amenities !== undefined) {
    formData.append('amenities', JSON.stringify(amenities || []));
  }

  if (existingImages !== undefined) {
    formData.append('existingImages', JSON.stringify(existingImages || []));
  } else if (images !== undefined) {
    formData.append('images', JSON.stringify(images || []));
  }

  if (Array.isArray(newImages) && newImages.length > 0) {
    newImages.slice(0, 5).forEach(file => {
      formData.append('images', {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as any);
    });
  }

  return formData;
}

class PropertyService {
  async listProperties(query: IPropertyListQuery = {}): Promise<{
    data: IPropertyItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const response = await apiClient.post<IPropertyItem[]>(ENDPOINTS.PROPERTIES.LIST, query);

    const rawItems: IPropertyItem[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray((response as any)?.data?.data)
      ? (response as any).data.data
      : Array.isArray(response as any)
      ? (response as any)
      : [];

    const items = rawItems.map(normalizePropertyItem);

    const meta = (response as any)?.meta || (response.data as any)?.meta || {
      total: items.length,
      page: 1,
      limit: 100,
      totalPages: 1,
    };

    return {
      data: items,
      meta,
    };
  }

  async getProperty(uid: string): Promise<IPropertyItem> {
    const response = await apiClient.get<{ property: IPropertyItem }>(
      `${ENDPOINTS.PROPERTIES.BASE}/${uid}`
    );
    const property = (response.data as any)?.property || (response.data as any);
    return normalizePropertyItem(property);
  }

  async createProperty(payload: ICreatePropertyPayload): Promise<IPropertyItem> {
    const body = buildPropertyFormData(payload);
    const response = await apiClient.post<{ property: IPropertyItem }>(
      ENDPOINTS.PROPERTIES.BASE,
      body
    );
    const property = (response.data as any)?.property || (response.data as any);
    return normalizePropertyItem(property);
  }

  async updateProperty(uid: string, payload: IUpdatePropertyPayload): Promise<IPropertyItem> {
    const body = buildPropertyFormData(payload);
    const response = await apiClient.put<{ property: IPropertyItem }>(
      `${ENDPOINTS.PROPERTIES.BASE}/${uid}`,
      body
    );
    const property = (response.data as any)?.property || (response.data as any);
    return normalizePropertyItem(property);
  }

  async deletePropertyImage(uid: string, imageUrl: string): Promise<IPropertyItem> {
    const response = await apiClient.delete<{ property: IPropertyItem }>(
      `${ENDPOINTS.PROPERTIES.BASE}/${uid}/images`,
      { params: { link: imageUrl } }
    );
    const property = (response.data as any)?.property || (response.data as any);
    return normalizePropertyItem(property);
  }

  async deleteProperty(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.PROPERTIES.BASE}/${uid}`);
  }

  async getStats(): Promise<IPropertyStats> {
    const response = await apiClient.get<any>(ENDPOINTS.PROPERTIES.STATS);
    const body = response.data;
    return (
      body?.data?.stats ||
      body?.stats ||
      body?.data || {
        total: 0,
        available: 0,
        underOffer: 0,
        sold: 0,
        totalInventoryValue: 0,
      }
    );
  }
}

export const propertyService = new PropertyService();

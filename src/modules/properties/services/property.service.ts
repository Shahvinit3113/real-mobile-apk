import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IPropertyItem,
  ICreatePropertyPayload,
  IUpdatePropertyPayload,
  IPropertyListQuery,
  IPropertyStats,
} from '../interfaces/property.interface';

class PropertyService {
  async listProperties(query: IPropertyListQuery = {}): Promise<{
    data: IPropertyItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const response = await apiClient.post<IPropertyItem[]>(ENDPOINTS.PROPERTIES.LIST, query);

    const items: IPropertyItem[] = Array.isArray(response.data)
      ? response.data
      : Array.isArray((response as any)?.data?.data)
      ? (response as any).data.data
      : Array.isArray(response as any)
      ? (response as any)
      : [];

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
    return (response.data as any)?.property || (response.data as any);
  }

  async createProperty(payload: ICreatePropertyPayload): Promise<IPropertyItem> {
    const response = await apiClient.post<{ property: IPropertyItem }>(
      ENDPOINTS.PROPERTIES.BASE,
      payload
    );
    return (response.data as any)?.property || (response.data as any);
  }

  async updateProperty(uid: string, payload: IUpdatePropertyPayload): Promise<IPropertyItem> {
    const response = await apiClient.put<{ property: IPropertyItem }>(
      `${ENDPOINTS.PROPERTIES.BASE}/${uid}`,
      payload
    );
    return (response.data as any)?.property || (response.data as any);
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

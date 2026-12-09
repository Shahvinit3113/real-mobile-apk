import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IItem,
  IItemListQuery,
  ICreateItemPayload,
  IUpdateItemPayload,
} from '../interfaces/item.interface';

class ItemService {
  async listItems(query: IItemListQuery = {}): Promise<{
    data: IItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const response = await apiClient.post<IItem[]>(`${ENDPOINTS.ITEMS.BASE}/list`, {
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      search: query.search,
      status: query.status ?? 'active',
    });

    return {
      data: Array.isArray(response.data) ? response.data : [],
      meta: (response as any).meta || { total: 0, page: 1, limit: 50, totalPages: 1 },
    };
  }

  async getAllItems(status?: 'active' | 'deleted' | 'all'): Promise<IItem[]> {
    const qs = status ? `?status=${status}` : '';
    const response = await apiClient.get<IItem[]>(`${ENDPOINTS.ITEMS.BASE}/all${qs}`);
    return Array.isArray(response.data) ? response.data : [];
  }

  async createItem(payload: ICreateItemPayload): Promise<IItem> {
    const response = await apiClient.post<{ item: IItem }>(ENDPOINTS.ITEMS.BASE, payload);
    return (response.data as any)?.item || (response.data as any);
  }

  async updateItem(uid: string, payload: IUpdateItemPayload): Promise<IItem> {
    const response = await apiClient.put<{ item: IItem }>(
      `${ENDPOINTS.ITEMS.BASE}/${uid}`,
      payload
    );
    return (response.data as any)?.item || (response.data as any);
  }

  async deleteItem(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.ITEMS.BASE}/${uid}`);
  }

  async restoreItem(uid: string): Promise<IItem> {
    const response = await apiClient.put<{ item: IItem }>(
      `${ENDPOINTS.ITEMS.BASE}/${uid}/restore`,
      {}
    );
    return (response.data as any)?.item || (response.data as any);
  }
}

export const itemService = new ItemService();

import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';

export interface IAdminUserItem {
  uid: string;
  tenantUid: string;
  roleUid: string;
  roleName?: string;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  lastLogin: string | null;
  isActive: number;
  isDeleted: number;
  createdAt: string;
}

export interface IUpdateUserPayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  roleUid?: string;
  isActive?: number;
  tenantUid?: string;
}

class AdminUsersService {
  async listUsers(params: {
    tenantUid?: string;
    page?: number;
    limit?: number;
    search?: string;
    status?: 'active' | 'deleted' | 'all';
  }): Promise<{
    data: IAdminUserItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const response = await apiClient.post<{
      data: IAdminUserItem[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>(`${ENDPOINTS.USERS.BASE}/list`, {
      page: params.page || 1,
      limit: params.limit || 50,
      search: params.search,
      status: params.status || 'active',
      tenantUid: params.tenantUid,
    });

    return {
      data: (response.data as any) || [],
      meta: (response as any).meta || { total: 0, page: 1, limit: 50, totalPages: 1 },
    };
  }

  async updateUser(uid: string, payload: IUpdateUserPayload): Promise<IAdminUserItem> {
    const response = await apiClient.put<{ user: IAdminUserItem }>(
      `${ENDPOINTS.USERS.BASE}/${uid}`,
      payload
    );
    return (response.data as any)?.user || (response.data as any);
  }

  async createUser(payload: {
    firstName: string;
    lastName?: string;
    email: string;
    password: string;
    phone?: string;
    roleUid: string;
    tenantUid?: string;
  }): Promise<IAdminUserItem> {
    const response = await apiClient.post<{ user: IAdminUserItem }>(
      ENDPOINTS.USERS.BASE,
      payload
    );
    return (response.data as any)?.user || (response.data as any);
  }

  async deleteUser(uid: string, tenantUid?: string): Promise<void> {
    const url = `${ENDPOINTS.USERS.BASE}/${uid}${tenantUid ? `?tenantUid=${tenantUid}` : ''}`;
    await apiClient.delete(url);
  }
}

export const adminUsersService = new AdminUsersService();

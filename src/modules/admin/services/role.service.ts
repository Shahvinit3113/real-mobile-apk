import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IRoleItem,
  IRoleMenuPermissionItem,
  ICreateRolePayload,
  IUpdateRolePayload,
  IRoleListQuery,
} from '../interfaces/role.interface';

class RoleService {
  async listRoles(query: IRoleListQuery = {}): Promise<IRoleItem[]> {
    const response = await apiClient.post<IRoleItem[]>(
      `${ENDPOINTS.ROLES.BASE}/list`,
      {
        page: query.page || 1,
        limit: query.limit || 50,
        search: query.search || undefined,
        status: query.status || 'active',
      }
    );
    if (Array.isArray(response.data)) {
      return response.data;
    }
    if (Array.isArray((response as any)?.data?.data)) {
      return (response as any).data.data;
    }
    return [];
  }

  async getAllRoles(status: 'active' | 'deleted' | 'all' = 'active'): Promise<IRoleItem[]> {
    const response = await apiClient.get<IRoleItem[]>(
      `${ENDPOINTS.ROLES.BASE}/all?status=${status}`
    );
    if (Array.isArray(response.data)) {
      return response.data;
    }
    if (Array.isArray((response as any)?.data?.data)) {
      return (response as any).data.data;
    }
    return [];
  }

  async getRole(uid: string): Promise<IRoleItem> {
    const response = await apiClient.get<{ role: IRoleItem }>(
      `${ENDPOINTS.ROLES.BASE}/${uid}`
    );
    return response.data?.role || (response.data as any);
  }

  async createRole(payload: ICreateRolePayload): Promise<IRoleItem> {
    const response = await apiClient.post<{ role: IRoleItem }>(
      ENDPOINTS.ROLES.BASE,
      payload
    );
    return response.data?.role || (response.data as any);
  }

  async updateRole(uid: string, payload: IUpdateRolePayload): Promise<IRoleItem> {
    const response = await apiClient.put<{ role: IRoleItem }>(
      `${ENDPOINTS.ROLES.BASE}/${uid}`,
      payload
    );
    return response.data?.role || (response.data as any);
  }

  async deleteRole(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.ROLES.BASE}/${uid}`);
  }

  async restoreRole(uid: string): Promise<void> {
    await apiClient.put(`${ENDPOINTS.ROLES.BASE}/${uid}/restore`);
  }

  async getRolePermissions(uid: string): Promise<IRoleMenuPermissionItem[]> {
    const response = await apiClient.get<IRoleMenuPermissionItem[]>(
      `${ENDPOINTS.ROLES.BASE}/${uid}/permissions`
    );
    return Array.isArray(response.data) ? response.data : [];
  }

  async updateRolePermissions(
    uid: string,
    permissions: Array<{
      menuUid: string;
      canView: number;
      canCreate: number;
      canEdit: number;
      canDelete: number;
    }>
  ): Promise<void> {
    await apiClient.put(`${ENDPOINTS.ROLES.BASE}/${uid}/permissions`, {
      permissions,
    });
  }

  async getAllMenus(): Promise<any[]> {
    const response = await apiClient.get<any[]>(
      `${ENDPOINTS.ROLES.BASE}/menus`
    );
    return Array.isArray(response.data) ? response.data : [];
  }
}

export const roleService = new RoleService();

export interface IRoleItem {
  uid: string;
  name: string;
  description: string | null;
  isSystem: number;
  isActive: number;
  isDeleted: number;
  createdAt: string;
  usersCount: number;
}

export interface IRoleMenuPermissionItem {
  menuUid: string;
  menuName: string;
  menuCode: string;
  menuRoute: string | null;
  menuIcon: string | null;
  isMore: number;
  isOrganization: number;
  sortOrder: number;
  canView: number;
  canCreate: number;
  canEdit: number;
  canDelete: number;
}

export interface ICreateRolePayload {
  name: string;
  description?: string;
}

export interface IUpdateRolePayload {
  name?: string;
  description?: string;
  isActive?: number;
}

export interface IRoleListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'deleted' | 'all';
}

export interface IRoleListResponse {
  success: boolean;
  message: string;
  data: IRoleItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

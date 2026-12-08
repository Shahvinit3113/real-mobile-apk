export interface IUser {
  id: number;
  uid: string;
  tenant_uid: string;
  role_uid: string;
  role_name?: string;
  first_name: string;
  last_name: string | null;
  email: string;
  phone: string | null;
  last_login: string | Date | null;
  is_active: number;
  is_deleted: number;
  created_at: string | Date;
  updated_at: string | Date;
  created_by: string | null;
  updated_by: string | null;
  deleted_by: string | null;
}

export interface IUserSafe {
  uid: string;
  tenantUid: string;
  tenantName?: string | undefined;
  tenantMaxUsers?: number | undefined;
  tenantPlanCode?: string | undefined;
  tenantPlanName?: string | undefined;
  isAdminTenant?: number | undefined;
  roleUid: string;
  roleName?: string | undefined;
  firstName: string;
  lastName: string | null;
  email: string;
  phone: string | null;
  lastLogin: string | Date | null;
  isActive: number;
}

export interface IUserSession {
  id: number;
  uid: string;
  user_uid: string;
  refresh_token_hash: string;
  ip_address: string | null;
  user_agent: string | null;
  is_revoked: number;
  expires_at: string | Date;
  created_at: string | Date;
}

export interface ITokenPayload {
  userUid: string;
  tenantUid: string;
  roleUid: string;
  sessionUid: string;
}

export interface IMenuPermissionItem {
  menu_uid: string;
  name: string;
  code: string;
  route: string | null;
  icon?: string | null;
  sort_order?: number;
  is_more?: number;
  is_organization?: number;
  isOrganization?: number;
  can_view: number;
  can_create: number;
  can_edit: number;
  can_delete: number;
}

export interface ILoginResponse {
  user: IUserSafe;
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  menus?: IMenuPermissionItem[];
}

export interface IRefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface IAuthState {
  user: IUserSafe | null;
  accessToken: string | null;
  refreshToken: string | null;
  permissions: IMenuPermissionItem[];
  isAuthenticated: boolean;
  isLoading: boolean;
}

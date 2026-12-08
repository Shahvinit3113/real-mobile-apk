import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  ILoginResponse,
  IRefreshTokenResponse,
  IUserSafe,
  IMenuPermissionItem,
} from '../interfaces/auth.interface';
import { LoginDto, ChangePasswordDto } from '../dto/auth.dto';

export class AuthService {
  async login(credentials: LoginDto): Promise<ILoginResponse> {
    const response = await apiClient.post<ILoginResponse>(
      ENDPOINTS.AUTH.LOGIN,
      credentials,
      { requiresAuth: false }
    );
    return response.data;
  }

  async refreshToken(refreshToken: string): Promise<IRefreshTokenResponse> {
    const response = await apiClient.post<IRefreshTokenResponse>(
      ENDPOINTS.AUTH.REFRESH_TOKEN,
      { refreshToken },
      { requiresAuth: false }
    );
    return response.data;
  }

  async logout(refreshToken?: string): Promise<void> {
    await apiClient.post(ENDPOINTS.AUTH.LOGOUT, { refreshToken }, { requiresAuth: true });
  }

  async getMe(): Promise<IUserSafe> {
    const response = await apiClient.get<IUserSafe>(ENDPOINTS.AUTH.ME, { requiresAuth: true });
    return response.data;
  }

  async getPermissions(): Promise<IMenuPermissionItem[]> {
    const response = await apiClient.get<IMenuPermissionItem[]>(
      ENDPOINTS.AUTH.PERMISSIONS,
      { requiresAuth: true }
    );
    return response.data;
  }

  async changePassword(dto: ChangePasswordDto): Promise<void> {
    await apiClient.put(ENDPOINTS.AUTH.CHANGE_PASSWORD, dto, { requiresAuth: true });
  }
}

export const authService = new AuthService();

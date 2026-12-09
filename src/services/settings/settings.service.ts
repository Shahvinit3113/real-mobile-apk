import { apiClient } from '../api/apiClient';
import { ENDPOINTS } from '../../config';

export type TenantSettingsMap = Record<string, any>;

class SettingsService {
  async getSettings(): Promise<TenantSettingsMap> {
    const res = await apiClient.get<TenantSettingsMap>(ENDPOINTS.SETTINGS.BASE);
    return res.data ?? {};
  }

  async updateSettings(payload: TenantSettingsMap): Promise<TenantSettingsMap> {
    const res = await apiClient.put<TenantSettingsMap>(ENDPOINTS.SETTINGS.BASE, payload);
    return res.data ?? {};
  }
}

export const settingsService = new SettingsService();

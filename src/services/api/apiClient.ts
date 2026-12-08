import { ENV, ENDPOINTS } from '../../config';
import { IApiResponse, IApiError } from '../../types/api.interface';
import { storageService } from '../storage/storage.service';

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
  params?: Record<string, any>;
}

class ApiClient {
  private baseURL: string = ENV.API_BASE_URL;
  private onUnauthorizedCallback: (() => void) | null = null;

  setOnUnauthorized(callback: () => void) {
    this.onUnauthorizedCallback = callback;
  }

  private notifyUnauthorized() {
    if (this.onUnauthorizedCallback) {
      this.onUnauthorizedCallback();
    }
  }

  setBaseURL(url: string) {
    this.baseURL = url;
  }

  private async getAuthToken(): Promise<string | null> {
    return storageService.getItem('@auth_access_token');
  }

  private async getRefreshToken(): Promise<string | null> {
    return storageService.getItem('@auth_refresh_token');
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<IApiResponse<T>> {
    const { requiresAuth = true, headers = {}, params, ...rest } = options;

    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(headers as Record<string, string>),
    };

    if (requiresAuth) {
      const token = await this.getAuthToken();
      if (token) {
        requestHeaders.Authorization = `Bearer ${token}`;
      }
    }

    let url = `${this.baseURL}${endpoint}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes('?') ? '&' : '?') + queryString;
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ENV.TIMEOUT);

    try {
      const response = await fetch(url, {
        ...rest,
        headers: requestHeaders,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const json = await response.json().catch(() => null);

      if (!response.ok) {
        // Handle token expiration / 401 retry
        if (response.status === 401 && requiresAuth) {
          const refreshed = await this.tryRefreshToken();
          if (refreshed) {
            return this.request<T>(endpoint, { ...options, requiresAuth: true });
          } else {
            this.notifyUnauthorized();
          }
        }

        const error: IApiError = {
          success: false,
          message: json?.message || `Request failed with status ${response.status}`,
          statusCode: response.status,
          errors: json?.errors,
        };
        throw error;
      }

      return json as IApiResponse<T>;
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.statusCode) {
        throw err;
      }
      throw {
        success: false,
        message: err.name === 'AbortError' ? 'Request timed out' : err.message || 'Network error',
      } as IApiError;
    }
  }

  private refreshPromise: Promise<boolean> | null = null;

  private async tryRefreshToken(): Promise<boolean> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const refreshToken = await this.getRefreshToken();
        if (!refreshToken) return false;

        const response = await fetch(`${this.baseURL}${ENDPOINTS.AUTH.REFRESH_TOKEN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            await storageService.removeItem('@auth_access_token');
            await storageService.removeItem('@auth_refresh_token');
          }
          this.notifyUnauthorized();
          return false;
        }

        const data = await response.json();
        if (data?.data?.accessToken) {
          await storageService.setItem('@auth_access_token', data.data.accessToken);
          if (data.data.refreshToken) {
            await storageService.setItem('@auth_refresh_token', data.data.refreshToken);
          }
          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  get<T>(endpoint: string, options?: RequestOptions) {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  post<T>(endpoint: string, body?: any, options?: RequestOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: any, options?: RequestOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: any, options?: RequestOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string, options?: RequestOptions) {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();

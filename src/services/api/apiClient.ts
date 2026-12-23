import { ENV, ENDPOINTS } from '../../config';
import { IApiResponse, IApiError } from '../../types/api.interface';
import { storageService } from '../storage/storage.service';

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
  params?: Record<string, any>;
  /** Number of retries on transient 5xx / timeout / network errors (default: 2 for GET, 0 for mutations) */
  retries?: number;
  /** Cache TTL in milliseconds for GET requests (0 disables caching) */
  cacheTtlMs?: number;
}

const DEFAULT_CACHE_ENDPOINTS = [
  ENDPOINTS.AUTH.ME,
  ENDPOINTS.AUTH.PERMISSIONS,
  ENDPOINTS.LEADS.BASE,
  ENDPOINTS.LEADS.LIST,
  ENDPOINTS.PROPERTIES.BASE,
  ENDPOINTS.PROPERTIES.LIST,
];
const DEFAULT_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const CACHE_PREFIX = '@api_cache:';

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

  private getDefaultCacheTtl(endpoint: string, method: string): number {
    if (method !== 'GET') return 0;
    const matches = DEFAULT_CACHE_ENDPOINTS.some(prefix => endpoint.startsWith(prefix));
    return matches ? DEFAULT_CACHE_TTL_MS : 0;
  }

  private async getCachedResponse<T>(cacheKey: string): Promise<{ data: IApiResponse<T>; timestamp: number } | null> {
    try {
      const raw = await storageService.getItem(cacheKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private async setCachedResponse<T>(cacheKey: string, data: IApiResponse<T>): Promise<void> {
    try {
      await storageService.setItem(cacheKey, JSON.stringify({ data, timestamp: Date.now() }));
    } catch {
      // Ignore storage errors
    }
  }

  private isTransientError(err: any): boolean {
    if (!err) return false;
    if (typeof err.statusCode === 'number') {
      return err.statusCode >= 500 && err.statusCode < 600;
    }
    return true; // Network error or AbortError (timeout)
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async request<T>(endpoint: string, options: RequestOptions = {}): Promise<IApiResponse<T>> {
    const {
      requiresAuth = true,
      headers = {},
      params,
      retries,
      cacheTtlMs,
      ...rest
    } = options;

    const method = (rest.method || 'GET').toUpperCase();
    const maxRetries = retries ?? (method === 'GET' ? 2 : 0);
    const effectiveCacheTtl = cacheTtlMs ?? this.getDefaultCacheTtl(endpoint, method);

    const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;
    const requestHeaders: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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

    const cacheKey = `${CACHE_PREFIX}${url}`;

    // Return fresh cached response immediately for GET requests
    if (method === 'GET' && effectiveCacheTtl > 0) {
      const cached = await this.getCachedResponse<T>(cacheKey);
      if (cached && Date.now() - cached.timestamp < effectiveCacheTtl) {
        return cached.data;
      }
    }

    let lastError: IApiError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        const backoffMs = 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
        await this.delay(backoffMs);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ENV.TIMEOUT);

      try {
        const response = await fetch(url, {
          ...rest,
          method,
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

          if (this.isTransientError(error) && attempt < maxRetries) {
            lastError = error;
            continue;
          }
          throw error;
        }

        const result = json as IApiResponse<T>;
        if (method === 'GET' && effectiveCacheTtl > 0) {
          await this.setCachedResponse(cacheKey, result);
        }
        return result;
      } catch (err: any) {
        clearTimeout(timeoutId);
        const apiError: IApiError = err.statusCode
          ? err
          : {
              success: false,
              message: err.name === 'AbortError' ? 'Request timed out' : err.message || 'Network error',
            };

        if (this.isTransientError(apiError) && attempt < maxRetries) {
          lastError = apiError;
          continue;
        }
        lastError = apiError;
        break;
      }
    }

    // Offline / poor-network fallback: return stale cached data if available for GET
    if (method === 'GET' && effectiveCacheTtl > 0) {
      const stale = await this.getCachedResponse<T>(cacheKey);
      if (stale) {
        return stale.data;
      }
    }

    throw lastError!;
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
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: any, options?: RequestOptions) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(endpoint: string, body?: any, options?: RequestOptions) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string, options?: RequestOptions) {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();

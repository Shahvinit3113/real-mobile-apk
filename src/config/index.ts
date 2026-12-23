const LIVE_API_BASE_URL = 'https://broker-api-kmo7.onrender.com/api/v1';

// Centralized App Brand & Metadata Constants
export const APP_CONFIG = {
  NAME: 'EstateFlow',
  TAGLINE: 'Real Estate CRM & Operations',
  VERSION: '1.0.0',
  DEFAULT_PLAN: 'Professional plan',
} as const;

export const ENV = {
  // Always use live Render API
  API_BASE_URL: LIVE_API_BASE_URL,
  TIMEOUT: 60000,
  APP_ENV: __DEV__ ? 'development' : 'production',
  APP_NAME: APP_CONFIG.NAME,
};

export const API_ORIGIN = ENV.API_BASE_URL.replace(/\/+$/, '').replace(/\/api\/v1$/i, '');

/**
 * Resolves a backend file path or URL centrally.
 * - Preserves external / CDN / S3 / production URLs returned by the backend.
 * - Rewrites loopback (`localhost`, `127.0.0.1`, `10.0.2.2`) origins to active `API_ORIGIN`.
 * - Resolves relative storage keys or `/public/uploads/...` paths against `API_ORIGIN`.
 */
export function resolveApiFileUrl(value: unknown): string {
  const url = typeof value === 'string' ? value.trim() : '';
  if (!url) return '';
  if (/^https?:\/\/(?:localhost|127\.0\.0\.1|10\.0\.2\.2|\[::1\])(?::\d+)?(?=\/|$)/i.test(url)) {
    return url.replace(
      /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.0\.2\.2|\[::1\])(?::\d+)?/i,
      API_ORIGIN
    );
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
    if (
      API_ORIGIN.startsWith('https://') &&
      url.toLowerCase().startsWith(`http://${API_ORIGIN.slice('https://'.length).toLowerCase()}`)
    ) {
      return `https://${url.slice('http://'.length)}`;
    }
    return url;
  }
  if (url.startsWith('//')) return `${API_ORIGIN.split(':')[0]}:${url}`;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  if (/^public\//i.test(url)) return `${API_ORIGIN}/${url}`;
  return `${API_ORIGIN}/public/uploads/${url.replace(/^\/+/, '')}`;
}

export const ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REFRESH_TOKEN: '/auth/refresh-token',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    PERMISSIONS: '/auth/permissions',
    CHANGE_PASSWORD: '/auth/change-password',
  },
  USERS: {
    BASE: '/users',
  },
  ORGANIZATIONS: {
    BASE: '/organizations',
    LIST: '/organizations/list',
    PLANS: '/organizations/plans',
  },
  ROLES: {
    BASE: '/roles',
  },
  ITEMS: {
    BASE: '/items',
  },
  PROPERTIES: {
    BASE: '/properties',
    LIST: '/properties/list',
    STATS: '/properties/stats',
  },
  LEADS: {
    BASE: '/leads',
    LIST: '/leads/list',
    STATS: '/leads/stats',
  },
  VISITS: {
    BASE: '/visits',
  },
  FOLLOW_UPS: {
    BASE: '/follow-ups',
  },
  DEALS: {
    BASE: '/deals',
  },
  CONTACTS: {
    BASE: '/contacts',
  },
  REPORTS: {
    PLATFORM: '/reports/platform',
    AGENCY: '/reports/agency',
  },
  SETTINGS: {
    BASE: '/settings',
  },
  NOTIFICATIONS: {
    BASE: '/notifications',
    DEVICE_TOKEN: '/notifications/device-token',
    READ_ALL: '/notifications/read-all',
    TEST_PUSH: '/notifications/test-push',
  },
  UPLOADS: {
    BASE: '/uploads',
  },
};

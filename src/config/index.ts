const DEFAULT_LOCAL_HOST = 'localhost';
const LIVE_API_BASE_URL = 'https://broker-api-kmo7.onrender.com/api/v1';

// Centralized App Brand & Metadata Constants
export const APP_CONFIG = {
  NAME: 'EstateFlow',
  TAGLINE: 'Real Estate CRM & Operations',
  VERSION: '1.0.0',
  DEFAULT_PLAN: 'Professional plan',
} as const;

export const ENV = {
  // Use local API in __DEV__ (with `adb reverse tcp:5000 tcp:5000`) and live Render API in release builds
  API_BASE_URL: __DEV__ ? `http://${DEFAULT_LOCAL_HOST}:5000/api/v1` : LIVE_API_BASE_URL,
  TIMEOUT: 20000,
  APP_ENV: __DEV__ ? 'development' : 'production',
  APP_NAME: APP_CONFIG.NAME,
};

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
};

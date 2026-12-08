import { IMenuPermissionItem } from '../../auth/interfaces/auth.interface';

export interface IMenuDisplayItem {
  code: string;
  name: string;
  icon: string;
  route: string;
  isMore: number;
  subtitle?: string;
  sortOrder: number;
}

export const DEFAULT_PRIMARY_MENUS: IMenuDisplayItem[] = [
  {
    code: 'HOME',
    name: 'Home',
    icon: 'home',
    route: '/home',
    isMore: 0,
    sortOrder: 1,
  },
  {
    code: 'PROPERTIES',
    name: 'Properties',
    icon: 'properties',
    route: '/properties',
    isMore: 0,
    sortOrder: 2,
  },
  {
    code: 'LEADS',
    name: 'Leads',
    icon: 'leads',
    route: '/leads',
    isMore: 0,
    sortOrder: 3,
  },
  {
    code: 'VISITS',
    name: 'Visits',
    icon: 'visits',
    route: '/visits',
    isMore: 0,
    sortOrder: 4,
  },
  {
    code: 'FOLLOW_UPS',
    name: 'Follow-ups',
    icon: 'follow-ups',
    route: '/follow-ups',
    isMore: 0,
    sortOrder: 5,
  },
];

export const DEFAULT_MORE_MENUS: IMenuDisplayItem[] = [
  {
    code: 'DEALS_COMMISSIONS',
    name: 'Deals & commissions',
    subtitle: 'Closures, brokerage & payout tracking',
    icon: 'deals',
    route: '/deals',
    isMore: 1,
    sortOrder: 6,
  },
  {
    code: 'CONTACTS',
    name: 'Contacts',
    subtitle: 'Buyers, owners, developers & partners',
    icon: 'contacts',
    route: '/contacts',
    isMore: 1,
    sortOrder: 7,
  },
  {
    code: 'REPORTS_ANALYTICS',
    name: 'Reports & analytics',
    subtitle: 'Performance and conversion insights',
    icon: 'reports',
    route: '/reports',
    isMore: 1,
    sortOrder: 8,
  },
  {
    code: 'TEAM_MANAGEMENT',
    name: 'Team management',
    subtitle: 'Agents, brokers & team performance',
    icon: 'team',
    route: '/team',
    isMore: 1,
    sortOrder: 9,
  },
  {
    code: 'NOTIFICATIONS',
    name: 'Notifications',
    subtitle: 'Manage alerts and reminders',
    icon: 'bell',
    route: '/notifications',
    isMore: 1,
    sortOrder: 10,
  },
  {
    code: 'SETTINGS',
    name: 'Settings',
    subtitle: 'Agency, plan and preferences',
    icon: 'settings',
    route: '/settings',
    isMore: 1,
    sortOrder: 11,
  },
  {
    code: 'USERS',
    name: 'Users',
    subtitle: 'Manage team users and access',
    icon: 'users',
    route: '/users',
    isMore: 1,
    sortOrder: 12,
  },
  {
    code: 'ROLES',
    name: 'Roles',
    subtitle: 'Role-based access permissions',
    icon: 'shield',
    route: '/roles',
    isMore: 1,
    sortOrder: 13,
  },
  {
    code: 'ITEMS',
    name: 'Items',
    subtitle: 'Manage items and inventory',
    icon: 'box',
    route: '/items',
    isMore: 1,
    sortOrder: 14,
  },
];

export const MENU_METADATA: Record<string, { icon: string; subtitle?: string }> = {
  HOME: { icon: 'home' },
  ORGANIZATIONS: { icon: 'building', subtitle: 'Manage client organizations & tenants' },
  PROPERTIES: { icon: 'properties' },
  LEADS: { icon: 'leads' },
  VISITS: { icon: 'visits' },
  FOLLOW_UPS: { icon: 'follow-ups' },
  DEALS_COMMISSIONS: { icon: 'deals', subtitle: 'Closures, brokerage & payout tracking' },
  CONTACTS: { icon: 'contacts', subtitle: 'Buyers, owners, developers & partners' },
  REPORTS_ANALYTICS: { icon: 'reports', subtitle: 'Performance and conversion insights' },
  TEAM_MANAGEMENT: { icon: 'team', subtitle: 'Agents, brokers & team performance' },
  NOTIFICATIONS: { icon: 'bell', subtitle: 'Manage alerts and reminders' },
  SETTINGS: { icon: 'settings', subtitle: 'Agency, plan and preferences' },
  USERS: { icon: 'users', subtitle: 'Manage team users and access' },
  ROLES: { icon: 'shield', subtitle: 'Role-based access permissions' },
  ITEMS: { icon: 'box', subtitle: 'Manage items and inventory' },
};

/**
 * Resolves menu items from user permissions or fallback default seeds.
 */
export function getPartitionedMenus(permissions?: IMenuPermissionItem[]): {
  primaryMenus: IMenuDisplayItem[];
  moreMenus: IMenuDisplayItem[];
} {
  if (!permissions || !Array.isArray(permissions) || permissions.length === 0) {
    return {
      primaryMenus: DEFAULT_PRIMARY_MENUS,
      moreMenus: DEFAULT_MORE_MENUS,
    };
  }

  // Filter primary menus (where is_more === 0 and can_view === 1)
  const primaryFromPerms = permissions
    .filter(p => {
      const isMore = Number((p as any).is_more ?? (p as any).isMore ?? 0);
      const canView = Number((p as any).can_view ?? (p as any).canView ?? 1);
      return isMore === 0 && canView === 1;
    })
    .sort((a, b) => ((a.sort_order ?? 0) - (b.sort_order ?? 0)))
    .map(p => ({
      code: p.code,
      name: p.name,
      icon: MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
      route: p.route || '',
      isMore: 0,
      sortOrder: p.sort_order ?? 0,
    }));

  // Filter secondary menus (where is_more === 1 and can_view === 1)
  const moreFromPerms = permissions
    .filter(p => {
      const isMore = Number((p as any).is_more ?? (p as any).isMore ?? 0);
      const canView = Number((p as any).can_view ?? (p as any).canView ?? 1);
      return isMore === 1 && canView === 1;
    })
    .sort((a, b) => ((a.sort_order ?? 0) - (b.sort_order ?? 0)))
    .map(p => ({
      code: p.code,
      name: p.name,
      icon: MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
      subtitle: MENU_METADATA[p.code]?.subtitle || 'Manage section data',
      route: p.route || '',
      isMore: 1,
      sortOrder: p.sort_order ?? 0,
    }));

  return {
    primaryMenus: primaryFromPerms.length > 0 ? primaryFromPerms : DEFAULT_PRIMARY_MENUS,
    moreMenus: moreFromPerms.length > 0 ? moreFromPerms : DEFAULT_MORE_MENUS,
  };
}

import { IMenuPermissionItem, IUserSafe } from '../../auth/interfaces/auth.interface';

export interface IOrganizationMenuItem {
  code: string;
  name: string;
  icon: string;
  route: string;
  isMore: number;
  isOrganization: number;
  subtitle?: string;
  sortOrder: number;
}

export const ORGANIZATION_TEAM_USERS_MENU: IOrganizationMenuItem = {
  code: 'USERS',
  name: 'Users',
  subtitle: 'Manage agency agents, staff & seat quota',
  icon: 'users',
  route: '/users',
  isMore: 1,
  isOrganization: 1,
  sortOrder: 8.1,
};

export const ORGANIZATION_TEAM_ROLES_MENU: IOrganizationMenuItem = {
  code: 'ROLES',
  name: 'Roles',
  subtitle: 'Configure role permission tiers for your team',
  icon: 'shield',
  route: '/roles',
  isMore: 1,
  isOrganization: 1,
  sortOrder: 8.2,
};

export const ORGANIZATION_CALL_HISTORY_MENU: IOrganizationMenuItem = {
  code: 'CALL_HISTORY',
  name: 'Call History',
  subtitle: 'Recent phone calls from your inserted SIM card',
  icon: 'phone-log',
  route: '/call-history',
  isMore: 1,
  isOrganization: 1,
  sortOrder: 5.5,
};

export const ORGANIZATION_HOW_TO_USE_MENU: IOrganizationMenuItem = {
  code: 'HOW_TO_USE',
  name: 'How to Use',
  subtitle: 'Step-by-step workflow & screen guide for your access',
  icon: 'guide',
  route: '/how-to-use',
  isMore: 1,
  isOrganization: 1,
  sortOrder: 99,
};

export const ORGANIZATION_PRIMARY_MENUS: IOrganizationMenuItem[] = [
  {
    code: 'HOME',
    name: 'Home',
    icon: 'home',
    route: '/home',
    isMore: 0,
    isOrganization: 1,
    sortOrder: 1,
  },
  {
    code: 'PROPERTIES',
    name: 'Properties',
    icon: 'properties',
    route: '/properties',
    isMore: 0,
    isOrganization: 1,
    sortOrder: 2,
  },
  {
    code: 'LEADS',
    name: 'Leads',
    icon: 'leads',
    route: '/leads',
    isMore: 0,
    isOrganization: 1,
    sortOrder: 3,
  },
  {
    code: 'VISITS',
    name: 'Visits',
    icon: 'visits',
    route: '/visits',
    isMore: 0,
    isOrganization: 1,
    sortOrder: 4,
  },
  {
    code: 'FOLLOW_UPS',
    name: 'Follow-ups',
    icon: 'follow-ups',
    route: '/follow-ups',
    isMore: 0,
    isOrganization: 1,
    sortOrder: 5,
  },
];

export const ORGANIZATION_MORE_MENUS: IOrganizationMenuItem[] = [
  {
    code: 'DEALS_COMMISSIONS',
    name: 'Deals & commissions',
    subtitle: 'Closures, brokerage & payout tracking',
    icon: 'deals',
    route: '/deals',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 6,
  },
  {
    code: 'CONTACTS',
    name: 'Contacts',
    subtitle: 'Buyers, owners, developers & partners',
    icon: 'contacts',
    route: '/contacts',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 7,
  },
  {
    code: 'TEAM_MANAGEMENT',
    name: 'Team management',
    subtitle: 'Agents, brokers & team performance',
    icon: 'team',
    route: '/team',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 8,
  },
  {
    code: 'REPORTS_ANALYTICS',
    name: 'Reports & analytics',
    subtitle: 'Agency performance and conversion insights',
    icon: 'reports',
    route: '/reports',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 9,
  },
  {
    code: 'NOTIFICATIONS',
    name: 'Notifications',
    subtitle: 'Manage client alerts and reminders',
    icon: 'bell',
    route: '/notifications',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 10,
  },
  {
    code: 'SETTINGS',
    name: 'Settings',
    subtitle: 'Agency profile, RERA and commission rules',
    icon: 'settings',
    route: '/settings',
    isMore: 1,
    isOrganization: 1,
    sortOrder: 11,
  },
];

export const ORGANIZATION_MENU_METADATA: Record<string, { icon: string; subtitle?: string }> = {
  HOME: { icon: 'home' },
  PROPERTIES: { icon: 'properties', subtitle: 'Listings, units and project inventory' },
  LEADS: { icon: 'leads', subtitle: 'CRM inquiries, buyer stages and pipelines' },
  VISITS: { icon: 'visits', subtitle: 'Site visits and client showings calendar' },
  FOLLOW_UPS: { icon: 'follow-ups', subtitle: 'Pending follow-up tasks and call schedules' },
  DEALS_COMMISSIONS: { icon: 'deals', subtitle: 'Closures, brokerage & payout tracking' },
  CONTACTS: { icon: 'contacts', subtitle: 'Buyers, owners, developers & partners' },
  TEAM_MANAGEMENT: { icon: 'team', subtitle: 'Agents, brokers & team performance' },
  USERS: { icon: 'users', subtitle: 'Manage agency agents, staff & seat quota' },
  ROLES: { icon: 'shield', subtitle: 'Configure role permission tiers for your team' },
  REPORTS_ANALYTICS: { icon: 'reports', subtitle: 'Agency performance and conversion insights' },
  NOTIFICATIONS: { icon: 'bell', subtitle: 'Manage client alerts and reminders' },
  CALL_HISTORY: { icon: 'phone-log', subtitle: 'Recent phone calls from your inserted SIM card' },
  SETTINGS: { icon: 'settings', subtitle: 'Agency profile, RERA and commission rules' },
  HOW_TO_USE: { icon: 'guide', subtitle: 'Step-by-step workflow & screen guide for your access' },
};

/**
 * Filters and partitions Organization / Agency menus (isOrganization === 1).
 * USERS and ROLES menus are only added to more if the allowed limit of users is greater than 1.
 */
export function getPartitionedOrganizationMenus(
  permissions?: IMenuPermissionItem[],
  user?: IUserSafe | null
): {
  primaryMenus: IOrganizationMenuItem[];
  moreMenus: IOrganizationMenuItem[];
} {
  const allowedUserLimit = user?.tenantMaxUsers !== undefined ? Number(user.tenantMaxUsers) : 5;
  const isMultiUserAllowed = allowedUserLimit > 1;

  if (!permissions || !Array.isArray(permissions) || permissions.length === 0) {
    let defaultMore = [ORGANIZATION_CALL_HISTORY_MENU, ...ORGANIZATION_MORE_MENUS];
    if (isMultiUserAllowed) {
      const teamIdx = defaultMore.findIndex(m => m.code === 'TEAM_MANAGEMENT');
      if (teamIdx !== -1) {
        defaultMore.splice(teamIdx + 1, 0, ORGANIZATION_TEAM_USERS_MENU, ORGANIZATION_TEAM_ROLES_MENU);
      } else {
        defaultMore.push(ORGANIZATION_TEAM_USERS_MENU, ORGANIZATION_TEAM_ROLES_MENU);
      }
    }
    defaultMore.push(ORGANIZATION_HOW_TO_USE_MENU);
    return {
      primaryMenus: ORGANIZATION_PRIMARY_MENUS,
      moreMenus: defaultMore,
    };
  }

  // Filter only Organization menus (is_organization === 1 and can_view === 1)
  const orgPerms = permissions.filter(p => {
    const isOrg = Number((p as any).is_organization ?? (p as any).isOrganization ?? 1);
    const canView = Number((p as any).can_view ?? (p as any).canView ?? 1);
    return isOrg === 1 && canView === 1;
  });

  let moreMenus: IOrganizationMenuItem[] = [];
  let primaryMenus: IOrganizationMenuItem[] = [];

  if (orgPerms.length === 0) {
    primaryMenus = [...ORGANIZATION_PRIMARY_MENUS];
    moreMenus = [...ORGANIZATION_MORE_MENUS];
  } else {
    primaryMenus = orgPerms
      .filter(p => Number((p as any).is_more ?? (p as any).isMore ?? 0) === 0)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(p => ({
        code: p.code,
        name: p.name,
        icon: ORGANIZATION_MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
        route: p.route || '',
        isMore: 0,
        isOrganization: 1,
        sortOrder: p.sort_order ?? 0,
      }));

    moreMenus = orgPerms
      .filter(p => Number((p as any).is_more ?? (p as any).isMore ?? 0) === 1)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(p => ({
        code: p.code,
        name: p.name,
        icon: ORGANIZATION_MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
        subtitle: ORGANIZATION_MENU_METADATA[p.code]?.subtitle || 'Manage section data',
        route: p.route || '',
        isMore: 1,
        isOrganization: 1,
        sortOrder: p.sort_order ?? 0,
      }));
  }

  // Inject or filter USERS & ROLES based on allowed user limit > 1 and admin/team access
  const canManageTeamUsers =
    isMultiUserAllowed &&
    (user?.roleName === 'Admin' ||
      orgPerms.some(
        p => p.code === 'TEAM_MANAGEMENT' || p.code === 'USERS' || p.code === 'ROLES'
      ));

  if (canManageTeamUsers) {
    if (!moreMenus.some(m => m.code === 'USERS')) {
      const teamIdx = moreMenus.findIndex(m => m.code === 'TEAM_MANAGEMENT');
      if (teamIdx !== -1) {
        moreMenus.splice(teamIdx + 1, 0, ORGANIZATION_TEAM_USERS_MENU, ORGANIZATION_TEAM_ROLES_MENU);
      } else {
        moreMenus.push(ORGANIZATION_TEAM_USERS_MENU, ORGANIZATION_TEAM_ROLES_MENU);
      }
    }
  } else {
    moreMenus = moreMenus.filter(m => m.code !== 'USERS' && m.code !== 'ROLES');
  }

  // Include SIM Call History unless explicitly disabled by role permissions
  const callPerm = permissions.find(p => p.code === 'CALL_HISTORY');
  const isCallPermExplicitlyDenied =
    callPerm !== undefined &&
    Number((callPerm as any).can_view ?? (callPerm as any).canView ?? 1) === 0;
  if (
    !isCallPermExplicitlyDenied &&
    !primaryMenus.some(m => m.code === 'CALL_HISTORY') &&
    !moreMenus.some(m => m.code === 'CALL_HISTORY')
  ) {
    moreMenus.unshift(ORGANIZATION_CALL_HISTORY_MENU);
  }

  // Always include "How to Use" guide menu for every tenant user
  if (!moreMenus.some(m => m.code === 'HOW_TO_USE')) {
    moreMenus.push(ORGANIZATION_HOW_TO_USE_MENU);
  }

  return {
    primaryMenus: primaryMenus.length > 0 ? primaryMenus : ORGANIZATION_PRIMARY_MENUS,
    moreMenus,
  };
}

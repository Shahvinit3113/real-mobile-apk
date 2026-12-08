import { IMenuPermissionItem } from '../../auth/interfaces/auth.interface';

export interface IAdminMenuItem {
  code: string;
  name: string;
  icon: string;
  route: string;
  isMore: number;
  isOrganization: number;
  subtitle?: string;
  sortOrder: number;
}

export const ADMIN_PRIMARY_MENUS: IAdminMenuItem[] = [
  {
    code: 'HOME',
    name: 'Overview',
    icon: 'home',
    route: '/admin/overview',
    isMore: 0,
    isOrganization: 0,
    sortOrder: 1,
  },
  {
    code: 'ORGANIZATIONS',
    name: 'Organizations',
    icon: 'building',
    route: '/admin/organizations',
    isMore: 0,
    isOrganization: 0,
    sortOrder: 2,
  },
  {
    code: 'USERS',
    name: 'Platform Users',
    icon: 'users',
    route: '/admin/users',
    isMore: 0,
    isOrganization: 0,
    sortOrder: 3,
  },
];

export const ADMIN_MORE_MENUS: IAdminMenuItem[] = [
  {
    code: 'PLANS',
    name: 'Plans & Pricing',
    subtitle: 'Manage subscription tiers, seat quotas & pricing',
    icon: 'briefcase',
    route: '/admin/plans',
    isMore: 1,
    isOrganization: 0,
    sortOrder: 4,
  },
  {
    code: 'ROLES',
    name: 'Roles & Access',
    subtitle: 'System roles and permission matrices',
    icon: 'shield',
    route: '/admin/roles',
    isMore: 1,
    isOrganization: 0,
    sortOrder: 5,
  },
  {
    code: 'ITEMS',
    name: 'Items & Catalog',
    subtitle: 'Platform items and inventory catalog',
    icon: 'box',
    route: '/admin/items',
    isMore: 1,
    isOrganization: 0,
    sortOrder: 6,
  },
  {
    code: 'REPORTS_ANALYTICS',
    name: 'Platform Analytics',
    subtitle: 'Tenant growth, usage and performance',
    icon: 'reports',
    route: '/admin/reports',
    isMore: 1,
    isOrganization: 0,
    sortOrder: 7,
  },
  {
    code: 'SETTINGS',
    name: 'Platform Settings',
    subtitle: 'Multi-tenancy and global configurations',
    icon: 'settings',
    route: '/admin/settings',
    isMore: 1,
    isOrganization: 0,
    sortOrder: 8,
  },
];

export const ADMIN_MENU_METADATA: Record<string, { icon: string; subtitle?: string }> = {
  HOME: { icon: 'home', subtitle: 'Platform command center' },
  ORGANIZATIONS: { icon: 'building', subtitle: 'Manage client organizations & tenant instances' },
  USERS: { icon: 'users', subtitle: 'Manage platform operators and administrators' },
  PLANS: { icon: 'briefcase', subtitle: 'Manage subscription tiers, seat quotas & pricing' },
  ROLES: { icon: 'shield', subtitle: 'Role-based platform access permissions' },
  ITEMS: { icon: 'box', subtitle: 'Global catalog and platform inventory' },
  REPORTS_ANALYTICS: { icon: 'reports', subtitle: 'Multi-tenant growth and metrics' },
  SETTINGS: { icon: 'settings', subtitle: 'Multi-tenant engine configuration' },
};

/**
 * Filters and partitions Admin platform menus (isOrganization === 0)
 */
export function getPartitionedAdminMenus(permissions?: IMenuPermissionItem[]): {
  primaryMenus: IAdminMenuItem[];
  moreMenus: IAdminMenuItem[];
} {
  if (!permissions || !Array.isArray(permissions) || permissions.length === 0) {
    return {
      primaryMenus: ADMIN_PRIMARY_MENUS,
      moreMenus: ADMIN_MORE_MENUS,
    };
  }

  // Filter only Admin menus (is_organization === 0 and can_view === 1, excluding NOTIFICATIONS)
  const adminPerms = permissions.filter(p => {
    const isOrg = Number((p as any).is_organization ?? (p as any).isOrganization ?? 0);
    const canView = Number((p as any).can_view ?? (p as any).canView ?? 1);
    return isOrg === 0 && canView === 1 && p.code !== 'NOTIFICATIONS';
  });

  if (adminPerms.length === 0) {
    return {
      primaryMenus: ADMIN_PRIMARY_MENUS,
      moreMenus: ADMIN_MORE_MENUS,
    };
  }

  const primaryFromPerms = adminPerms
    .filter(p => Number((p as any).is_more ?? (p as any).isMore ?? 0) === 0)
    .sort((a, b) => ((a.sort_order ?? 0) - (b.sort_order ?? 0)))
    .map(p => ({
      code: p.code,
      name: p.name,
      icon: ADMIN_MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
      route: p.route || '',
      isMore: 0,
      isOrganization: 0,
      sortOrder: p.sort_order ?? 0,
    }));

  const moreFromPerms = adminPerms
    .filter(p => Number((p as any).is_more ?? (p as any).isMore ?? 0) === 1)
    .sort((a, b) => ((a.sort_order ?? 0) - (b.sort_order ?? 0)))
    .map(p => ({
      code: p.code,
      name: p.name,
      icon: ADMIN_MENU_METADATA[p.code]?.icon || (p.icon as string) || 'grid',
      subtitle: ADMIN_MENU_METADATA[p.code]?.subtitle || 'Platform configuration',
      route: p.route || '',
      isMore: 1,
      isOrganization: 0,
      sortOrder: p.sort_order ?? 0,
    }));

  // Ensure PLANS is present for Admin even if not in cached token permissions
  if (!moreFromPerms.some(m => m.code === 'PLANS')) {
    const plansItem = ADMIN_MORE_MENUS.find(m => m.code === 'PLANS');
    if (plansItem) {
      moreFromPerms.unshift({
        ...plansItem,
        subtitle: plansItem.subtitle || 'Manage subscription tiers, seat quotas & pricing',
      });
    }
  }

  return {
    primaryMenus: primaryFromPerms.length > 0 ? primaryFromPerms : ADMIN_PRIMARY_MENUS,
    moreMenus: moreFromPerms.length > 0 ? moreFromPerms : ADMIN_MORE_MENUS,
  };
}

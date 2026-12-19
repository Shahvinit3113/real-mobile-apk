import { IMenuPermissionItem, IUserSafe } from '../../auth/interfaces/auth.interface';
import { IOrganizationMenuItem } from './organizationMenu.constants';

export type GuideCategory = 'workflow' | 'operations' | 'settings';

export interface IAccessFlags {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface IAgentGuideStep {
  id: string;
  code: string;
  title: string;
  category: GuideCategory;
  categoryLabel: string;
  icon: string;
  accentColor: string;
  summary: string;
  steps: string[];
  tip: string;
  targetTab?: string;
  permissions: IAccessFlags;
}

export interface ISettingGuideItem {
  title: string;
  description: string;
  editable: boolean;
}

const DEFAULT_FULL_ACCESS: IAccessFlags = {
  canView: true,
  canCreate: true,
  canEdit: true,
  canDelete: true,
};

function getPermissionFlags(
  code: string,
  permissions?: IMenuPermissionItem[]
): IAccessFlags {
  if (!permissions || permissions.length === 0) {
    return DEFAULT_FULL_ACCESS;
  }

  const match = permissions.find(p => p.code === code);
  if (!match) {
    // Injected menus like USERS / ROLES when tenantMaxUsers > 1 inherit role admin access
    return DEFAULT_FULL_ACCESS;
  }

  return {
    canView: Number((match as any).can_view ?? (match as any).canView ?? 1) === 1,
    canCreate: Number((match as any).can_create ?? (match as any).canCreate ?? 0) === 1,
    canEdit: Number((match as any).can_edit ?? (match as any).canEdit ?? 0) === 1,
    canDelete: Number((match as any).can_delete ?? (match as any).canDelete ?? 0) === 1,
  };
}

/**
 * Builds the personalized onboarding and "How to Use" workflow for a tenant agent.
 * Only includes screens, workflows, and settings menus the user actually has access to.
 */
export function buildAgentGuideData(
  permissions: IMenuPermissionItem[] | undefined,
  primaryMenus: IOrganizationMenuItem[],
  moreMenus: IOrganizationMenuItem[],
  user?: IUserSafe | null
): {
  steps: IAgentGuideStep[];
  settingItems: ISettingGuideItem[];
  hasSettingsAccess: boolean;
  accessibleMenuCount: number;
} {
  const accessibleCodes = new Set<string>([
    ...primaryMenus.map(m => m.code),
    ...moreMenus.map(m => m.code),
  ]);
  accessibleCodes.delete('HOW_TO_USE');

  const roleName = user?.roleName || 'Agency Agent';
  const tenantName = user?.tenantName || 'your Agency Workspace';
  const planName = user?.tenantPlanName || 'Active Package Plan';
  const steps: IAgentGuideStep[] = [];

  // Step 1: Welcome & Navigation Overview (always shown for every agent)
  steps.push({
    id: 'welcome',
    code: 'WELCOME',
    title: `Welcome to ${tenantName}`,
    category: 'workflow',
    categoryLabel: 'GETTING STARTED',
    icon: 'sparkle',
    accentColor: '#0D9488',
    summary: `You are signed in as ${roleName} on the ${planName}. Only the screens and settings included in your agency's package plan and enabled for your role are shown here.`,
    steps: [
      'Use the bottom navigation bar to jump straight into your daily CRM tabs.',
      'Open the "More" tab (Agency Sections) anytime for secondary operations, your Profile, and this "How to Use" guide.',
      'Pull down on any list screen to sync fresh data from the live server.',
    ],
    tip: 'If your admin updates your role permissions or upgrades your package plan, open More → Profile and tap "Refresh Profile & Permissions".',
    targetTab: 'HOME',
    permissions: { canView: true, canCreate: false, canEdit: false, canDelete: false },
  });

  // Step 2: Home Dashboard
  if (accessibleCodes.has('HOME')) {
    const perms = getPermissionFlags('HOME', permissions);
    steps.push({
      id: 'home',
      code: 'HOME',
      title: 'Home Dashboard — Daily Command Center',
      category: 'workflow',
      categoryLabel: 'STEP 1 • DAILY START',
      icon: 'home',
      accentColor: '#0284C7',
      summary:
        'Start every morning here to review today’s scheduled site visits, overdue follow-ups, hot leads, and live inventory totals.',
      steps: [
        'Check the top KPI cards for active Properties, Leads pipeline, Today’s Visits, and Pending Follow-ups.',
        'Scroll to "Urgent Follow-ups" and "Today’s Visits" to handle priority client calls first.',
        'Tap the quick Call or WhatsApp icon on any client card to contact them in one tap.',
        'Tap any KPI card or "View All" link to jump directly to that screen.',
      ],
      tip: 'Clearing overdue follow-ups on Home first thing keeps your lead response time under 5 minutes.',
      targetTab: 'HOME',
      permissions: perms,
    });
  }

  // Step 3: Properties
  if (accessibleCodes.has('PROPERTIES')) {
    const perms = getPermissionFlags('PROPERTIES', permissions);
    const stepList = [
      'Browse available, under-offer, and sold listings with instant price, BHK, and locality badges.',
      'Use the search bar and status filter pills to match a buyer’s budget and location in seconds.',
      'Tap any property card to inspect carpet area, amenities, furnishing, and owner contact details.',
    ];
    if (perms.canCreate) {
      stepList.push('Tap "+ Add" in the header to publish a new residential or commercial property listing.');
    }
    if (perms.canEdit) {
      stepList.push('Open a property’s detail screen to update its price, availability status, or photos.');
    }
    if (!perms.canCreate && !perms.canEdit) {
      stepList.push('Your role has Read-Only inventory access so you can pitch listings accurately during client calls.');
    }

    steps.push({
      id: 'properties',
      code: 'PROPERTIES',
      title: 'Properties — Listing Inventory',
      category: 'workflow',
      categoryLabel: 'STEP 2 • INVENTORY',
      icon: 'properties',
      accentColor: '#0D9488',
      summary:
        'Your complete catalog of agency listings. Filter by availability, inspect specifications, and share unit details with buyers.',
      steps: stepList,
      tip: 'Verify property status ("Available" vs "Under Offer") before confirming a site visit with a client.',
      targetTab: 'PROPERTIES',
      permissions: perms,
    });
  }

  // Step 4: Leads
  if (accessibleCodes.has('LEADS')) {
    const perms = getPermissionFlags('LEADS', permissions);
    const stepList = [
      'Filter leads by pipeline stage: New → Contacted → Qualified → Site Visit → Negotiation → Won / Lost.',
      'Focus on "Hot" priority leads first for the highest conversion rate.',
      'Tap a lead card to view budget, preferred locality, source, and communication history.',
      'Use direct Call or WhatsApp actions from the lead card to reach out immediately.',
    ];
    if (perms.canCreate) {
      stepList.push('Tap "+ Add Lead" whenever a new buyer inquiry arrives by phone, walk-in, or referral.');
    }
    if (perms.canEdit) {
      stepList.push('Update the lead’s stage and notes right after every conversation so your pipeline stays accurate.');
    }

    steps.push({
      id: 'leads',
      code: 'LEADS',
      title: 'Leads — Buyer & Tenant Pipeline',
      category: 'workflow',
      categoryLabel: 'STEP 3 • CAPTURE & QUALIFY',
      icon: 'leads',
      accentColor: '#7C3AED',
      summary:
        'Capture inquiries, qualify buyer budgets, and move every prospect step-by-step toward a site visit and closure.',
      steps: stepList,
      tip: 'Always move a lead to "Site Visit" or schedule a follow-up before ending a qualification call.',
      targetTab: 'LEADS',
      permissions: perms,
    });
  }

  // Step 5: Site Visits
  if (accessibleCodes.has('VISITS')) {
    const perms = getPermissionFlags('VISITS', permissions);
    const stepList = [
      'Switch between Today, Upcoming, and Completed tabs to plan your field schedule.',
      'Review the client name, phone, property title, and scheduled time slot before heading out.',
    ];
    if (perms.canCreate) {
      stepList.push('Tap "+ Schedule" to book a new site visit linking a buyer lead to a specific property.');
    }
    if (perms.canEdit) {
      stepList.push('Mark a visit as Completed or Rescheduled immediately after meeting the client and log their feedback.');
    }

    steps.push({
      id: 'visits',
      code: 'VISITS',
      title: 'Site Visits — Property Showings',
      category: 'workflow',
      categoryLabel: 'STEP 4 • FIELD VISITS',
      icon: 'visits',
      accentColor: '#EA580C',
      summary:
        'Coordinate client property tours without double-bookings and capture real feedback right after every showing.',
      steps: stepList,
      tip: 'Send a quick WhatsApp location reminder 1 hour before each scheduled visit to reduce no-shows.',
      targetTab: 'VISITS',
      permissions: perms,
    });
  }

  // Step 6: Follow-ups
  if (accessibleCodes.has('FOLLOW_UPS')) {
    const perms = getPermissionFlags('FOLLOW_UPS', permissions);
    const stepList = [
      'Check "Overdue" and "Today" filters first so no warm prospect goes cold.',
      'Review task type (Call, WhatsApp, Email, Meeting) and linked lead notes before dialing.',
    ];
    if (perms.canCreate) {
      stepList.push('Tap "+ Add Follow-up" after a call or visit to lock in your next reminder date and time.');
    }
    if (perms.canEdit) {
      stepList.push('Mark tasks as Done once completed and capture the outcome in one line.');
    }

    steps.push({
      id: 'followups',
      code: 'FOLLOW_UPS',
      title: 'Follow-ups — Task & Call Queue',
      category: 'workflow',
      categoryLabel: 'STEP 5 • NURTURE',
      icon: 'follow-ups',
      accentColor: '#D97706',
      summary:
        'Your personal reminder queue ensuring every qualified lead and post-visit prospect gets timely follow-up.',
      steps: stepList,
      tip: 'Never leave a completed follow-up without creating the next follow-up or closing the lead.',
      targetTab: 'FOLLOW_UPS',
      permissions: perms,
    });
  }

  // Step 7: Deals & Commissions
  if (accessibleCodes.has('DEALS_COMMISSIONS')) {
    const perms = getPermissionFlags('DEALS_COMMISSIONS', permissions);
    const stepList = [
      'Access Deals & Commissions from the "More" tab (Agency Sections).',
      'Track closures across stages: Token Received → Agreement Signed → Loan in Process → Registered.',
      'Inspect deal value, agency brokerage, agent commission split, and payout status.',
    ];
    if (perms.canCreate) {
      stepList.push('Record a new deal as soon as a buyer pays the booking token.');
    }
    if (perms.canEdit) {
      stepList.push('Advance deal stages and update payout collection status as milestones clear.');
    }

    steps.push({
      id: 'deals',
      code: 'DEALS_COMMISSIONS',
      title: 'Deals & Commissions — Closures',
      category: 'workflow',
      categoryLabel: 'STEP 6 • CLOSE & EARN',
      icon: 'deals',
      accentColor: '#16A34A',
      summary:
        'Convert successful negotiations into tracked deals and monitor brokerage and agent commission payouts.',
      steps: stepList,
      tip: 'Keep deal stages up to date so agency leadership can track projected commission collections.',
      targetTab: 'DEALS_COMMISSIONS',
      permissions: perms,
    });
  }

  // Operations Tools (More Tab)
  if (accessibleCodes.has('CONTACTS')) {
    const perms = getPermissionFlags('CONTACTS', permissions);
    steps.push({
      id: 'contacts',
      code: 'CONTACTS',
      title: 'Contacts — Buyers, Owners & Partners',
      category: 'operations',
      categoryLabel: 'MORE • DIRECTORY',
      icon: 'contacts',
      accentColor: '#0284C7',
      summary:
        'Central address book of property owners, developers, buyers, and channel partners across your agency.',
      steps: [
        'Search any contact by name, phone, email, or category.',
        ...(perms.canCreate
          ? ['Add new owner, developer, or partner records so the whole team can reference them.']
          : ['View verified contact phone numbers and roles for quick coordination.']),
      ],
      tip: 'Tag owners and channel partners cleanly to speed up inventory sourcing.',
      targetTab: 'CONTACTS',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('TEAM_MANAGEMENT')) {
    const perms = getPermissionFlags('TEAM_MANAGEMENT', permissions);
    steps.push({
      id: 'team',
      code: 'TEAM_MANAGEMENT',
      title: 'Team Management — Agent Performance',
      category: 'operations',
      categoryLabel: 'MORE • TEAM',
      icon: 'team',
      accentColor: '#0D9488',
      summary:
        'View active agency members along with each agent’s pipeline deals, closed deals, and earned commission.',
      steps: [
        'Filter between Active, All, and Inactive team members.',
        'Search by agent name, role, or email to review individual deal metrics.',
        ...(accessibleCodes.has('USERS')
          ? ['Tap "+ Manage Team" in the top-right to jump directly to User seat management.']
          : []),
      ],
      tip: 'Review team pipeline numbers weekly to balance lead distribution.',
      targetTab: 'TEAM_MANAGEMENT',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('USERS')) {
    const perms = getPermissionFlags('USERS', permissions);
    steps.push({
      id: 'users',
      code: 'USERS',
      title: 'Users — Team Seats & Accounts',
      category: 'operations',
      categoryLabel: 'MORE • ACCESS CONTROL',
      icon: 'users',
      accentColor: '#2563EB',
      summary:
        'Manage your agency’s agent and staff accounts within your plan’s maximum seat quota.',
      steps: [
        'Check the header subtitle to see occupied seats vs your plan limit.',
        'Tap any user card to inspect their role, contact info, and active status.',
        ...(perms.canCreate
          ? ['Tap "+ New Member" to onboard a new agent and assign their role.']
          : []),
        ...(perms.canEdit
          ? ['Edit user roles or deactivate departing staff without losing their historical deals.']
          : []),
      ],
      tip: 'Deactivate inactive agents to free up seats for new hires.',
      targetTab: 'USERS',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('ROLES')) {
    const perms = getPermissionFlags('ROLES', permissions);
    steps.push({
      id: 'roles',
      code: 'ROLES',
      title: 'Roles — Screen & Action Permissions',
      category: 'operations',
      categoryLabel: 'MORE • ACCESS CONTROL',
      icon: 'shield',
      accentColor: '#7C3AED',
      summary:
        'Control exactly which screens and View/Create/Edit/Delete actions each team role can access.',
      steps: [
        'Tap any role card to inspect assigned users and enabled permissions.',
        ...(perms.canCreate ? ['Tap "+ New Role" to create custom tiers like Junior Agent or Telecaller.'] : []),
        ...(perms.canEdit ? ['Use "Manage Permissions" inside a role to toggle per-screen View, Create, Edit, and Delete rights.'] : []),
      ],
      tip: 'Follow least-privilege: give field agents View/Create/Edit on Leads & Visits while reserving Delete for Managers.',
      targetTab: 'ROLES',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('REPORTS_ANALYTICS')) {
    const perms = getPermissionFlags('REPORTS_ANALYTICS', permissions);
    steps.push({
      id: 'reports',
      code: 'REPORTS_ANALYTICS',
      title: 'Reports & Analytics — Agency KPIs',
      category: 'operations',
      categoryLabel: 'MORE • INSIGHTS',
      icon: 'reports',
      accentColor: '#0F766E',
      summary:
        'Real-time summary of total vs available properties, leads, site visits, follow-ups, deal volume, and team size.',
      steps: [
        'Open Reports & Analytics from the More tab to inspect live agency totals.',
        'Pull down to refresh metrics directly from the backend database.',
      ],
      tip: 'Compare Total Leads vs Closed Deals to monitor agency conversion health.',
      targetTab: 'REPORTS_ANALYTICS',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('CALL_HISTORY')) {
    const perms = getPermissionFlags('CALL_HISTORY', permissions);
    steps.push({
      id: 'call_history',
      code: 'CALL_HISTORY',
      title: 'Call History — Device Calls to CRM',
      category: 'operations',
      categoryLabel: 'MORE • PHONE & SIM',
      icon: 'phone-log',
      accentColor: '#0D9488',
      summary:
        'View live recent calls from the SIM card inserted in your Android phone and turn callers into CRM Leads or Contacts.',
      steps: [
        'Grant Phone & Call Log permissions to detect your inserted SIM card(s) and recent calls.',
        'Switch between All SIMs, SIM 1, or SIM 2 and filter by Incoming, Outgoing, Missed, or CRM Matched.',
        'Tap Call Back, WhatsApp, Log Call (for existing leads), or Save Lead to capture new inquiries.',
      ],
      tip: 'Carriers sometimes hide the SIM phone number on the chip — you can still filter calls by SIM 1 or SIM 2 directly.',
      targetTab: 'CALL_HISTORY',
      permissions: perms,
    });
  }

  if (accessibleCodes.has('NOTIFICATIONS')) {
    const perms = getPermissionFlags('NOTIFICATIONS', permissions);
    steps.push({
      id: 'notifications',
      code: 'NOTIFICATIONS',
      title: 'Notifications — Live Alerts & Reminders',
      category: 'operations',
      categoryLabel: 'MORE • ALERTS',
      icon: 'bell',
      accentColor: '#E11D48',
      summary:
        'Consolidated alert feed built from your live site visits, overdue follow-ups, and recent hot leads.',
      steps: [
        'Filter by All, Unread, Site Visits, Follow-ups, Leads, or System.',
        'Tap an alert’s action button to jump straight to the matching screen or contact.',
      ],
      tip: 'Check Notifications after returning from field visits to catch newly assigned inquiries.',
      targetTab: 'NOTIFICATIONS',
      permissions: perms,
    });
  }

  // Settings Menu Breakdown — ONLY included if user has SETTINGS permission
  const hasSettingsAccess = accessibleCodes.has('SETTINGS');
  const settingItems: ISettingGuideItem[] = [];

  if (hasSettingsAccess) {
    const settingsPerms = getPermissionFlags('SETTINGS', permissions);
    const canEditSettings = settingsPerms.canEdit;

    settingItems.push(
      {
        title: 'Agency Profile (RERA & Primary Office)',
        description:
          'Displays your Agency Name, Tenant UID, registered RERA ID, and primary office location.',
        editable: false,
      },
      {
        title: 'Default Residential Brokerage (%)',
        description:
          'Shows the standard brokerage percentage automatically applied to new property listings.',
        editable: false,
      },
      {
        title: 'Auto-Assign Leads via Round-Robin',
        description: canEditSettings
          ? 'Toggle ON to automatically distribute incoming web leads evenly across active agents.'
          : 'Shows whether incoming web leads are auto-distributed evenly across active agents (view-only for your role).',
        editable: canEditSettings,
      },
      {
        title: 'WhatsApp Lead Notifications',
        description: canEditSettings
          ? 'Toggle ON to notify the assigned agent via WhatsApp as soon as a new inquiry arrives.'
          : 'Shows whether instant WhatsApp notifications are active for newly assigned inquiries (view-only for your role).',
        editable: canEditSettings,
      }
    );

    steps.push({
      id: 'settings',
      code: 'SETTINGS',
      title: 'Agency Settings — Rules & Preferences',
      category: 'settings',
      categoryLabel: 'SETTINGS MENU',
      icon: 'settings',
      accentColor: '#475569',
      summary: canEditSettings
        ? 'Review your agency RERA/office profile and configure lead routing and notification switches.'
        : 'View your agency RERA/office profile and current lead routing configuration.',
      steps: [
        'Agency Profile: Verify your Agency Name, Tenant UID, RERA Registration, and Primary Office.',
        'Default Residential Brokerage: Check the default brokerage % used on new listings.',
        canEditSettings
          ? 'Auto-Assign Leads via Round-Robin: Switch ON/OFF to control automatic lead distribution.'
          : 'Auto-Assign Leads via Round-Robin: Check if round-robin lead assignment is enabled.',
        canEditSettings
          ? 'WhatsApp Lead Notifications: Switch ON/OFF for instant agent inquiry alerts.'
          : 'WhatsApp Lead Notifications: Check whether instant WhatsApp inquiry alerts are active.',
      ],
      tip: 'Changes to Settings switches save immediately to the live server.',
      targetTab: 'SETTINGS',
      permissions: settingsPerms,
    });
  }

  // Final Step: Profile & Permissions Refresh (always available via More -> Profile card)
  steps.push({
    id: 'profile',
    code: 'PROFILE',
    title: 'Your Profile & Anytime Help',
    category: 'operations',
    categoryLabel: 'ACCOUNT & HELP',
    icon: 'user',
    accentColor: '#0F172A',
    summary:
      'Tap your profile card at the top of the More tab to check your credentials, role, and permission sync.',
    steps: [
      'View your assigned Role Type, Agency Name, and email/phone details.',
      'Tap "Refresh Profile & Permissions" whenever your admin updates your role access.',
      'Revisit More → "How to Use" anytime to review this guide or replay the walkthrough.',
    ],
    tip: 'You are all set! Tap "Open Home" or "Get Started" to begin working in your agency workspace.',
    targetTab: 'PROFILE',
    permissions: { canView: true, canCreate: false, canEdit: false, canDelete: false },
  });

  // Count actual accessible screens excluding welcome/profile synthetic steps
  const accessibleMenuCount = accessibleCodes.size;

  return {
    steps,
    settingItems,
    hasSettingsAccess,
    accessibleMenuCount,
  };
}

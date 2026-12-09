export interface IPlanDefinition {
  code: string;
  name: string;
  description: string;
  maxUsers: number;
  monthlyPrice: number;
  annualPrice: number;
  includedMenuCodes: string[];
  isActive?: boolean;
}

export interface IOrganizationItem {
  uid: string;
  name: string;
  code: string;
  isAdminTenant: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  userCount?: number;
  maxUsers?: number;
  planCode?: string;
  planName?: string;
  subscriptionStatus?: string;
  subscriptionStartDate?: string;
  subscriptionExpiresAt?: string;
  lockedPrice?: number;
  totalPaid?: number;
  dueAmount?: number;
  basePrice?: number;
  discountType?: 'none' | 'percentage' | 'flat';
  discountAmount?: number;
  discountReason?: string;
  billingCycle?: 'monthly' | 'annual';
  allowedMenuCodes?: string[];
  adminName?: string;
  adminFirstName?: string;
  adminLastName?: string;
  adminEmail?: string;
  adminPhone?: string;
}

export interface ICreateAdminUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone: string;
}

export interface ICreateOrganizationSubscriptionPayload {
  planCode?: string;
  planName?: string;
  maxUsers?: number;
  billingCycle?: 'monthly' | 'annual';
  basePrice?: number;
  discountType?: 'none' | 'percentage' | 'flat';
  discountValue?: number;
  discountAmount?: number;
  discountReason?: string;
  lockedPrice?: number;
  startDate?: string;
  allowedMenuCodes?: string[];
}

export interface ICreateOrganizationPayload {
  name: string;
  code?: string;
  adminUser: ICreateAdminUserPayload;
  subscription?: ICreateOrganizationSubscriptionPayload;
}

export interface IUpdateAdminUserPayload {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
}

export interface IUpdateOrganizationSubscriptionPayload {
  planCode?: string;
  planName?: string;
  maxUsers?: number;
  billingCycle?: 'monthly' | 'annual';
  basePrice?: number;
  discountType?: 'none' | 'percentage' | 'flat';
  discountValue?: number;
  discountAmount?: number;
  discountReason?: string;
  lockedPrice?: number;
  subscriptionStatus?: string;
  startDate?: string;
  allowedMenuCodes?: string[];
}

export interface IUpdateOrganizationPayload {
  name?: string;
  code?: string;
  isActive?: number;
  adminUser?: IUpdateAdminUserPayload;
  subscription?: IUpdateOrganizationSubscriptionPayload;
}

export interface IOrganizationPayment {
  uid: string;
  tenantUid: string;
  subscriptionUid?: string | null;
  amount: number;
  paymentMethod: string;
  referenceNumber?: string | null;
  paymentDate: string;
  notes?: string | null;
  recordedBy?: string | null;
  createdAt: string;
}

export interface IRecordOrganizationPaymentPayload {
  amount: number;
  paymentMethod?: string;
  referenceNumber?: string;
  paymentDate?: string;
  notes?: string;
}

export interface IOrganizationPaymentsResponse {
  summary: {
    planName?: string;
    billingCycle?: string;
    subscriptionStartDate?: string;
    subscriptionExpiresAt?: string;
    lockedPrice: number;
    totalPaid: number;
    dueAmount: number;
  };
  payments: IOrganizationPayment[];
}

export interface IOrganizationListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'inactive' | 'deleted' | 'all';
}


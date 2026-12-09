import { apiClient } from '../../../../services/api/apiClient';
import { ENDPOINTS } from '../../../../config';
import {
  IOrganizationItem,
  ICreateOrganizationPayload,
  IUpdateOrganizationPayload,
  IOrganizationListQuery,
  IPlanDefinition,
  IOrganizationPaymentsResponse,
  IRecordOrganizationPaymentPayload,
} from '../interfaces/organization.interface';

class OrganizationService {
  async getPlans(): Promise<IPlanDefinition[]> {
    const response = await apiClient.get<IPlanDefinition[]>(
      ENDPOINTS.ORGANIZATIONS.PLANS
    );
    return response.data || [];
  }

  async createPlan(payload: {
    code: string;
    name: string;
    description?: string;
    maxUsers: number;
    monthlyPrice: number;
    annualPrice: number;
    includedMenuCodes: string[];
    isActive?: boolean;
  }): Promise<IPlanDefinition> {
    const response = await apiClient.post<IPlanDefinition>(
      ENDPOINTS.ORGANIZATIONS.PLANS,
      payload
    );
    return response.data;
  }

  async updatePlan(
    code: string,
    payload: {
      name?: string;
      description?: string;
      maxUsers?: number;
      monthlyPrice?: number;
      annualPrice?: number;
      includedMenuCodes?: string[];
      isActive?: boolean;
    }
  ): Promise<IPlanDefinition> {
    const response = await apiClient.put<IPlanDefinition>(
      `${ENDPOINTS.ORGANIZATIONS.PLANS}/${code}`,
      payload
    );
    return response.data;
  }

  async deletePlan(code: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.ORGANIZATIONS.PLANS}/${code}`);
  }

  async listOrganizations(query: IOrganizationListQuery = {}): Promise<{
    data: IOrganizationItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const response = await apiClient.post<{
      data: IOrganizationItem[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>(ENDPOINTS.ORGANIZATIONS.LIST, query);

    return {
      data: response.data as any || [],
      meta: (response as any).meta || { total: 0, page: 1, limit: 10, totalPages: 1 },
    };
  }

  async getOrganization(uid: string): Promise<IOrganizationItem> {
    const response = await apiClient.get<IOrganizationItem>(
      `${ENDPOINTS.ORGANIZATIONS.BASE}/${uid}`
    );
    return response.data;
  }

  async createOrganization(payload: ICreateOrganizationPayload): Promise<{
    organization: IOrganizationItem;
    adminUser: any;
  }> {
    const response = await apiClient.post<{
      organization: IOrganizationItem;
      adminUser: any;
    }>(ENDPOINTS.ORGANIZATIONS.BASE, payload);
    return response.data;
  }

  async updateOrganization(
    uid: string,
    payload: IUpdateOrganizationPayload
  ): Promise<IOrganizationItem> {
    const response = await apiClient.put<IOrganizationItem>(
      `${ENDPOINTS.ORGANIZATIONS.BASE}/${uid}`,
      payload
    );
    return response.data;
  }

  async deleteOrganization(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.ORGANIZATIONS.BASE}/${uid}`);
  }

  async getOrganizationPayments(uid: string): Promise<IOrganizationPaymentsResponse> {
    const response = await apiClient.get<IOrganizationPaymentsResponse>(
      `${ENDPOINTS.ORGANIZATIONS.BASE}/${uid}/payments`
    );
    return response.data;
  }

  async recordOrganizationPayment(
    uid: string,
    payload: IRecordOrganizationPaymentPayload
  ): Promise<IOrganizationPaymentsResponse> {
    const response = await apiClient.post<IOrganizationPaymentsResponse>(
      `${ENDPOINTS.ORGANIZATIONS.BASE}/${uid}/payments`,
      payload
    );
    return response.data;
  }
}

export const organizationService = new OrganizationService();

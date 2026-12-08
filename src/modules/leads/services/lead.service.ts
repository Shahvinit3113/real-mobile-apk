import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  ILeadItem,
  ICreateLeadPayload,
  IUpdateLeadPayload,
  ILogContactPayload,
  ILeadQuery,
  ILeadStats,
} from '../interfaces/lead.interface';

function mapLeadItem(row: any): ILeadItem {
  if (!row) return {} as ILeadItem;
  return {
    uid: row.uid || '',
    tenantUid: row.tenant_uid || row.tenantUid || '',
    leadCode: row.lead_code || row.leadCode || '',
    name: row.name || '',
    phone: row.phone || '',
    email: row.email || null,
    stage: row.stage || 'new',
    priority: row.priority || 'warm',
    source: row.source || 'direct',
    purpose: row.purpose || 'buy',
    propertyCategory: row.property_category || row.propertyCategory || 'residential',
    propertySubType: row.property_sub_type || row.propertySubType || null,
    bhkPreference: row.bhk_preference || row.bhkPreference || null,
    preferredCity: row.preferred_city || row.preferredCity || null,
    preferredLocality: row.preferred_locality || row.preferredLocality || null,
    budgetMin: row.budget_min !== undefined && row.budget_min !== null ? Number(row.budget_min) : row.budgetMin ?? null,
    budgetMax: row.budget_max !== undefined && row.budget_max !== null ? Number(row.budget_max) : row.budgetMax ?? null,
    notes: row.notes || null,
    nextFollowUpDate: row.next_follow_up_date || row.nextFollowUpDate || null,
    lastContactedAt: row.last_contacted_at || row.lastContactedAt || null,
    contactCount: row.contact_count !== undefined && row.contact_count !== null ? Number(row.contact_count) : Number(row.contactCount || 0),
    contactHistory: Array.isArray(row.contact_history)
      ? row.contact_history
      : Array.isArray(row.contactHistory)
      ? row.contactHistory
      : typeof row.contact_history === 'string'
      ? JSON.parse(row.contact_history)
      : [],
    assignedAgentUid: row.assigned_agent_uid || row.assignedAgentUid || null,
    assignedAgentName: row.assigned_agent_name || row.assignedAgentName || null,
    isActive: Boolean(row.is_active ?? row.isActive ?? true),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

class LeadService {
  async listLeads(query: ILeadQuery = {}): Promise<{
    data: ILeadItem[];
    meta: { total: number; page: number; limit: number };
  }> {
    const response = await apiClient.post<any>(ENDPOINTS.LEADS.LIST, query);

    const rawList = Array.isArray(response.data)
      ? response.data
      : Array.isArray((response as any)?.data?.data)
      ? (response as any).data.data
      : Array.isArray(response as any)
      ? (response as any)
      : [];

    const items = rawList.map(mapLeadItem);
    const total = (response as any)?.total || (response.data as any)?.total || items.length;

    return {
      data: items,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 20,
      },
    };
  }

  async getLead(uid: string): Promise<ILeadItem> {
    const response = await apiClient.get<any>(`${ENDPOINTS.LEADS.BASE}/${uid}`);
    const raw = (response.data as any)?.lead || (response.data as any);
    return mapLeadItem(raw);
  }

  async createLead(payload: ICreateLeadPayload): Promise<ILeadItem> {
    const response = await apiClient.post<any>(ENDPOINTS.LEADS.BASE, payload);
    const raw = (response.data as any)?.lead || (response.data as any);
    return mapLeadItem(raw);
  }

  async updateLead(uid: string, payload: IUpdateLeadPayload): Promise<ILeadItem> {
    const response = await apiClient.put<any>(`${ENDPOINTS.LEADS.BASE}/${uid}`, payload);
    const raw = (response.data as any)?.lead || (response.data as any);
    return mapLeadItem(raw);
  }

  async logContact(uid: string, payload: ILogContactPayload): Promise<ILeadItem> {
    const response = await apiClient.post<any>(`${ENDPOINTS.LEADS.BASE}/${uid}/contact-log`, payload);
    const raw = (response.data as any)?.lead || (response.data as any);
    return mapLeadItem(raw);
  }

  async deleteLead(uid: string): Promise<boolean> {
    await apiClient.delete(`${ENDPOINTS.LEADS.BASE}/${uid}`);
    return true;
  }

  async getLeadStats(): Promise<ILeadStats> {
    const response = await apiClient.get<any>(ENDPOINTS.LEADS.STATS);
    return (response.data as any)?.data || response.data;
  }
}

export const leadService = new LeadService();

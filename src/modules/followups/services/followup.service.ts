import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IFollowUpItem,
  ICreateFollowUpPayload,
  IUpdateFollowUpPayload,
  ICompleteFollowUpPayload,
  IListFollowUpsQuery,
  IFollowUpListResponse,
} from '../interfaces/followup.interface';

function mapFollowUpItem(row: any): IFollowUpItem {
  if (!row) return {} as IFollowUpItem;

  const todayStr = new Date().toISOString().split('T')[0] ?? '';
  const dueDate = row.dueDate || row.due_date ? String(row.dueDate || row.due_date).split('T')[0] : '';
  const isOverdue =
    row.status !== 'completed' &&
    row.status !== 'cancelled' &&
    Boolean(dueDate && dueDate < todayStr);

  return {
    id: row.id,
    uid: row.uid,
    tenantUid: row.tenantUid || row.tenant_uid || '',

    leadUid: row.leadUid || row.lead_uid || '',
    propertyUid: row.propertyUid ?? row.property_uid ?? null,
    visitUid: row.visitUid ?? row.visit_uid ?? null,

    leadName: row.leadName || row.lead_name || 'Client',
    leadPhone: row.leadPhone || row.lead_phone || '',
    leadEmail: row.leadEmail ?? row.lead_email ?? null,
    leadCode: row.leadCode ?? row.lead_code ?? null,
    leadStage: row.leadStage ?? row.lead_stage ?? null,

    propertyTitle: row.propertyTitle ?? row.property_title ?? null,
    propertyCode: row.propertyCode ?? row.property_code ?? null,
    propertyLocality: row.propertyLocality ?? row.property_locality ?? null,
    propertyCity: row.propertyCity ?? row.property_city ?? null,
    propertyPrice: row.propertyPrice ?? row.property_price ?? null,
    propertyBhk: row.propertyBhk ?? row.property_bhk ?? null,

    title: row.title || '',
    type: row.type || 'call',
    priority: row.priority || 'medium',

    dueDate,
    dueTime: row.dueTime || row.due_time || '11:00 AM',
    assignedAgentUid: row.assignedAgentUid ?? row.assigned_agent_uid ?? null,
    assignedAgentName: row.assignedAgentName ?? row.assigned_agent_name ?? null,

    status: row.status || 'pending',
    outcome: row.outcome ?? null,
    completedAt: row.completedAt || row.completed_at || null,
    notes: row.notes ?? null,

    isOverdue: row.isOverdue !== undefined ? Boolean(row.isOverdue) : isOverdue,
    createdAt: row.createdAt || row.created_at || new Date().toISOString(),
    updatedAt: row.updatedAt || row.updated_at || new Date().toISOString(),
  };
}

class FollowUpService {
  async listFollowUps(query: IListFollowUpsQuery = {}): Promise<IFollowUpListResponse> {
    const params: Record<string, any> = {};
    if (query.filter) params.filter = query.filter;
    if (query.priority) params.priority = query.priority;
    if (query.type) params.type = query.type;
    if (query.status) params.status = query.status;
    if (query.leadUid) params.leadUid = query.leadUid;
    if (query.propertyUid) params.propertyUid = query.propertyUid;
    if (query.search) params.search = query.search;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const res = await apiClient.get<any>(ENDPOINTS.FOLLOW_UPS.BASE, { params });
    const payload = res.data?.data || res.data || [];
    const list = Array.isArray(payload) ? payload : [];

    const rawCounts = (res as any)?.counts || (res.data as any)?.counts;
    const rawPagination = (res as any)?.pagination || (res.data as any)?.pagination;

    return {
      data: list.map(mapFollowUpItem),
      pagination: rawPagination || {
        page: query.page || 1,
        limit: query.limit || 20,
        total: list.length,
        totalPages: 1,
      },
      counts: rawCounts
        ? {
            all: Number(rawCounts.all ?? list.length),
            today: Number(rawCounts.today ?? 0),
            overdue: Number(rawCounts.overdue ?? 0),
            upcoming: Number(rawCounts.upcoming ?? 0),
            completed: Number(rawCounts.completed ?? 0),
          }
        : {
            all: list.length,
            today: 0,
            overdue: 0,
            upcoming: 0,
            completed: 0,
          },
    };
  }

  async getFollowUp(uid: string): Promise<IFollowUpItem> {
    const res = await apiClient.get<any>(`${ENDPOINTS.FOLLOW_UPS.BASE}/${uid}`);
    return mapFollowUpItem(res.data?.data || res.data);
  }

  async createFollowUp(payload: ICreateFollowUpPayload): Promise<IFollowUpItem> {
    const res = await apiClient.post<any>(ENDPOINTS.FOLLOW_UPS.BASE, payload);
    return mapFollowUpItem(res.data?.data || res.data);
  }

  async updateFollowUp(uid: string, payload: IUpdateFollowUpPayload): Promise<IFollowUpItem> {
    const res = await apiClient.put<any>(`${ENDPOINTS.FOLLOW_UPS.BASE}/${uid}`, payload);
    return mapFollowUpItem(res.data?.data || res.data);
  }

  async completeFollowUp(uid: string, payload: ICompleteFollowUpPayload = {}): Promise<IFollowUpItem> {
    const res = await apiClient.patch<any>(`${ENDPOINTS.FOLLOW_UPS.BASE}/${uid}/complete`, payload);
    return mapFollowUpItem(res.data?.data || res.data);
  }

  async deleteFollowUp(uid: string): Promise<void> {
    await apiClient.delete<any>(`${ENDPOINTS.FOLLOW_UPS.BASE}/${uid}`);
  }
}

export const followUpService = new FollowUpService();

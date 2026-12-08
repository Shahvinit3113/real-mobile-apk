import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  ISiteVisitItem,
  ICreateSiteVisitPayload,
  IUpdateSiteVisitPayload,
  IRecordFeedbackPayload,
  IListSiteVisitsQuery,
  ISiteVisitListResponse,
} from '../interfaces/visit.interface';

function mapVisitItem(row: any): ISiteVisitItem {
  if (!row) return {} as ISiteVisitItem;
  return {
    id: row.id,
    uid: row.uid || '',
    tenantUid: row.tenant_uid || row.tenantUid || '',
    visitCode: row.visit_code || row.visitCode || '',
    
    leadUid: row.lead_uid || row.leadUid || '',
    propertyUid: row.property_uid || row.propertyUid || '',
    
    leadName: row.lead_name || row.leadName || 'Unknown Lead',
    leadPhone: row.lead_phone || row.leadPhone || '',
    leadEmail: row.lead_email ?? row.leadEmail ?? null,
    leadCode: row.lead_code ?? row.leadCode ?? null,
    leadStage: row.lead_stage ?? row.leadStage ?? null,
    
    propertyTitle: row.property_title || row.propertyTitle || 'Property',
    propertyCode: row.property_code ?? row.propertyCode ?? null,
    propertyLocality: row.property_locality ?? row.propertyLocality ?? null,
    propertyCity: row.property_city ?? row.propertyCity ?? null,
    propertyPrice: row.property_price ?? row.propertyPrice ?? null,
    propertyBhk: row.property_bhk ?? row.propertyBhk ?? null,
    
    scheduledDate: row.scheduled_date || row.scheduledDate || '',
    scheduledTime: row.scheduled_time || row.scheduledTime || '',
    assignedAgentUid: row.assigned_agent_uid ?? row.assignedAgentUid ?? null,
    assignedAgentName: row.assigned_agent_name ?? row.assignedAgentName ?? null,
    
    status: row.status || 'scheduled',
    rating: row.rating !== undefined && row.rating !== null ? Number(row.rating) : null,
    clientFeedback: row.client_feedback ?? row.clientFeedback ?? null,
    followUpAction: row.follow_up_action ?? row.followUpAction ?? null,
    notes: row.notes ?? null,
    
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

class VisitService {
  async listVisits(query: IListSiteVisitsQuery = {}): Promise<ISiteVisitListResponse> {
    const params: Record<string, any> = {};
    if (query.filter) params.filter = query.filter;
    if (query.status) params.status = query.status;
    if (query.leadUid) params.leadUid = query.leadUid;
    if (query.propertyUid) params.propertyUid = query.propertyUid;
    if (query.search) params.search = query.search;
    if (query.todayDate) params.todayDate = query.todayDate;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const res = await apiClient.get<any>(ENDPOINTS.VISITS.BASE, { params });
    const payload = res.data?.data || res.data || [];
    const list = Array.isArray(payload) ? payload : [];

    const rawCounts = (res as any)?.counts || (res.data as any)?.counts;
    const rawPagination = (res as any)?.pagination || (res.data as any)?.pagination;

    return {
      data: list.map(mapVisitItem),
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
            upcoming: Number(rawCounts.upcoming ?? 0),
            completed: Number(rawCounts.completed ?? 0),
          }
        : {
            all: list.length,
            today: 0,
            upcoming: 0,
            completed: 0,
          },
    };
  }

  async getVisit(uid: string): Promise<ISiteVisitItem> {
    const res = await apiClient.get<any>(`${ENDPOINTS.VISITS.BASE}/${uid}`);
    return mapVisitItem(res.data?.data || res.data);
  }

  async createVisit(payload: ICreateSiteVisitPayload): Promise<ISiteVisitItem> {
    const res = await apiClient.post<any>(ENDPOINTS.VISITS.BASE, payload);
    return mapVisitItem(res.data?.data || res.data);
  }

  async updateVisit(uid: string, payload: IUpdateSiteVisitPayload): Promise<ISiteVisitItem> {
    const res = await apiClient.put<any>(`${ENDPOINTS.VISITS.BASE}/${uid}`, payload);
    return mapVisitItem(res.data?.data || res.data);
  }

  async updateStatus(uid: string, status: string): Promise<ISiteVisitItem> {
    const res = await apiClient.patch<any>(`${ENDPOINTS.VISITS.BASE}/${uid}/status`, { status });
    return mapVisitItem(res.data?.data || res.data);
  }

  async recordFeedback(uid: string, payload: IRecordFeedbackPayload): Promise<ISiteVisitItem> {
    const res = await apiClient.post<any>(`${ENDPOINTS.VISITS.BASE}/${uid}/feedback`, payload);
    return mapVisitItem(res.data?.data || res.data);
  }

  async deleteVisit(uid: string): Promise<void> {
    await apiClient.delete<any>(`${ENDPOINTS.VISITS.BASE}/${uid}`);
  }
}

export const visitService = new VisitService();

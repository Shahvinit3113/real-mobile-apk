import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IDealItem,
  IDealSummary,
  ICreateDealPayload,
  IUpdateDealPayload,
  IRecordDealPaymentPayload,
  IListDealsQuery,
  IDealListResponse,
} from '../interfaces/deal.interface';

function mapDealItem(row: any): IDealItem {
  if (!row) return {} as IDealItem;
  const netCommission = Number(row.netCommission ?? row.net_commission ?? row.grossCommission ?? row.gross_commission ?? 0);
  const collectedAmount = Number(row.collectedAmount ?? row.collected_amount ?? 0);
  const outstandingAmount =
    row.outstandingAmount !== undefined
      ? Number(row.outstandingAmount)
      : Math.max(0, netCommission - collectedAmount);

  return {
    id: row.id,
    uid: row.uid || '',
    tenantUid: row.tenantUid || row.tenant_uid || '',
    dealCode: row.dealCode ?? row.deal_code ?? null,

    leadUid: row.leadUid || row.lead_uid || '',
    propertyUid: row.propertyUid || row.property_uid || '',
    leadName: row.leadName || row.lead_name || 'Client',
    leadPhone: row.leadPhone || row.lead_phone || '',
    propertyTitle: row.propertyTitle || row.property_title || 'Property',
    propertyCode: row.propertyCode ?? row.property_code ?? null,
    propertyLocality: row.propertyLocality ?? row.property_locality ?? null,
    propertyCity: row.propertyCity ?? row.property_city ?? null,
    sellerName: row.sellerName ?? row.seller_name ?? null,

    dealType: row.dealType || row.deal_type || 'sale',
    dealValue: Number(row.dealValue ?? row.deal_value ?? 0),
    commissionType: row.commissionType || row.commission_type || 'percentage',
    commissionRate: Number(row.commissionRate ?? row.commission_rate ?? 0),
    grossCommission: Number(row.grossCommission ?? row.gross_commission ?? 0),
    gstPercent: Number(row.gstPercent ?? row.gst_percent ?? 0),
    gstAmount: Number(row.gstAmount ?? row.gst_amount ?? 0),
    netCommission,

    agentSplitPercent: Number(row.agentSplitPercent ?? row.agent_split_percent ?? 50),
    agentCommission: Number(row.agentCommission ?? row.agent_commission ?? 0),
    agencyCommission: Number(row.agencyCommission ?? row.agency_commission ?? 0),

    collectedAmount,
    outstandingAmount,
    payoutStatus: row.payoutStatus || row.payout_status || 'pending',

    stage: row.stage || 'token_received',
    assignedAgentUid: row.assignedAgentUid ?? row.assigned_agent_uid ?? null,
    assignedAgentName: row.assignedAgentName ?? row.assigned_agent_name ?? null,
    expectedClosingDate: row.expectedClosingDate ?? row.expected_closing_date ?? null,
    closedAt: row.closedAt ?? row.closed_at ?? null,
    notes: row.notes ?? null,

    payments: Array.isArray(row.payments) ? row.payments : undefined,
    createdAt: row.createdAt || row.created_at || new Date().toISOString(),
    updatedAt: row.updatedAt || row.updated_at || new Date().toISOString(),
  };
}

const DEFAULT_SUMMARY: IDealSummary = {
  totalPipeline: 0,
  totalCommission: 0,
  collectedCommission: 0,
  outstandingCommission: 0,
  counts: {
    all: 0,
    token_received: 0,
    agreement_signed: 0,
    loan_in_process: 0,
    registered: 0,
    payout_pending: 0,
  },
};

class DealService {
  async listDeals(query: IListDealsQuery = {}): Promise<IDealListResponse> {
    const params: Record<string, any> = {};
    if (query.stage) params.stage = query.stage;
    if (query.payoutStatus) params.payoutStatus = query.payoutStatus;
    if (query.agentUid) params.agentUid = query.agentUid;
    if (query.search) params.search = query.search;
    if (query.page) params.page = query.page;
    if (query.limit) params.limit = query.limit;

    const res = await apiClient.get<any>(ENDPOINTS.DEALS.BASE, { params });
    const payload = res.data?.data || res.data || [];
    const list = Array.isArray(payload) ? payload : [];
    const rawSummary = (res as any)?.summary || (res.data as any)?.summary;
    const rawPagination = (res as any)?.pagination || (res.data as any)?.pagination;

    return {
      data: list.map(mapDealItem),
      pagination: rawPagination || {
        page: query.page || 1,
        limit: query.limit || 20,
        total: list.length,
        totalPages: 1,
      },
      summary: rawSummary
        ? {
            totalPipeline: Number(rawSummary.totalPipeline ?? 0),
            totalCommission: Number(rawSummary.totalCommission ?? 0),
            collectedCommission: Number(rawSummary.collectedCommission ?? 0),
            outstandingCommission: Number(rawSummary.outstandingCommission ?? 0),
            counts: {
              all: Number(rawSummary.counts?.all ?? list.length),
              token_received: Number(rawSummary.counts?.token_received ?? 0),
              agreement_signed: Number(rawSummary.counts?.agreement_signed ?? 0),
              loan_in_process: Number(rawSummary.counts?.loan_in_process ?? 0),
              registered: Number(rawSummary.counts?.registered ?? 0),
              payout_pending: Number(rawSummary.counts?.payout_pending ?? 0),
            },
          }
        : DEFAULT_SUMMARY,
    };
  }

  async getDealById(uid: string): Promise<IDealItem> {
    const res = await apiClient.get<any>(`${ENDPOINTS.DEALS.BASE}/${uid}`);
    const data = res.data?.data || res.data;
    return mapDealItem(data);
  }

  async createDeal(payload: ICreateDealPayload): Promise<IDealItem> {
    const res = await apiClient.post<any>(ENDPOINTS.DEALS.BASE, payload);
    const data = res.data?.data || res.data;
    return mapDealItem(data);
  }

  async updateDeal(uid: string, payload: IUpdateDealPayload): Promise<IDealItem> {
    const res = await apiClient.put<any>(`${ENDPOINTS.DEALS.BASE}/${uid}`, payload);
    const data = res.data?.data || res.data;
    return mapDealItem(data);
  }

  async recordPayment(uid: string, payload: IRecordDealPaymentPayload): Promise<IDealItem> {
    const res = await apiClient.post<any>(`${ENDPOINTS.DEALS.BASE}/${uid}/payments`, payload);
    const data = res.data?.data || res.data;
    return mapDealItem(data);
  }

  async deleteDeal(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.DEALS.BASE}/${uid}`);
  }
}

export const dealService = new DealService();

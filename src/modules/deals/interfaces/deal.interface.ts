export type DealType = 'sale' | 'rent';
export type CommissionType = 'percentage' | 'fixed';
export type DealStage =
  | 'token_received'
  | 'agreement_signed'
  | 'loan_in_process'
  | 'registered'
  | 'cancelled';
export type PayoutStatus = 'pending' | 'partial' | 'paid';
export type PaymentMode = 'bank_transfer' | 'upi' | 'cheque' | 'cash';

export interface IDealPaymentItem {
  uid: string;
  dealUid: string;
  amount: number;
  paidDate: string;
  paymentMode: PaymentMode;
  referenceNo?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface IDealItem {
  id: number;
  uid: string;
  tenantUid: string;
  dealCode?: string | null;

  leadUid: string;
  propertyUid: string;
  leadName: string;
  leadPhone: string;
  propertyTitle: string;
  propertyCode?: string | null;
  propertyLocality?: string | null;
  propertyCity?: string | null;
  sellerName?: string | null;

  dealType: DealType;
  dealValue: number;
  commissionType: CommissionType;
  commissionRate: number;
  grossCommission: number;
  gstPercent: number;
  gstAmount: number;
  netCommission: number;

  agentSplitPercent: number;
  agentCommission: number;
  agencyCommission: number;

  collectedAmount: number;
  outstandingAmount: number;
  payoutStatus: PayoutStatus;

  stage: DealStage;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  expectedClosingDate?: string | null;
  closedAt?: string | null;
  notes?: string | null;

  payments?: IDealPaymentItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ICreateDealPayload {
  leadUid: string;
  propertyUid: string;
  sellerName?: string | null;
  dealType?: DealType;
  dealValue: number;
  commissionType?: CommissionType;
  commissionRate?: number;
  grossCommission?: number;
  gstPercent?: number;
  agentSplitPercent?: number;
  stage?: DealStage;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  expectedClosingDate?: string | null;
  notes?: string | null;
}

export interface IUpdateDealPayload {
  sellerName?: string | null;
  dealType?: DealType;
  dealValue?: number;
  commissionType?: CommissionType;
  commissionRate?: number;
  grossCommission?: number;
  gstPercent?: number;
  agentSplitPercent?: number;
  stage?: DealStage;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  expectedClosingDate?: string | null;
  notes?: string | null;
}

export interface IRecordDealPaymentPayload {
  amount: number;
  paidDate?: string;
  paymentMode?: PaymentMode;
  referenceNo?: string | null;
  notes?: string | null;
}

export interface IListDealsQuery {
  stage?: string;
  payoutStatus?: string;
  agentUid?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface IDealSummary {
  totalPipeline: number;
  totalCommission: number;
  collectedCommission: number;
  outstandingCommission: number;
  counts: {
    all: number;
    token_received: number;
    agreement_signed: number;
    loan_in_process: number;
    registered: number;
    payout_pending: number;
  };
}

export interface IDealListResponse {
  data: IDealItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: IDealSummary;
}

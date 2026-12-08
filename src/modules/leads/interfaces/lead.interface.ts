export interface IContactHistoryEntry {
  id: string;
  contactedAt: string;
  channel: 'call' | 'whatsapp' | 'email' | 'meeting' | 'other' | string;
  note?: string;
  agentName?: string;
  agentUid?: string;
}

export interface ILeadItem {
  uid: string;
  tenantUid: string;
  leadCode: string;

  name: string;
  phone: string;
  email?: string | null;

  stage: 'new' | 'contacted' | 'qualified' | 'site_visit' | 'negotiation' | 'won' | 'lost' | string;
  priority: 'hot' | 'warm' | 'cold' | string;
  source?: string | null;

  purpose?: 'buy' | 'rent' | 'lease' | string | null;
  propertyCategory?: string | null;
  propertySubType?: string | null;
  bhkPreference?: string | null;
  preferredCity?: string | null;
  preferredLocality?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;

  notes?: string | null;
  nextFollowUpDate?: string | null;
  lastContactedAt?: string | null;
  contactCount: number;
  contactHistory: IContactHistoryEntry[];

  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;

  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateLeadPayload {
  name: string;
  phone: string;
  email?: string;

  stage?: string;
  priority?: string;
  source?: string;

  purpose?: string;
  propertyCategory?: string;
  propertySubType?: string;
  bhkPreference?: string;
  preferredCity?: string;
  preferredLocality?: string;
  budgetMin?: number;
  budgetMax?: number;

  notes?: string;
  nextFollowUpDate?: string;
  assignedAgentUid?: string;
}

export interface IUpdateLeadPayload extends Partial<ICreateLeadPayload> {
  isActive?: number;
}

export interface ILogContactPayload {
  channel: 'call' | 'whatsapp' | 'email' | 'meeting' | 'other' | string;
  note?: string;
  contactedAt?: string;
}

export interface ILeadQuery {
  page?: number;
  limit?: number;
  search?: string;
  stage?: string;
  priority?: string;
  purpose?: string;
  source?: string;
  assignedAgentUid?: string;
}

export interface ILeadStats {
  total: number;
  new: number;
  contacted: number;
  qualified: number;
  siteVisit: number;
  negotiation: number;
  won: number;
  lost: number;
  hot: number;
}

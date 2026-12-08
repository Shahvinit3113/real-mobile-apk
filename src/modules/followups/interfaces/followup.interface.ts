export interface IFollowUpItem {
  id: number;
  uid: string;
  tenantUid: string;

  leadUid: string;
  propertyUid?: string | null;
  visitUid?: string | null;

  // Joined Lead details
  leadName: string;
  leadPhone: string;
  leadEmail?: string | null;
  leadCode?: string | null;
  leadStage?: string | null;

  // Joined Property details
  propertyTitle?: string | null;
  propertyCode?: string | null;
  propertyLocality?: string | null;
  propertyCity?: string | null;
  propertyPrice?: number | string | null;
  propertyBhk?: string | null;

  title: string;
  type: 'call' | 'whatsapp' | 'meeting' | 'document' | 'visit_review' | 'other' | string;
  priority: 'urgent' | 'high' | 'medium' | 'low' | string;

  dueDate: string;
  dueTime: string;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;

  status: 'pending' | 'completed' | 'cancelled' | 'rescheduled' | string;
  outcome?: string | null;
  completedAt?: string | null;
  notes?: string | null;

  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateFollowUpPayload {
  leadUid: string;
  propertyUid?: string | null;
  visitUid?: string | null;
  title: string;
  type?: string;
  priority?: string;
  dueDate: string;
  dueTime?: string;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  notes?: string | null;
}

export interface IUpdateFollowUpPayload {
  title?: string;
  type?: string;
  priority?: string;
  dueDate?: string;
  dueTime?: string;
  propertyUid?: string | null;
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  notes?: string | null;
  status?: string;
}

export interface ICompleteFollowUpPayload {
  outcome?: string;
  logToLeadHistory?: boolean;
}

export interface IListFollowUpsQuery {
  filter?: 'today' | 'overdue' | 'upcoming' | 'completed' | 'all' | string;
  priority?: string;
  type?: string;
  status?: string;
  leadUid?: string;
  propertyUid?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface IFollowUpListResponse {
  data: IFollowUpItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  counts: {
    all: number;
    today: number;
    overdue: number;
    upcoming: number;
    completed: number;
  };
}

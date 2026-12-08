export interface ISiteVisitItem {
  id: number;
  uid: string;
  tenantUid: string;
  visitCode: string;
  
  leadUid: string;
  propertyUid: string;
  
  // Normalized details joined from backend
  leadName: string;
  leadPhone: string;
  leadEmail?: string | null;
  leadCode?: string | null;
  leadStage?: string | null;
  
  propertyTitle: string;
  propertyCode?: string | null;
  propertyLocality?: string | null;
  propertyCity?: string | null;
  propertyPrice?: number | string | null;
  propertyBhk?: string | null;
  
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // '11:00 AM'
  assignedAgentUid?: string | null;
  assignedAgentName?: string | null;
  
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled' | 'no_show' | string;
  rating?: number | null;
  clientFeedback?: string | null;
  followUpAction?: string | null;
  notes?: string | null;
  
  createdAt: string;
  updatedAt: string;
}

export interface ICreateSiteVisitPayload {
  leadUid: string;
  propertyUid: string;
  scheduledDate: string;
  scheduledTime: string;
  assignedAgentUid?: string;
  assignedAgentName?: string;
  notes?: string;
}

export interface IUpdateSiteVisitPayload {
  scheduledDate?: string;
  scheduledTime?: string;
  assignedAgentUid?: string;
  assignedAgentName?: string;
  status?: string;
  notes?: string;
}

export interface IRecordFeedbackPayload {
  rating: number; // 1 - 5
  clientFeedback?: string;
  followUpAction?: string;
  followUpDate?: string;
  followUpTime?: string;
  scheduleFollowUp?: boolean;
  notes?: string;
}

export interface IListSiteVisitsQuery {
  page?: number;
  limit?: number;
  filter?: 'today' | 'upcoming' | 'completed' | 'all' | string;
  status?: string;
  leadUid?: string;
  propertyUid?: string;
  search?: string;
  todayDate?: string;
}

export interface ISiteVisitListResponse {
  data: ISiteVisitItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  counts: {
    all: number;
    today: number;
    upcoming: number;
    completed: number;
  };
}

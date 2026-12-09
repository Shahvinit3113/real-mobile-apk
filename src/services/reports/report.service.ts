import { apiClient } from '../api/apiClient';
import { ENDPOINTS } from '../../config';

export interface IPlatformReportSummary {
  totalOrganizations: number;
  activeOrganizations: number;
  totalUsers: number;
  totalPlans: number;
}

export interface IAgencyReportSummary {
  properties: {
    total: number;
    available: number;
  };
  leads: {
    total: number;
  };
  visits: {
    total: number;
  };
  followUps: {
    total: number;
  };
  deals: {
    total: number;
    totalValue: number;
  };
  contacts: {
    total: number;
  };
  teamUsers: {
    total: number;
  };
}

class ReportService {
  async getPlatformSummary(): Promise<IPlatformReportSummary> {
    const res = await apiClient.get<IPlatformReportSummary>(ENDPOINTS.REPORTS.PLATFORM);
    return (
      res.data ?? {
        totalOrganizations: 0,
        activeOrganizations: 0,
        totalUsers: 0,
        totalPlans: 0,
      }
    );
  }

  async getAgencySummary(): Promise<IAgencyReportSummary> {
    const res = await apiClient.get<IAgencyReportSummary>(ENDPOINTS.REPORTS.AGENCY);
    return (
      res.data ?? {
        properties: { total: 0, available: 0 },
        leads: { total: 0 },
        visits: { total: 0 },
        followUps: { total: 0 },
        deals: { total: 0, totalValue: 0 },
        contacts: { total: 0 },
        teamUsers: { total: 0 },
      }
    );
  }
}

export const reportService = new ReportService();

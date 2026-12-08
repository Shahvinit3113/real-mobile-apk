import { apiClient } from '../../../services/api/apiClient';
import { ENDPOINTS } from '../../../config';
import {
  IContactItem,
  ICreateContactPayload,
  IUpdateContactPayload,
  IListContactsQuery,
  IContactListResponse,
} from '../interfaces/contact.interface';

function mapContactItem(row: any): IContactItem {
  return {
    uid: row.uid || '',
    tenantUid: row.tenantUid || row.tenant_uid || '',
    name: row.name || 'Contact',
    type: row.type || 'buyer',
    phone: row.phone || '',
    email: row.email ?? null,
    company: row.company ?? null,
    city: row.city ?? null,
    notes: row.notes ?? null,
    source: row.source || 'contact',
    sourceUid: row.sourceUid ?? row.source_uid ?? null,
    contextLabel: row.contextLabel ?? row.context_label ?? null,
    createdAt: row.createdAt || row.created_at || new Date().toISOString(),
  };
}

class ContactService {
  async listContacts(query: IListContactsQuery = {}): Promise<IContactListResponse> {
    const params: Record<string, any> = {};
    if (query.type) params.type = query.type;
    if (query.search) params.search = query.search;

    const res = await apiClient.get<any>(ENDPOINTS.CONTACTS.BASE, { params });
    const payload = res.data?.data || res.data || [];
    const list = Array.isArray(payload) ? payload : [];
    const rawCounts = (res as any)?.counts || (res.data as any)?.counts;

    return {
      data: list.map(mapContactItem),
      counts: rawCounts
        ? {
            all: Number(rawCounts.all ?? list.length),
            buyer: Number(rawCounts.buyer ?? 0),
            owner: Number(rawCounts.owner ?? 0),
            developer: Number(rawCounts.developer ?? 0),
            channel_partner: Number(rawCounts.channel_partner ?? 0),
          }
        : {
            all: list.length,
            buyer: 0,
            owner: 0,
            developer: 0,
            channel_partner: 0,
          },
    };
  }

  async createContact(payload: ICreateContactPayload): Promise<IContactItem> {
    const res = await apiClient.post<any>(ENDPOINTS.CONTACTS.BASE, payload);
    return mapContactItem(res.data?.data || res.data);
  }

  async updateContact(uid: string, payload: IUpdateContactPayload): Promise<IContactItem> {
    const res = await apiClient.put<any>(`${ENDPOINTS.CONTACTS.BASE}/${uid}`, payload);
    return mapContactItem(res.data?.data || res.data);
  }

  async deleteContact(uid: string): Promise<void> {
    await apiClient.delete(`${ENDPOINTS.CONTACTS.BASE}/${uid}`);
  }
}

export const contactService = new ContactService();

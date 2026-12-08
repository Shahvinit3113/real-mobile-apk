export type ContactType = 'buyer' | 'owner' | 'developer' | 'channel_partner' | 'other';

export interface IContactItem {
  uid: string;
  tenantUid: string;
  name: string;
  type: ContactType;
  phone: string;
  email?: string | null;
  company?: string | null;
  city?: string | null;
  notes?: string | null;
  source: 'contact' | 'lead' | 'property';
  sourceUid?: string | null;
  contextLabel?: string | null;
  createdAt: string;
}

export interface ICreateContactPayload {
  name: string;
  type?: ContactType;
  phone: string;
  email?: string | null;
  company?: string | null;
  city?: string | null;
  notes?: string | null;
}

export interface IUpdateContactPayload {
  name?: string;
  type?: ContactType;
  phone?: string;
  email?: string | null;
  company?: string | null;
  city?: string | null;
  notes?: string | null;
}

export interface IListContactsQuery {
  type?: string;
  search?: string;
}

export interface IContactCounts {
  all: number;
  buyer: number;
  owner: number;
  developer: number;
  channel_partner: number;
}

export interface IContactListResponse {
  data: IContactItem[];
  counts: IContactCounts;
}

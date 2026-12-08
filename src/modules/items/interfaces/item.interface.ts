export interface IItem {
  id: number;
  uid: string;
  tenant_uid: string;
  title: string;
  description?: string | null;
  status: string;
  created_at: string | Date;
  updated_at: string | Date;
}

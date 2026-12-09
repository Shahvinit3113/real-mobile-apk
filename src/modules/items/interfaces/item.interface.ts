export interface IItem {
  uid: string;
  name: string;
  sku: string | null;
  description: string | null;
  price: number;
  status: string;
  isActive: number;
  isDeleted: number;
  createdAt: string;
}

export interface IItemListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'deleted' | 'all';
}

export interface ICreateItemPayload {
  name: string;
  sku?: string;
  description?: string;
  price?: number;
  status?: string;
}

export interface IUpdateItemPayload {
  name?: string;
  sku?: string;
  description?: string;
  price?: number;
  status?: string;
  isActive?: number;
}

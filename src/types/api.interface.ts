export interface IApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  error?: any;
}

export interface IApiError {
  success: false;
  message: string;
  statusCode?: number;
  errors?: Record<string, string[]>;
}

export interface IPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

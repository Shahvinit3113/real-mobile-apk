import { apiClient } from '../api/apiClient';
import { ENDPOINTS, resolveApiFileUrl } from '../../config';
import { PickedUploadFile } from '../../utils/mediaPicker';

export interface IUploadedFileResult {
  url: string;
  path: string;
  originalName: string;
  mimeType: string;
  size: number;
}

function normalizeUploadedItem(raw: any): IUploadedFileResult {
  return {
    url: resolveApiFileUrl(raw?.url || raw?.path || ''),
    path: String(raw?.path || ''),
    originalName: String(raw?.originalName || ''),
    mimeType: String(raw?.mimeType || ''),
    size: Number(raw?.size || 0),
  };
}

class UploadService {
  async uploadFiles(
    files: PickedUploadFile[],
    folder: string = 'general'
  ): Promise<IUploadedFileResult[]> {
    if (!files.length) return [];

    const formData = new FormData();
    formData.append('folder', folder);
    files.forEach(file => {
      formData.append('files', {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as any);
    });

    const response = await apiClient.post<any>(ENDPOINTS.UPLOADS.BASE, formData);
    const data = (response as any)?.data;
    const rawList = Array.isArray(data?.files)
      ? data.files
      : data?.url
      ? [data]
      : Array.isArray(data)
      ? data
      : [];

    return rawList.map(normalizeUploadedItem);
  }

  async uploadSingleFile(
    file: PickedUploadFile,
    folder: string = 'general'
  ): Promise<IUploadedFileResult> {
    const uploaded = await this.uploadFiles([file], folder);
    if (!uploaded[0]) {
      throw new Error('File upload did not return a URL.');
    }
    return uploaded[0];
  }

  async deleteUploadedFile(urlOrPath: string): Promise<void> {
    await apiClient.delete(ENDPOINTS.UPLOADS.BASE, {
      params: { link: urlOrPath },
    });
  }
}

export const uploadService = new UploadService();

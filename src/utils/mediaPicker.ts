import { NativeModules, Platform } from 'react-native';

export interface PickedUploadFile {
  uri: string;
  name: string;
  type: string;
  size?: number | null;
}

export const MAX_PROPERTY_IMAGES = 5;
export const MAX_UPLOAD_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_FILE_SIZE_LABEL = '10 MB';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif']);

interface NativeMediaPickerModule {
  pickImages(maxCount: number): Promise<PickedUploadFile[]>;
  pickFiles(mimeTypes: string[] | null, allowMultiple: boolean, maxCount: number): Promise<PickedUploadFile[]>;
}

function getNativeMediaPicker(): NativeMediaPickerModule | undefined {
  return NativeModules.MediaPickerModule as NativeMediaPickerModule | undefined;
}

function getExtension(fileName: string): string {
  const match = fileName.trim().match(/\.([^.]+)$/);
  return match?.[1]?.toLowerCase() || '';
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function isPickerCancelledError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const msg = (error as { message?: string } | null)?.message || '';
  return code === 'E_PICKER_CANCELLED' || /cancel/i.test(msg);
}

export async function pickPropertyImages(maxCount: number = MAX_PROPERTY_IMAGES): Promise<PickedUploadFile[]> {
  if (Platform.OS !== 'android') {
    throw new Error('Image picker is currently configured for Android.');
  }

  const picker = getNativeMediaPicker();
  if (!picker?.pickImages) {
    throw new Error('MediaPickerModule is unavailable. Please rebuild the Android app.');
  }

  const limit = Math.max(1, Math.min(MAX_PROPERTY_IMAGES, maxCount));
  const files = await picker.pickImages(limit);
  const selected = Array.isArray(files) ? files.slice(0, limit) : [];

  if (selected.length === 0) {
    throw Object.assign(new Error('No images were selected.'), { code: 'E_PICKER_CANCELLED' });
  }

  return selected.map(file => {
    if (
      typeof file.size === 'number' &&
      Number.isFinite(file.size) &&
      file.size > MAX_UPLOAD_FILE_SIZE_BYTES
    ) {
      throw new Error(
        `"${file.name}" is ${formatFileSize(file.size)}. Maximum allowed file size is ${MAX_UPLOAD_FILE_SIZE_LABEL}.`
      );
    }

    const ext = getExtension(file.name);
    const mime = (file.type || '').toLowerCase();
    const isImageMime = mime.startsWith('image/');
    if (!isImageMime && (!ext || !ALLOWED_IMAGE_EXTENSIONS.has(ext))) {
      throw new Error(`Unsupported file "${file.name}". Allowed formats: JPG, PNG, WEBP.`);
    }

    return {
      uri: file.uri,
      name: file.name || `property-${Date.now()}.jpg`,
      type: mime === 'image/jpg' ? 'image/jpeg' : mime || 'image/jpeg',
      size: file.size ?? null,
    };
  });
}

export async function pickUploadFiles(options?: {
  mimeTypes?: string[];
  allowMultiple?: boolean;
  maxCount?: number;
}): Promise<PickedUploadFile[]> {
  if (Platform.OS !== 'android') {
    throw new Error('File picker is currently configured for Android.');
  }

  const picker = getNativeMediaPicker();
  if (!picker?.pickFiles) {
    throw new Error('MediaPickerModule is unavailable. Please rebuild the Android app.');
  }

  const allowMultiple = options?.allowMultiple ?? false;
  const maxCount = allowMultiple ? Math.max(1, options?.maxCount ?? 5) : 1;
  const files = await picker.pickFiles(options?.mimeTypes ?? null, allowMultiple, maxCount);

  return (Array.isArray(files) ? files.slice(0, maxCount) : []).map(file => {
    if (
      typeof file.size === 'number' &&
      Number.isFinite(file.size) &&
      file.size > MAX_UPLOAD_FILE_SIZE_BYTES
    ) {
      throw new Error(
        `"${file.name}" is ${formatFileSize(file.size)}. Maximum allowed file size is ${MAX_UPLOAD_FILE_SIZE_LABEL}.`
      );
    }
    return {
      uri: file.uri,
      name: file.name || `file-${Date.now()}`,
      type: file.type || 'application/octet-stream',
      size: file.size ?? null,
    };
  });
}

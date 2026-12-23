import { NativeModules, Platform } from 'react-native';
import { API_ORIGIN, resolveApiFileUrl } from '../src/config';
import { apiClient } from '../src/services/api/apiClient';
import { propertyService } from '../src/modules/properties/services/property.service';
import { uploadService } from '../src/services/uploads/upload.service';
import { MAX_PROPERTY_IMAGES, pickPropertyImages } from '../src/utils/mediaPicker';

describe('resolveApiFileUrl', () => {
  test('rewrites loopback URLs and relative public paths against API_ORIGIN while following external/changed URLs', () => {
    expect(resolveApiFileUrl('')).toBe('');
    expect(resolveApiFileUrl('http://localhost:5000/public/uploads/properties/1/a.jpg')).toBe(
      `${API_ORIGIN}/public/uploads/properties/1/a.jpg`
    );
    expect(resolveApiFileUrl('/public/uploads/properties/1/a.jpg')).toBe(
      `${API_ORIGIN}/public/uploads/properties/1/a.jpg`
    );
    expect(resolveApiFileUrl('properties/1/a.jpg')).toBe(
      `${API_ORIGIN}/public/uploads/properties/1/a.jpg`
    );
    // Preserves CDN / S3 / updated backend links directly
    expect(resolveApiFileUrl('https://cdn.example.com/media/prop-1.jpg')).toBe(
      'https://cdn.example.com/media/prop-1.jpg'
    );
  });
});

describe('mediaPicker & uploadService', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    delete NativeModules.MediaPickerModule;
    jest.restoreAllMocks();
  });

  test('pickPropertyImages enforces max 5 limit and validates size/type', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    const pickImages = jest.fn().mockResolvedValue([
      { uri: 'file:///cache/1.jpg', name: '1.jpg', type: 'image/jpeg', size: 1024 },
      { uri: 'file:///cache/2.png', name: '2.png', type: 'image/png', size: 2048 },
    ]);
    NativeModules.MediaPickerModule = { pickImages, pickFiles: jest.fn() };

    const picked = await pickPropertyImages(10);
    expect(pickImages).toHaveBeenCalledWith(MAX_PROPERTY_IMAGES);
    expect(picked).toHaveLength(2);
  });

  test('pickPropertyImages rejects files over 10 MB', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    NativeModules.MediaPickerModule = {
      pickImages: jest.fn().mockResolvedValue([
        { uri: 'file:///cache/huge.jpg', name: 'huge.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024 },
      ]),
      pickFiles: jest.fn(),
    };

    await expect(pickPropertyImages(5)).rejects.toThrow('Maximum allowed file size is 10 MB');
  });

  test('uploadService sends FormData and resolves returned URLs', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
      success: true,
      data: {
        url: '/public/uploads/general/file1.jpg',
        path: 'general/file1.jpg',
        files: [
          {
            url: '/public/uploads/general/file1.jpg',
            path: 'general/file1.jpg',
            originalName: 'file1.jpg',
            mimeType: 'image/jpeg',
            size: 1200,
          },
        ],
      },
    } as any);

    const res = await uploadService.uploadFiles([
      { uri: 'file:///cache/file1.jpg', name: 'file1.jpg', type: 'image/jpeg', size: 1200 },
    ]);

    expect(postSpy).toHaveBeenCalledWith('/uploads', expect.any(FormData));
    expect(res[0]?.url).toBe(`${API_ORIGIN}/public/uploads/general/file1.jpg`);
  });
});

describe('propertyService FormData multi-upload', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('createProperty posts FormData and normalizes up to 5 returned image URLs', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
      success: true,
      data: {
        property: {
          uid: 'prop-1',
          title: 'Skyline Villa',
          coverImageUrl: 'http://localhost:5000/public/uploads/properties/prop-1/images/1.jpg',
          images: [
            { url: '/public/uploads/properties/prop-1/images/1.jpg', sortOrder: 0 },
            { url: 'https://cdn.example.com/properties/prop-1/2.jpg', sortOrder: 1 },
          ],
        },
      },
    } as any);

    const created = await propertyService.createProperty({
      title: 'Skyline Villa',
      price: 5500000,
      locality: 'Bandra',
      city: 'Mumbai',
      state: 'Maharashtra',
      newImages: [
        { uri: 'file:///cache/1.jpg', name: '1.jpg', type: 'image/jpeg' },
        { uri: 'file:///cache/2.jpg', name: '2.jpg', type: 'image/jpeg' },
      ],
    });

    expect(postSpy).toHaveBeenCalledWith('/properties', expect.any(FormData));
    expect(created.coverImageUrl).toBe(`${API_ORIGIN}/public/uploads/properties/prop-1/images/1.jpg`);
    expect(created.images[1]?.url).toBe('https://cdn.example.com/properties/prop-1/2.jpg');
  });
});

/**
 * Storage Service
 * Provides storage abstraction for authentication tokens and cached user data.
 * Can be backed by AsyncStorage or Keychain when installed.
 */

class StorageService {
  private cache: Map<string, string> = new Map();

  async setItem(key: string, value: string): Promise<void> {
    this.cache.set(key, value);
  }

  async getItem(key: string): Promise<string | null> {
    return this.cache.get(key) ?? null;
  }

  async removeItem(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }
}

export const storageService = new StorageService();

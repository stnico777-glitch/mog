import AsyncStorage from '@react-native-async-storage/async-storage';

const inMemoryStorage = new Map<string, string>();
let didWarn = false;

function warnStorageFallback(error: unknown) {
  if (didWarn) return;
  didWarn = true;
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`AsyncStorage unavailable. Using in-memory fallback. ${message}`);
}

export const safeAsyncStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const value = await AsyncStorage.getItem(key);
      return value ?? inMemoryStorage.get(key) ?? null;
    } catch (error) {
      warnStorageFallback(error);
      return inMemoryStorage.get(key) ?? null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    inMemoryStorage.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      warnStorageFallback(error);
    }
  },
  async removeItem(key: string): Promise<void> {
    inMemoryStorage.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      warnStorageFallback(error);
    }
  },
};

export const supabaseStorage = {
  getItem: (key: string) => safeAsyncStorage.getItem(key),
  setItem: (key: string, value: string) => safeAsyncStorage.setItem(key, value),
  removeItem: (key: string) => safeAsyncStorage.removeItem(key),
};

import { logger } from './logger';

type StorageType = 'local' | 'session' | 'memory';

interface StorageOptions {
  type?: StorageType;
  prefix?: string;
  serialize?: boolean;
}

class StorageManager {
  private memoryStorage: Map<string, any>;
  private readonly prefix: string;

  constructor(options: StorageOptions = {}) {
    this.memoryStorage = new Map();
    this.prefix = options.prefix || 'app:';
  }

  private getStorage(type: StorageType = 'local'): Storage | Map<string, any> {
    switch (type) {
      case 'local':
        return window.localStorage;
      case 'session':
        return window.sessionStorage;
      case 'memory':
        return this.memoryStorage;
      default:
        return window.localStorage;
    }
  }

  private getKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  set(key: string, value: any, options: StorageOptions = {}): void {
    const storage = this.getStorage(options.type);
    const fullKey = this.getKey(key);

    try {
      const serializedValue = options.serialize !== false ? JSON.stringify(value) : String(value);
      
      if (storage instanceof Map) {
        storage.set(fullKey, value);
      } else {
        storage.setItem(fullKey, serializedValue);
      }

      logger.debug(`Storage set: ${fullKey}`, { type: options.type });
    } catch (error) {
      logger.error(`Failed to set storage: ${fullKey}`, error as Error);
      
      // Fallback to memory storage
      if (!(storage instanceof Map)) {
        this.memoryStorage.set(fullKey, value);
      }
    }
  }

  get<T>(key: string, options: StorageOptions = {}): T | null {
    const storage = this.getStorage(options.type);
    const fullKey = this.getKey(key);

    try {
      let value: string | null | any;
      
      if (storage instanceof Map) {
        value = storage.get(fullKey);
      } else {
        value = storage.getItem(fullKey);
      }

      if (value === null) return null;

      return options.serialize !== false ? JSON.parse(value) : value;
    } catch (error) {
      logger.error(`Failed to get storage: ${fullKey}`, error as Error);
      return null;
    }
  }

  remove(key: string, options: StorageOptions = {}): void {
    const storage = this.getStorage(options.type);
    const fullKey = this.getKey(key);

    try {
      if (storage instanceof Map) {
        storage.delete(fullKey);
      } else {
        storage.removeItem(fullKey);
      }

      logger.debug(`Storage removed: ${fullKey}`, { type: options.type });
    } catch (error) {
      logger.error(`Failed to remove storage: ${fullKey}`, error as Error);
    }
  }

  clear(options: StorageOptions = {}): void {
    const storage = this.getStorage(options.type);

    try {
      if (storage instanceof Map) {
        storage.clear();
      } else {
        const keys = Object.keys(storage);
        keys.forEach(key => {
          if (key.startsWith(this.prefix)) {
            storage.removeItem(key);
          }
        });
      }

      logger.debug('Storage cleared', { type: options.type });
    } catch (error) {
      logger.error('Failed to clear storage', error as Error);
    }
  }

  has(key: string, options: StorageOptions = {}): boolean {
    const storage = this.getStorage(options.type);
    const fullKey = this.getKey(key);

    if (storage instanceof Map) {
      return storage.has(fullKey);
    }
    return storage.getItem(fullKey) !== null;
  }

  keys(options: StorageOptions = {}): string[] {
    const storage = this.getStorage(options.type);

    if (storage instanceof Map) {
      return Array.from(storage.keys())
        .filter(key => key.startsWith(this.prefix))
        .map(key => key.slice(this.prefix.length));
    }

    return Object.keys(storage)
      .filter(key => key.startsWith(this.prefix))
      .map(key => key.slice(this.prefix.length));
  }
}

export const storage = new StorageManager();
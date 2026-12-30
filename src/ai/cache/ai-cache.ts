import type {Answer} from '../helpers/inference';
type CacheEntry = {
  response: Answer;
  expiresAt: number;
};

class AiCache {
  private cache = new Map<string, CacheEntry>();

  get(key: string): Answer | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.response;
  }

  set(key: string, response: Answer, ttlMs: number = 5 * 60 * 1000): void {
    if(this.cache.size >= 128) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, {
      response,
      expiresAt: Date.now() + ttlMs,
    });
  }

  clear(): void {
    this.cache.clear();
  }
}

export const aiCache = new AiCache();

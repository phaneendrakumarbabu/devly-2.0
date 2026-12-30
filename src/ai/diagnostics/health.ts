export type ModelUsage = {
  model: string;
  provider: 'ollama' | 'gemini' | 'other';
  requests: number;
  errors: number;
  fallbacks: number;
  cacheHits: number;
  totalLatencyMs: number;
  lastLatencyMs: number;
  lastUsed: string | null;
};

export type RecentRequest = {
  timestamp: string;
  model: string;
  provider: 'ollama' | 'gemini' | 'other';
  feature: string;
  latencyMs: number;
  fallbackUsed: boolean;
  cacheHit: boolean;
  ok: boolean;
  error?: string;
};

export type HealthStats = {
  currentModel: string;
  workingStatus: 'healthy' | 'unhealthy' | 'degraded';
  lastLatencyMs: number;
  fallbackCount: number;
  totalRequests: number;
  totalRetries: number;
  cacheHitCount: number;
  lastError: string | null;
  quotaErrorDetected: boolean;
  lastRequestTime: string | null;
  byModel: Record<string, ModelUsage>;
  recentRequests: RecentRequest[];
};

const shared = globalThis as typeof globalThis & { devlyAiHealth?: HealthStats };

const stats: HealthStats = (shared.devlyAiHealth ??= {
  currentModel: 'llama3.2:latest',
  workingStatus: 'healthy',
  lastLatencyMs: 0,
  fallbackCount: 0,
  totalRequests: 0,
  totalRetries: 0,
  cacheHitCount: 0,
  lastError: null,
  quotaErrorDetected: false,
  lastRequestTime: null,
  byModel: {},
  recentRequests: [],
});

function inferProvider(model: string): 'ollama' | 'gemini' | 'other' {
  const lower = model.toLowerCase();
  if (lower.includes('gemini') || lower.startsWith('googleai/')) return 'gemini';
  if (lower.includes('llama') || lower.includes('qwen') || lower.includes('deepseek') || lower.startsWith('ollama')) {
    return 'ollama';
  }
  return 'other';
}

export function getHealthStats(): HealthStats {
  return {
    ...stats,
    byModel: Object.fromEntries(Object.entries(stats.byModel).map(([k, v]) => [k, { ...v }])),
    recentRequests: stats.recentRequests.map((r) => ({ ...r })),
  };
}

export function updateHealthStats(update: Partial<HealthStats>) {
  Object.assign(stats, update);
}

export function recordRequestStats(
  model: string,
  latency: number,
  retries: number,
  fallbackUsed: boolean,
  cacheHit: boolean,
  error: Error | null,
  feature = 'general'
) {
  const now = new Date().toISOString();
  const provider = inferProvider(model);

  stats.totalRequests++;
  stats.currentModel = model;
  stats.lastLatencyMs = latency;
  stats.totalRetries += retries;
  if (fallbackUsed) stats.fallbackCount++;
  if (cacheHit) stats.cacheHitCount++;
  stats.lastRequestTime = now;

  const existing = (stats.byModel[model] ??= {
    model,
    provider,
    requests: 0,
    errors: 0,
    fallbacks: 0,
    cacheHits: 0,
    totalLatencyMs: 0,
    lastLatencyMs: 0,
    lastUsed: null,
  });
  existing.requests++;
  existing.totalLatencyMs += latency;
  existing.lastLatencyMs = latency;
  existing.lastUsed = now;
  if (fallbackUsed) existing.fallbacks++;
  if (cacheHit) existing.cacheHits++;
  if (error) existing.errors++;

  stats.recentRequests.unshift({
    timestamp: now,
    model,
    provider,
    feature,
    latencyMs: latency,
    fallbackUsed,
    cacheHit,
    ok: !error,
    ...(error ? { error: error.message.slice(0, 180) } : {}),
  });
  if (stats.recentRequests.length > 15) {
    stats.recentRequests.length = 15;
  }

  if (error) {
    stats.lastError = error.message;
    const errMsg = error.message.toUpperCase();
    if (
      errMsg.includes('RESOURCE_EXHAUSTED') ||
      errMsg.includes('429') ||
      errMsg.includes('QUOTA')
    ) {
      stats.quotaErrorDetected = true;
      stats.workingStatus = 'degraded';
    } else {
      stats.workingStatus = 'unhealthy';
    }
  } else {
    stats.workingStatus = 'healthy';
  }
}

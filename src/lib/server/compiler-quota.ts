/**
 * Lightweight in-process sliding-window rate limiter and daily UTC quota tracker
 * for /api/compiler (protects the JDoodle free-tier limit of 200 runs/day).
 */

export const JDOODLE_DAILY_LIMIT = 200;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;

type CompilerQuotaState = {
  utcDate: string;
  dailyUsed: number;
  hitsByKey: Map<string, number[]>;
};

const g = globalThis as typeof globalThis & { __devlyCompilerQuota?: CompilerQuotaState };

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function getState(): CompilerQuotaState {
  const today = todayUtc();
  if (!g.__devlyCompilerQuota) {
    g.__devlyCompilerQuota = { utcDate: today, dailyUsed: 0, hitsByKey: new Map() };
  } else if (g.__devlyCompilerQuota.utcDate !== today) {
    g.__devlyCompilerQuota.utcDate = today;
    g.__devlyCompilerQuota.dailyUsed = 0;
  }
  return g.__devlyCompilerQuota;
}

export type RateLimitResult =
  | { allowed: true; remainingWindow: number; dailyUsed: number; dailyLimit: number }
  | { allowed: false; reason: 'rate_limit' | 'daily_quota'; retryAfterSec: number; dailyUsed: number; dailyLimit: number };

export function checkCompilerLimit(clientKey: string): RateLimitResult {
  const state = getState();
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  // Prune stale timestamps for this client
  const recent = (state.hitsByKey.get(clientKey) ?? []).filter((t) => t > cutoff);

  // Opportunistic cleanup when map grows large
  if (state.hitsByKey.size > 500) {
    for (const [k, list] of state.hitsByKey.entries()) {
      const kept = list.filter((t) => t > cutoff);
      if (kept.length === 0) state.hitsByKey.delete(k);
      else state.hitsByKey.set(k, kept);
    }
  }

  if (recent.length >= MAX_PER_WINDOW) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    state.hitsByKey.set(clientKey, recent);
    return { allowed: false, reason: 'rate_limit', retryAfterSec, dailyUsed: state.dailyUsed, dailyLimit: JDOODLE_DAILY_LIMIT };
  }

  if (state.dailyUsed >= JDOODLE_DAILY_LIMIT) {
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    const retryAfterSec = Math.max(60, Math.ceil((tomorrow.getTime() - now) / 1000));
    return { allowed: false, reason: 'daily_quota', retryAfterSec, dailyUsed: state.dailyUsed, dailyLimit: JDOODLE_DAILY_LIMIT };
  }

  recent.push(now);
  state.hitsByKey.set(clientKey, recent);
  return {
    allowed: true,
    remainingWindow: MAX_PER_WINDOW - recent.length,
    dailyUsed: state.dailyUsed,
    dailyLimit: JDOODLE_DAILY_LIMIT,
  };
}

export function recordCompilerRun() {
  const state = getState();
  state.dailyUsed += 1;
}

export function getCompilerQuotaStats() {
  const state = getState();
  return {
    utcDate: state.utcDate,
    dailyUsed: state.dailyUsed,
    dailyLimit: JDOODLE_DAILY_LIMIT,
    maxPerMinute: MAX_PER_WINDOW,
  };
}

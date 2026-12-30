import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticatedLearner } from '@/lib/server/learner';
import { getHealthStats } from '@/ai/diagnostics/health';
import { defaultMode } from '@/ai/helpers/inference';
import { VERIFIED_FALLBACK_MODELS } from '@/ai/fallback/model-fallback';
import {
  probePostgres,
  readAdminSettingsSync,
  writeAdminSettings,
  type PersistedAdminSettings,
} from '@/lib/server/admin-config';
import { getCompilerQuotaStats } from '@/lib/server/compiler-quota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const settingsPatchSchema = z.object({
  showModelIndicator: z.boolean().optional(),
  preferredOllamaModel: z
    .string()
    .regex(/^[a-z0-9_.:-]+$/i)
    .refine((s) => !/cloud/i.test(s), 'Local model only')
    .nullable()
    .optional(),
}).strict();

const cacheHeaders = { 'Cache-Control': 'private, no-store' };

async function getAdminStatus(req: NextRequest) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const adminUid = process.env.DEVLY_ADMIN_UID;
  if (!projectId || !adminUid) return { authenticated: false, isAdmin: false };

  const learner = await authenticatedLearner(req);
  if (!learner) return { authenticated: false, isAdmin: false };

  const prefix = `firebase:${projectId}:`;
  const uid = learner.startsWith(prefix) ? learner.slice(prefix.length) : '';
  return { authenticated: true, isAdmin: Boolean(uid && uid === adminUid) };
}

async function probeOllama() {
  try {
    const res = await fetch('http://127.0.0.1:11434/api/tags', {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { reachable: false, models: [] };
    const data = await res.json();
    const models = Array.isArray(data?.models)
      ? data.models.map((m: any) => ({
          name: String(m.name ?? ''),
          parameterSize: String(m.details?.parameter_size ?? ''),
          quantization: String(m.details?.quantization_level ?? ''),
          sizeGb: typeof m.size === 'number' ? Number((m.size / 1e9).toFixed(2)) : null,
        }))
      : [];
    return { reachable: true, models };
  } catch {
    return { reachable: false, models: [] };
  }
}

async function buildPayload(settings: PersistedAdminSettings) {
  const postgres = await probePostgres();
  const compilerQuota = getCompilerQuotaStats();
  if (!settings.showModelIndicator) {
    return {
      isAdmin: true,
      showModelIndicator: false,
      preferredOllamaModel: settings.preferredOllamaModel ?? null,
      runtime: {
        aiMode: defaultMode(),
        geminiConfigured: Boolean(
          process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY
        ),
        ollamaReachable: false,
        ollamaModels: [],
        postgres,
        compilerQuota,
        configured: {
          ollamaFast: process.env.DEVLY_OLLAMA_FAST_MODEL || 'llama3.2:latest',
          ollamaCoding: process.env.DEVLY_OLLAMA_MODEL || 'qwen2.5-coder:7b',
          geminiFallbackList: VERIFIED_FALLBACK_MODELS,
        },
      },
    };
  }
  const ollama = await probeOllama();
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY
  );
  return {
    isAdmin: true,
    showModelIndicator: true,
    preferredOllamaModel: settings.preferredOllamaModel ?? null,
    health: getHealthStats(),
    runtime: {
      aiMode: defaultMode(),
      geminiConfigured,
      ollamaReachable: ollama.reachable,
      ollamaModels: ollama.models,
      postgres,
      compilerQuota,
      configured: {
        ollamaFast: process.env.DEVLY_OLLAMA_FAST_MODEL || 'llama3.2:latest',
        ollamaCoding: process.env.DEVLY_OLLAMA_MODEL || 'qwen2.5-coder:7b',
        geminiFallbackList: VERIFIED_FALLBACK_MODELS,
      },
    },
  };
}

export async function GET(req: NextRequest) {
  const { isAdmin } = await getAdminStatus(req);
  if (!isAdmin) {
    return NextResponse.json({ isAdmin: false }, { status: 200, headers: cacheHeaders });
  }
  return NextResponse.json(await buildPayload(readAdminSettingsSync()), { status: 200, headers: cacheHeaders });
}

export async function POST(req: NextRequest) {
  const { authenticated, isAdmin } = await getAdminStatus(req);
  if (!authenticated) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401, headers: cacheHeaders });
  }
  if (!isAdmin) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403, headers: cacheHeaders });
  }

  const body = await req.json().catch(() => null);
  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400, headers: cacheHeaders });
  }

  const current = readAdminSettingsSync();
  const next: PersistedAdminSettings = {
    showModelIndicator:
      parsed.data.showModelIndicator !== undefined
        ? parsed.data.showModelIndicator
        : current.showModelIndicator,
  };
  const nextModel =
    parsed.data.preferredOllamaModel === undefined
      ? current.preferredOllamaModel
      : parsed.data.preferredOllamaModel ?? undefined;
  if (nextModel) next.preferredOllamaModel = nextModel;

  try {
    await writeAdminSettings(next);
  } catch (err) {
    console.error('[admin-settings] Failed to persist settings:', err);
    return NextResponse.json({ error: 'Could not save settings' }, { status: 500, headers: cacheHeaders });
  }

  return NextResponse.json(await buildPayload(next), { status: 200, headers: cacheHeaders });
}

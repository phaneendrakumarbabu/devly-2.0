'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Settings, Cpu, RefreshCw, CheckCircle2, AlertTriangle, XCircle,
  Cloud, HardDrive, Layers, ShieldCheck, ArrowRight, Database,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { HealthStats } from '@/ai/diagnostics/health';

type OllamaModelInfo = {
  name: string;
  parameterSize: string;
  quantization: string;
  sizeGb: number | null;
};

type RuntimeInfo = {
  aiMode: 'local' | 'auto' | 'cloud';
  geminiConfigured: boolean;
  ollamaReachable: boolean;
  ollamaModels: OllamaModelInfo[];
  postgres: { configured: boolean; reachable: boolean; target: string };
  compilerQuota?: { utcDate: string; dailyUsed: number; dailyLimit: number; maxPerMinute: number };
  configured: {
    ollamaFast: string;
    ollamaCoding: string;
    geminiFallbackList: string[];
  };
};

type AdminSettingsResponse = {
  isAdmin: boolean;
  showModelIndicator?: boolean;
  preferredOllamaModel?: string | null;
  health?: HealthStats;
  runtime?: RuntimeInfo;
};

const GEMINI_FLOWS = [
  { name: 'Code Analysis & Review', route: '/code-analysis', file: 'src/ai/flows/code-analysis-flow.ts', detail: 'Scores code quality, readability, Big-O complexity, and improvements (Zod-validated).' },
  { name: 'Personalized Roadmap', route: '/explore', file: 'src/ai/flows/personalized-roadmap.ts', detail: 'Generates structured multi-step learning roadmaps per domain.' },
  { name: 'Resource Summarizer', route: '/summarizer', file: 'src/ai/flows/ai-resource-summarizer.ts', detail: 'Condenses articles, docs, and technical text into concise summaries.' },
  { name: 'Project Idea Generator', route: '/project-generator', file: 'src/ai/flows/project-idea-generator.ts', detail: 'Creates tailored project ideas by stack, difficulty, and interest.' },
  { name: 'Career Advisor', route: '/career-paths', file: 'src/ai/flows/career-advisor-flow.ts', detail: 'Recommends developer career paths, skill gaps, and study plans.' },
  { name: 'Concept Explainer', route: '/explore', file: 'src/ai/flows/concept-explainer.ts', detail: 'Explains programming concepts with examples at learner level.' },
  { name: 'Tech News Bot ("Techie")', route: 'Header / global', file: 'src/ai/flows/tech-news-bot-flow.ts', detail: 'Answers tech news queries in structured JSON via the floating assistant.' },
];

const FEATURE_ROUTERS = [
  { feature: 'Shared Router (14 calls)', path: 'src/ai/helpers/inference.ts', defaultMode: 'DEVLY_AI_MODE (default: local)', detail: 'In auto mode: Gemini first for coding tasks or prompts > 4,200 chars; Ollama first otherwise. Caches 128 items / 2 min.' },
  { feature: 'Hybrid Coding Mentor', path: '/mentor & /compiler', defaultMode: 'Ollama only (selector)', detail: 'Uses qwen2.5-coder:7b for long (>1,800 chars), repeated (>=3), or recursion errors; llama3.2:latest otherwise; optional Gemini fallback.' },
  { feature: 'AI Tutor Chat', path: '/tutor', defaultMode: 'Ollama only (selector)', detail: 'Verified math traces + lesson retrieval; signed-in users can switch to Automatic or Gemini.' },
  { feature: 'Mock Interview Coach', path: '/placement', defaultMode: 'Ollama only (selector)', detail: 'Evaluates interview answers against structured rubric via x-devly-mode header (local / auto / cloud).' },
];

function formatModelName(model: string) {
  return model.replace(/^googleai\//, '');
}

function StatusIcon({ status }: { status: HealthStats['workingStatus'] }) {
  if (status === 'healthy') return <CheckCircle2 className="h-3.5 w-3.5 text-zinc-400" />;
  if (status === 'degraded') return <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />;
  return <XCircle className="h-3.5 w-3.5 text-red-500" />;
}

export function AdminSettings() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showModelIndicator, setShowModelIndicator] = useState(false);
  const [preferredOllamaModel, setPreferredOllamaModel] = useState<string>('');
  const [health, setHealth] = useState<HealthStats | null>(null);
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async (isManual = false) => {
    if (!user) {
      setIsAdmin(false);
      setHealth(null);
      setRuntime(null);
      return;
    }
    if (isManual) setRefreshing(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/settings', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data: AdminSettingsResponse = await res.json();
      setIsAdmin(data.isAdmin);
      if (data.isAdmin) {
        setShowModelIndicator(Boolean(data.showModelIndicator));
        setPreferredOllamaModel(data.preferredOllamaModel ?? '');
        setHealth(data.health ?? null);
        setRuntime(data.runtime ?? null);
      } else {
        setHealth(null);
        setRuntime(null);
      }
      setError(null);
    } catch {
      if (isManual) setError('Could not load admin settings.');
    } finally {
      if (isManual) setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useEffect(() => {
    if (!isAdmin || !showModelIndicator) return;
    const id = setInterval(() => {
      fetchSettings();
    }, 15000);
    return () => clearInterval(id);
  }, [isAdmin, showModelIndicator, fetchSettings]);

  const saveSettings = async (patch: { showModelIndicator?: boolean; preferredOllamaModel?: string | null }) => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const data: AdminSettingsResponse & { error?: string } = await res.json().catch(() => ({ isAdmin: true }));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update settings.');
      }
      setShowModelIndicator(Boolean(data.showModelIndicator));
      setPreferredOllamaModel(data.preferredOllamaModel ?? '');
      setHealth(data.health ?? null);
      setRuntime(data.runtime ?? null);
      setSavedNotice('Saved');
      setTimeout(() => setSavedNotice(''), 2000);
    } catch (err: any) {
      setError(err.message || 'Could not update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = (checked: boolean) => saveSettings({ showModelIndicator: checked });

  if (!isAdmin) return null;

  const statusColor =
    health?.workingStatus === 'degraded'
      ? 'bg-amber-500'
      : health?.workingStatus === 'unhealthy'
        ? 'bg-red-500'
        : 'bg-zinc-300';

  const modelRows = health ? Object.values(health.byModel).sort((a, b) => b.requests - a.requests) : [];

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) fetchSettings(true); }}>
      <div className="flex items-center gap-1.5">
        {showModelIndicator && health && (
          <DialogTrigger asChild>
            <button
              type="button"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-[var(--border)] bg-[var(--card)]/80 hover:bg-[var(--accent)] transition-colors"
              title={`Active AI model: ${health.currentModel} (${health.workingStatus})`}
            >
              <span className={`h-2 w-2 rounded-full ${statusColor}`} />
              <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="max-w-[150px] truncate">{formatModelName(health.currentModel)}</span>
            </button>
          </DialogTrigger>
        )}

        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-md"
            title="Admin settings"
            aria-label="Admin settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </DialogTrigger>
      </div>

      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-6">
            <span className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Admin LLM Settings & Usage
              {savedNotice && (
                <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-200">
                  ✓ {savedNotice}
                </span>
              )}
            </span>
            {showModelIndicator && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => fetchSettings(true)}
                disabled={refreshing}
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            )}
          </DialogTitle>
          <DialogDescription>
            Toggle active model visibility and inspect live Ollama/Gemini usage and routing across Devly.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="rounded-lg border p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="show-model-indicator" className="text-sm font-medium cursor-pointer">
                  Show active AI model & diagnostics
                </Label>
                <p className="text-xs text-muted-foreground">
                  Displays the header model pill and live LLM usage tabs below (admin only).
                </p>
              </div>
              <Switch
                id="show-model-indicator"
                checked={showModelIndicator}
                disabled={saving}
                onCheckedChange={handleToggle}
              />
            </div>
            <div className="pt-2.5 border-t grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <Label htmlFor="top-ollama-model" className="text-[11px] font-medium text-muted-foreground">
                  Default Local Ollama Model
                </Label>
                <select
                  id="top-ollama-model"
                  value={preferredOllamaModel}
                  disabled={saving}
                  onChange={(e) => saveSettings({ preferredOllamaModel: e.target.value || null })}
                  className="w-full rounded-md border bg-background px-2.5 py-1.5 text-xs"
                >
                  <option value="">Auto (llama3.2 fast / qwen2.5-coder coding)</option>
                  {(runtime?.ollamaModels?.length
                    ? runtime.ollamaModels.map((m) => m.name)
                    : ['llama3.2:latest', 'qwen2.5-coder:7b', 'deepseek-r1:8b']
                  ).map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Database className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                    PostgreSQL
                  </span>
                  <Badge variant="outline" className="text-[10px] flex items-center gap-1">
                    <span className={`h-1.5 w-1.5 rounded-full ${runtime?.postgres?.reachable ? 'bg-zinc-300' : 'bg-red-500'}`} />
                    {runtime?.postgres?.reachable
                      ? `Up (${runtime.postgres.target})`
                      : runtime?.postgres?.configured
                        ? `Offline (${runtime.postgres.target})`
                        : showModelIndicator ? 'Checking…' : 'Enable switch'}
                  </Badge>
                </div>
                {runtime?.compilerQuota && (
                  <div className="flex items-center justify-between rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs">
                    <span className="font-medium text-muted-foreground">JDoodle Quota (UTC)</span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        runtime.compilerQuota.dailyUsed >= runtime.compilerQuota.dailyLimit * 0.85
                          ? 'border-amber-500/40 text-amber-600 dark:text-amber-400'
                          : ''
                      }`}
                    >
                      {runtime.compilerQuota.dailyUsed} / {runtime.compilerQuota.dailyLimit} runs
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-500">
              {error}
            </div>
          )}

          {!showModelIndicator ? (
            <p className="text-xs text-muted-foreground px-1">
              Model visibility is currently <strong>hidden</strong>. Toggle the switch above to inspect live Ollama/Gemini usage and full routing details.
            </p>
          ) : (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="usage">Usage Log ({health?.totalRequests ?? 0})</TabsTrigger>
                <TabsTrigger value="gemini">Gemini & Routing</TabsTrigger>
              </TabsList>

              {/* ── Overview Tab ── */}
              <TabsContent value="overview" className="space-y-3 mt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5"><HardDrive className="h-3.5 w-3.5 text-zinc-400" /> Ollama (Local)</span>
                      <Badge variant="outline" className="text-[10px]">
                        {runtime?.ollamaReachable ? 'Running' : 'Offline'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Endpoint: <code>127.0.0.1:11434</code>
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor="preferred-ollama-model" className="text-[10px] font-semibold uppercase text-muted-foreground">
                        Default Local Model
                      </Label>
                      <select
                        id="preferred-ollama-model"
                        value={preferredOllamaModel}
                        disabled={saving}
                        onChange={(e) => saveSettings({ preferredOllamaModel: e.target.value || null })}
                        className="w-full rounded border bg-background px-2 py-1 text-[11px]"
                      >
                        <option value="">Auto (llama3.2 fast / qwen2.5-coder coding)</option>
                        {(runtime?.ollamaModels.length
                          ? runtime.ollamaModels.map((m) => m.name)
                          : ['llama3.2:latest', 'qwen2.5-coder:7b', 'deepseek-r1:8b']
                        ).map((name) => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                      </select>
                    </div>
                    {runtime?.ollamaModels.length ? (
                      <div className="space-y-1 pt-0.5">
                        {runtime.ollamaModels.map((m) => {
                          const role = preferredOllamaModel === m.name
                            ? 'Pinned'
                            : preferredOllamaModel
                              ? 'Available'
                              : m.name === runtime.configured.ollamaCoding
                                ? 'Coding'
                                : m.name === runtime.configured.ollamaFast
                                  ? 'Fast / General'
                                  : 'Available';
                          return (
                            <div key={m.name} className="flex items-center justify-between text-[11px] rounded bg-background/70 px-2 py-1 border">
                              <span className="font-mono truncate">{m.name}</span>
                              <span className="text-muted-foreground shrink-0 ml-2">
                                {m.parameterSize}{m.sizeGb ? ` · ${m.sizeGb}GB` : ''} · {role}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">No local models detected.</p>
                    )}
                  </div>

                  <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1.5"><Cloud className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" /> Google Gemini (Cloud)</span>
                      <Badge variant="outline" className="text-[10px]">
                        {runtime?.geminiConfigured ? 'Key Configured' : 'Missing Key'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Default server mode: <code className="font-semibold">{runtime?.aiMode ?? 'local'}</code>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Set <code>DEVLY_AI_MODE</code> to <code>local</code>, <code>auto</code>, or <code>cloud</code> in <code>.env.local</code>.
                    </p>
                    <div className="pt-1 space-y-1">
                      <p className="text-[10px] font-semibold uppercase text-muted-foreground">Fallback chain</p>
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        {(runtime?.configured.geminiFallbackList ?? []).map((m, idx) => (
                          <span key={m} className="flex items-center gap-1">
                            {idx > 0 && <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />}
                            <code className="rounded bg-background px-1.5 py-0.5 border">{formatModelName(m)}</code>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="pt-2 border-t mt-2 flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Database className="h-3.5 w-3.5 text-indigo-500" />
                        PostgreSQL
                      </span>
                      <Badge variant="outline" className="text-[10px] flex items-center gap-1">
                        <span className={`h-1.5 w-1.5 rounded-full ${runtime?.postgres?.reachable ? 'bg-zinc-300' : 'bg-red-500'}`} />
                        {runtime?.postgres?.reachable
                          ? `Up (${runtime.postgres.target})`
                          : runtime?.postgres?.configured
                            ? `Offline (${runtime.postgres.target})`
                            : 'Not set'}
                      </Badge>
                    </div>
                  </div>
                </div>

                {health && (
                  <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Cpu className="h-3.5 w-3.5 text-primary" />
                        Last Active Model
                      </span>
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-background px-2 py-0.5 font-mono text-[11px] border">
                          {health.currentModel}
                        </code>
                        <Badge variant="outline" className="flex items-center gap-1 capitalize text-[10px]">
                          <StatusIcon status={health.workingStatus} />
                          {health.workingStatus}
                        </Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <div className="rounded border bg-background/70 p-2">
                        <p className="text-[10px] text-muted-foreground uppercase">Requests</p>
                        <p className="text-sm font-semibold">{health.totalRequests}</p>
                      </div>
                      <div className="rounded border bg-background/70 p-2">
                        <p className="text-[10px] text-muted-foreground uppercase">Latency</p>
                        <p className="text-sm font-semibold">{health.lastLatencyMs} ms</p>
                      </div>
                      <div className="rounded border bg-background/70 p-2">
                        <p className="text-[10px] text-muted-foreground uppercase">Fallbacks</p>
                        <p className="text-sm font-semibold">{health.fallbackCount}</p>
                      </div>
                      <div className="rounded border bg-background/70 p-2">
                        <p className="text-[10px] text-muted-foreground uppercase">Cache Hits</p>
                        <p className="text-sm font-semibold">{health.cacheHitCount}</p>
                      </div>
                    </div>
                    {health.lastError && (
                      <p className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-600 dark:text-amber-400 break-words">
                        Last error: {health.lastError}
                      </p>
                    )}
                    {health.lastRequestTime && (
                      <p className="text-[10px] text-muted-foreground">
                        Last request: {new Date(health.lastRequestTime).toLocaleString()}
                      </p>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* ── Usage Log Tab ── */}
              <TabsContent value="usage" className="space-y-3 mt-3">
                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-xs font-semibold">Per-Model Usage Breakdown (current server session)</p>
                  {modelRows.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No LLM calls recorded yet since the server started.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="border-b text-muted-foreground text-left">
                            <th className="py-1.5 pr-2">Model</th>
                            <th className="py-1.5 pr-2">Provider</th>
                            <th className="py-1.5 pr-2 text-right">Calls</th>
                            <th className="py-1.5 pr-2 text-right">Err</th>
                            <th className="py-1.5 pr-2 text-right">Avg ms</th>
                            <th className="py-1.5 text-right">Fallbacks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {modelRows.map((m) => (
                            <tr key={m.model} className="border-b last:border-0">
                              <td className="py-1.5 pr-2 font-mono">{formatModelName(m.model)}</td>
                              <td className="py-1.5 pr-2 capitalize">{m.provider}</td>
                              <td className="py-1.5 pr-2 text-right font-semibold">{m.requests}</td>
                              <td className="py-1.5 pr-2 text-right">{m.errors}</td>
                              <td className="py-1.5 pr-2 text-right">{Math.round(m.totalLatencyMs / Math.max(1, m.requests))}</td>
                              <td className="py-1.5 text-right">{m.fallbacks}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-xs font-semibold">Recent Requests (last 15)</p>
                  {!health?.recentRequests.length ? (
                    <p className="text-xs text-muted-foreground">No requests recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {health.recentRequests.map((r, i) => (
                        <div key={`${r.timestamp}-${i}`} className="flex items-center justify-between gap-2 rounded border bg-muted/20 px-2.5 py-1.5 text-[11px]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px] capitalize">{r.feature}</Badge>
                              <code className="font-mono truncate">{formatModelName(r.model)}</code>
                              {r.fallbackUsed && <span className="text-amber-500 text-[10px]">fallback</span>}
                            </div>
                            {r.error && <p className="text-[10px] text-red-500 truncate mt-0.5">{r.error}</p>}
                          </div>
                          <div className="text-right shrink-0 text-muted-foreground">
                            <span className={r.ok ? 'text-zinc-400' : 'text-red-500'}>{r.latencyMs} ms</span>
                            <span className="block text-[10px]">{new Date(r.timestamp).toLocaleTimeString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* ── Gemini & Routing Map Tab ── */}
              <TabsContent value="gemini" className="space-y-3 mt-3">
                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
                    All 7 Genkit / Gemini Flows (via Shared Router)
                  </p>
                  <div className="space-y-1.5">
                    {GEMINI_FLOWS.map((flow) => (
                      <div key={flow.name} className="rounded border bg-muted/20 px-2.5 py-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{flow.name}</span>
                          <code className="text-[10px] text-muted-foreground">{flow.route}</code>
                        </div>
                        <p className="text-muted-foreground mt-0.5">{flow.detail}</p>
                        <code className="text-[10px] text-muted-foreground/80">{flow.file}</code>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
                    Routing Layers & Safeguards
                  </p>
                  <div className="space-y-1.5">
                    {FEATURE_ROUTERS.map((r) => (
                      <div key={r.feature} className="rounded border bg-muted/20 px-2.5 py-2 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{r.feature}</span>
                          <Badge variant="outline" className="text-[10px]">{r.defaultMode}</Badge>
                        </div>
                        <p className="text-muted-foreground mt-0.5">{r.detail}</p>
                        <code className="text-[10px] text-muted-foreground/80">{r.path}</code>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground pt-1">
                    Safeguards: Lazy Genkit <code>Proxy</code> init (<code>src/ai/genkit.ts</code>), strict Zod output schemas, 30s Gemini timeout, 120s Ollama timeout, and pool limits (1 active Ollama / 3 active Gemini, 8 waiting slots each).
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

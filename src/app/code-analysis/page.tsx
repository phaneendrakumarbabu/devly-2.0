'use client';

import React, { useState } from 'react';
import { ProtectedRoute } from '@/components/protected-route';
import { getCodeAnalysis } from '@/app/actions';
import type { CodeAnalysisOutput } from '@/ai/flows/code-analysis-flow';
import {
  BrainCircuit, Play, ChevronDown, AlertTriangle, Zap, Shield,
  BookOpen, CheckCircle2, XCircle, Info, Code2, RotateCcw,
  TrendingUp, Copy, CheckCheck
} from 'lucide-react';

// ── Language list ─────────────────────────────────────────────────────────
const LANGUAGES = [
  'JavaScript','TypeScript','Python','Java','C','C++','Go','Rust',
  'Ruby','PHP','C#','Kotlin','Swift','Scala','Bash','Dart','Haskell','Elixir','R','SQL',
];

// ── Severity config ───────────────────────────────────────────────────────
const SEVERITY = {
  critical: { label: 'Critical', color: 'text-red-600 dark:text-red-400',  bg: 'bg-red-50 dark:bg-red-950/30',  border: 'border-red-200 dark:border-red-800/50',  dot: 'bg-red-500' },
  high:     { label: 'High',     color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/30', border: 'border-orange-200 dark:border-orange-800/50', dot: 'bg-orange-500' },
  medium:   { label: 'Medium',   color: 'text-yellow-600 dark:text-yellow-400', bg: 'bg-yellow-50 dark:bg-yellow-950/30', border: 'border-yellow-200 dark:border-yellow-800/50', dot: 'bg-yellow-500' },
  low:      { label: 'Low',      color: 'text-zinc-800 dark:text-zinc-300',  bg: 'bg-blue-50 dark:bg-blue-950/30',  border: 'border-blue-200 dark:border-blue-800/50',  dot: 'bg-zinc-400 dark:bg-zinc-300' },
  info:     { label: 'Info',     color: 'text-zinc-500',  bg: 'bg-zinc-50 dark:bg-zinc-900/40',  border: 'border-zinc-200 dark:border-zinc-700/50',  dot: 'bg-zinc-400' },
};

// ── Score ring (SVG) ──────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const r = 42, c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  const color = score >= 80 ? '#d4d4d8' : score >= 60 ? '#f59e0b' : score >= 40 ? '#ea580c' : '#ef4444';
  const label = score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Fair' : 'Poor';

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="120" height="120" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="10" />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={c} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 1.2s ease-out' }}
        />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="700" fill={color}>
          {score}
        </text>
      </svg>
      <span className="text-sm font-semibold" style={{ color }}>{label}</span>
      <span className="text-xs text-[var(--muted-foreground)]">Code Quality Score</span>
    </div>
  );
}

// ── Finding card ──────────────────────────────────────────────────────────
function FindingCard({ finding }: { finding: { severity: string; title: string; description: string; line?: string; suggestion: string } }) {
  const [open, setOpen] = useState(false);
  const sev = SEVERITY[finding.severity as keyof typeof SEVERITY] ?? SEVERITY.info;

  return (
    <div className={`rounded-xl border ${sev.border} ${sev.bg} overflow-hidden`}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left"
      >
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sev.dot}`} />
        <span className="text-sm font-medium text-[var(--foreground)] flex-1">{finding.title}</span>
        {finding.line && <span className="text-xs text-[var(--muted-foreground)] font-mono">L{finding.line}</span>}
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${sev.color}`}>{sev.label}</span>
        <ChevronDown className={`h-4 w-4 text-[var(--muted-foreground)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4 border-t border-inherit pt-3 space-y-2 animate-fade-in">
          <p className="text-sm text-[var(--foreground)] leading-relaxed">{finding.description}</p>
          <div className="flex gap-2 pt-1">
            <CheckCircle2 className="h-4 w-4 text-zinc-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-zinc-900 dark:text-zinc-200 leading-relaxed">{finding.suggestion}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Section header ─────────────────────────────────────────────────────────
function SectionHeader({ icon: Icon, label, count, color }: { icon: React.ElementType; label: string; count: number; color: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className={`h-4 w-4 ${color}`} />
      <span className="text-sm font-semibold text-[var(--foreground)]">{label}</span>
      <span className="ml-auto text-xs text-[var(--muted-foreground)] bg-[var(--muted)] px-2 py-0.5 rounded-full">{count} finding{count !== 1 ? 's' : ''}</span>
    </div>
  );
}

// ── Language dropdown ─────────────────────────────────────────────────────
function LangDropdown({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)] text-sm font-medium hover:bg-[var(--muted)] transition-colors min-w-[130px]"
      >
        <Code2 className="h-3.5 w-3.5 text-[var(--muted-foreground)]" />
        {value}
        <ChevronDown className={`h-3.5 w-3.5 ml-auto text-[var(--muted-foreground)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 w-44 rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-xl overflow-hidden animate-scale-in">
          <div className="max-h-64 overflow-y-auto py-1">
            {LANGUAGES.map(lang => (
              <button key={lang} onClick={() => { onChange(lang); setOpen(false); }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-[var(--muted)] transition-colors ${value === lang ? 'font-semibold text-[var(--foreground)]' : 'text-[var(--muted-foreground)]'}`}>
                {lang}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────
export default function CodeAnalysisPage() {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('Python');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CodeAnalysisOutput | null>(null);
  const [error, setError] = useState('');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleAnalyse = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    const res = await getCodeAnalysis({ code, language });
    setLoading(false);
    if (res.error) { setError(res.error); return; }
    setResult(res.data!);
  };

  const totalFindings = result
    ? result.bugs.length + result.performance.length + result.security.length + result.bestPractices.length
    : 0;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-transparent">
        {/* ── Page header ── */}
        <div className="border-b border-[var(--border)] bg-[var(--card)] px-6 py-4">
          <div className="max-w-screen-xl mx-auto flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--foreground)] flex items-center justify-center">
                <BrainCircuit className="text-[var(--background)]" style={{ height: 18, width: 18 }} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[var(--foreground)]">AI Code Analysis</h1>
                <p className="text-xs text-[var(--muted-foreground)]">Devly AI — detect bugs, security issues & get improvement tips</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LangDropdown value={language} onChange={setLanguage} />
              <button
                id="clear-analysis-btn"
                onClick={() => { setCode(''); setResult(null); setError(''); }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear
              </button>
              <button
                id="analyse-btn"
                onClick={handleAnalyse}
                disabled={loading || !code.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--foreground)] text-[var(--background)] text-sm font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading
                  ? <div className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  : <BrainCircuit className="h-3.5 w-3.5" />}
                {loading ? 'Analysing…' : 'Analyse Code'}
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-screen-xl mx-auto px-6 py-6 flex flex-col lg:flex-row gap-6">
          {/* ── Left: Code input ── */}
          <div className="lg:w-1/2 flex flex-col gap-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]">
                <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">Your Code</span>
                <span className="text-xs text-[var(--muted-foreground)]">{code.split('\n').length} lines</span>
              </div>
              <textarea
                id="analysis-code-input"
                value={code}
                onChange={e => setCode(e.target.value)}
                placeholder={`Paste your ${language} code here…`}
                spellCheck={false}
                className="w-full min-h-[480px] p-4 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm leading-6 resize-none focus:outline-none"
                style={{ tabSize: 2 }}
              />
            </div>
            {error && (
              <div className="flex gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 text-sm animate-fade-in">
                <XCircle className="h-4 w-4 flex-shrink-0 mt-0.5" /> {error}
              </div>
            )}
          </div>

          {/* ── Right: Results ── */}
          <div className="lg:w-1/2 flex flex-col gap-4">
            {loading && (
              <div className="flex-1 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] min-h-[480px] animate-fade-in">
                <div className="text-center">
                  <div className="w-12 h-12 border-2 border-[var(--foreground)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                  <p className="font-semibold text-[var(--foreground)]">Devly is reviewing your code…</p>
                  <p className="text-sm text-[var(--muted-foreground)] mt-1">This usually takes 5–15 seconds</p>
                </div>
              </div>
            )}

            {!loading && !result && !error && (
              <div className="flex-1 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] min-h-[480px]">
                <div className="text-center text-[var(--muted-foreground)]">
                  <BrainCircuit className="h-14 w-14 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">Paste code and click Analyse</p>
                  <p className="text-sm mt-1 opacity-70">Devly will review for bugs, security & more</p>
                </div>
              </div>
            )}

            {!loading && result && (
              <div className="flex flex-col gap-4 animate-fade-in">
                {/* Score + summary card */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 flex flex-col sm:flex-row items-center gap-5">
                  <ScoreRing score={result.overallScore} />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-1">Summary</p>
                    <p className="text-sm text-[var(--foreground)] leading-relaxed">{result.summary}</p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {[
                        { label: 'Bugs', count: result.bugs.length, color: 'text-red-500' },
                        { label: 'Performance', count: result.performance.length, color: 'text-orange-500' },
                        { label: 'Security', count: result.security.length, color: 'text-purple-500' },
                        { label: 'Best Practices', count: result.bestPractices.length, color: 'text-zinc-600 dark:text-zinc-300' },
                      ].map(m => (
                        <div key={m.label} className="text-xs rounded-lg bg-[var(--muted)] px-2.5 py-1">
                          <span className={`font-bold ${m.color}`}>{m.count}</span>
                          <span className="text-[var(--muted-foreground)] ml-1">{m.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Findings sections */}
                {result.bugs.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
                    <SectionHeader icon={XCircle} label="Bugs & Errors" count={result.bugs.length} color="text-red-500" />
                    <div className="space-y-2">{result.bugs.map((f, i) => <FindingCard key={i} finding={f} />)}</div>
                  </div>
                )}
                {result.performance.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
                    <SectionHeader icon={Zap} label="Performance" count={result.performance.length} color="text-orange-500" />
                    <div className="space-y-2">{result.performance.map((f, i) => <FindingCard key={i} finding={f} />)}</div>
                  </div>
                )}
                {result.security.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
                    <SectionHeader icon={Shield} label="Security" count={result.security.length} color="text-purple-500" />
                    <div className="space-y-2">{result.security.map((f, i) => <FindingCard key={i} finding={f} />)}</div>
                  </div>
                )}
                {result.bestPractices.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">
                    <SectionHeader icon={BookOpen} label="Best Practices" count={result.bestPractices.length} color="text-zinc-600 dark:text-zinc-300" />
                    <div className="space-y-2">{result.bestPractices.map((f, i) => <FindingCard key={i} finding={f} />)}</div>
                  </div>
                )}
                {totalFindings === 0 && (
                  <div className="rounded-xl border border-sky-200 dark:border-sky-800/50 bg-sky-50 dark:bg-sky-950/30 p-6 text-center">
                    <CheckCircle2 className="h-10 w-10 text-zinc-400 mx-auto mb-2" />
                    <p className="font-semibold text-zinc-900 dark:text-zinc-200">No issues found — great code!</p>
                  </div>
                )}

                {/* Refactored snippet */}
                {result.refactoredSnippet && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]">
                      <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider flex items-center gap-1.5">
                        <TrendingUp className="h-3.5 w-3.5" /> Suggested Refactor
                      </span>
                      <button
                        onClick={() => { navigator.clipboard.writeText(result.refactoredSnippet!); setCopiedSnippet(true); setTimeout(() => setCopiedSnippet(false), 1500); }}
                        className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] flex items-center gap-1 transition-colors"
                      >
                        {copiedSnippet ? <CheckCheck className="h-3.5 w-3.5 text-zinc-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedSnippet ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="p-4 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm overflow-auto">{result.refactoredSnippet}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

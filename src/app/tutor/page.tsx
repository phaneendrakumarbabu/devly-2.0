'use client';

import Link from 'next/link';
import { useEffect, useState, useRef, Fragment } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowUp, BookOpen, BrainCircuit, Check, Copy, Download,
  Square, Trash2, Sparkles, Terminal, Compass,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { topics } from '@/lib/learning';
import { extendedTopics } from '@/lib/extended-bank';
import { context, emptyMemory, restore, storageId, turn, type Memory } from '@/lib/tutor-memory';

const allTopicNames = [...topics.map((t) => t.name), ...extendedTopics.map((t) => t.name)];

const starters = [
  { topic: 'Expressions', text: 'Explain why 17 % 5 gives 2 and 17 // 5 gives 3.' },
  { topic: 'Loops', text: 'Help me trace a loop using range(1, 6, 2).' },
  { topic: 'Lists', text: 'Quiz me on negative list indexes and slicing.' },
  { topic: 'Strings', text: 'Why are Python strings immutable, and how does slicing work?' },
  { topic: 'Functions', text: 'Why does a function without return print None?' },
  { topic: 'Dictionaries', text: 'When should I use d.get(key, 0) instead of d[key]?' },
  { topic: 'Error Handling', text: 'Explain try / except / else / finally with a tiny example.' },
];

const followUpChips = [
  'Give me a simpler analogy',
  'Quiz me on this concept',
  'Show a common edge case',
  'Explain step by step',
];

/** Safe inline backtick code renderer (zero dangerouslySetInnerHTML). */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(`[^`\n]+`)/g);
  return (
    <span className="whitespace-pre-wrap leading-relaxed">
      {parts.map((part, i) =>
        part.startsWith('`') && part.endsWith('`') && part.length > 2 ? (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200 font-mono text-[0.88em]"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </span>
  );
}

export default function Tutor() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 space-y-6 animate-pulse">
        <div className="h-12 w-56 rounded-xl bg-[var(--muted)]" />
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="h-[460px] rounded-2xl border border-[var(--border)] bg-[var(--card)]" />
          <div className="h-80 rounded-2xl border border-[var(--border)] bg-[var(--card)]" />
        </div>
      </div>
    );
  }
  return <Chat key={storageId(user?.uid)} user={user} />;
}

function Chat({ user }: { user: User | null }) {
  const key = storageId(user?.uid);
  const [memory, setMemory] = useState<Memory>(emptyMemory);
  const [remember, setRemember] = useState(false);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('local');
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [notes, setNotes] = useState<Memory['turns'][number]['sources']>([]);
  const scroll = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = restore(localStorage.getItem(key));
      if (saved) {
        setMemory(saved);
        setRemember(true);
      }
    } catch {
      setStorageError('Browser storage unavailable.');
    }
    setReady(true);
    return () => abort.current?.abort();
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (remember) localStorage.setItem(key, JSON.stringify(memory));
      else localStorage.removeItem(key);
      setStorageError('');
    } catch {
      setStorageError('Could not update browser storage. Clear this site’s data manually to remove older copies.');
    }
  }, [memory, remember, ready, key]);

  useEffect(() => {
    const pane = scroll.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }, [memory.turns, busy, error]);

  function clear() {
    if (!confirm('Clear the conversation, review list and goal from this browser?')) return;
    setRemember(false);
    setMemory(emptyMemory());
    setQuestion('');
    setNotes([]);
    setError('');
    setMode('local');
  }

  function exportMarkdown() {
    const lines = [
      '# Devly AI Tutor Session',
      memory.goal ? `\n**Goal:** ${memory.goal}` : '',
      memory.review.length ? `**Topics to revisit:** ${memory.review.join(', ')}` : '',
      '',
      ...memory.turns.flatMap((t, i) => [
        `## Exchange ${i + 1}`,
        `**You:** ${t.question}`,
        `**Tutor** _(${t.provider} · ${(t.elapsed / 1000).toFixed(1)} s)_:\n\n${t.answer}`,
        t.sources.length ? `\n> **Devly notes:** ${t.sources.map((s) => s.name).join(', ')}` : '',
        '',
      ]),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'devly-tutor-notes.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function copyAnswer(idx: number, text: string) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    }).catch(() => {});
  }

  async function send(override?: string) {
    const text = (override ?? question).trim();
    if (busy || !text) return;
    setBusy(true);
    setError('');
    setNotes([]);
    const controller = new AbortController();
    abort.current = controller;
    const timer = setTimeout(() => controller.abort(), 220000);
    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user ? { Authorization: 'Bearer ' + (await user.getIdToken()) } : {}),
        },
        body: JSON.stringify({ ...context(memory), mode, question: text }),
        signal: controller.signal,
      });
      if (res.status === 401 || res.status === 403) {
        setError('Sign in to use this tutor or provider.');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Please try again.');
        setNotes(data.sources ?? []);
        return;
      }
      const item = turn.parse(data);
      setMemory((m) => ({ ...m, turns: [...m.turns, item].slice(-12) }));
      setQuestion('');
    } catch (err: any) {
      if (err?.name === 'AbortError') setError('Stopped generation. Your question is still in the box.');
      else setError('Could not finish the request. Your question is still here.');
    } finally {
      clearTimeout(timer);
      setBusy(false);
      abort.current = null;
    }
  }

  if (!ready) return <p className="p-8 text-sm text-muted-foreground">Loading lessons…</p>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="rounded-2xl bg-zinc-400 dark:bg-zinc-300/10 border border-zinc-500/20 text-zinc-800 dark:text-zinc-300 p-3">
            <BrainCircuit size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Tutor</h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border border-zinc-500/20">
                8 topics · Lexical RAG
              </span>
            </div>
            <p className="text-muted-foreground text-sm mt-0.5">
              Grounded in Devly’s core &amp; extended Python lessons with verified math traces.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!memory.turns.length}
            onClick={exportMarkdown}
          >
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export notes
          </Button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_310px] items-start">
        <section className="rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] min-w-0 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 dark:border-white/[0.08] bg-gray-50/60 dark:bg-[#0c0c0f]/60 px-5 py-3 text-sm">
            <strong className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
              Conversation
              {memory.turns.length > 0 && (
                <span className="text-xs font-normal text-muted-foreground">({memory.turns.length}/12)</span>
              )}
            </strong>
            <select
              aria-label="Model routing"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              disabled={busy}
              className="rounded-lg border border-gray-200 dark:border-white/[0.1] bg-background px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="local">Ollama only (local)</option>
              {user && (
                <>
                  <option value="auto">Automatic (hybrid)</option>
                  <option value="cloud">Gemini only (cloud)</option>
                </>
              )}
            </select>
          </div>

          <div ref={scroll} aria-live="polite" className="min-h-80 max-h-[56vh] overflow-auto p-5 space-y-5">
            {!memory.turns.length && !busy && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold">What would you like to learn today?</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pick a prompt across any of Devly’s 8 Python topics or type your own question below.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {starters.map((s) => (
                    <button
                      key={s.text}
                      type="button"
                      className="rounded-xl border border-gray-200 dark:border-white/[0.08] bg-gray-50/60 dark:bg-[#18181b]/60 text-left px-3.5 py-2.5 text-xs hover:border-zinc-500/40 transition-colors space-y-1"
                      onClick={() => {
                        setQuestion(s.text);
                        input.current?.focus();
                      }}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-300">
                        {s.topic}
                      </span>
                      <p className="text-foreground/90 leading-snug">{s.text}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memory.turns.map((t, i) => (
              <article key={i} className="space-y-2.5 text-sm break-words">
                <div className="ml-auto max-w-[88%] w-fit bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium rounded-2xl rounded-br-sm px-4 py-2.5 whitespace-pre-wrap">
                  {t.question}
                </div>
                <div className="rounded-2xl rounded-bl-sm border border-gray-200 dark:border-white/[0.08] bg-gray-50/80 dark:bg-[#18181b]/70 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
                    <span>
                      {t.provider} · {(t.elapsed / 1000).toFixed(1)} s
                    </span>
                    <button
                      type="button"
                      onClick={() => copyAnswer(i, t.answer)}
                      className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                    >
                      {copiedIdx === i ? <Check className="h-3.5 w-3.5 text-zinc-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedIdx === i ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="text-sm text-foreground">
                    <RichText text={t.answer} />
                  </div>
                  {!!t.sources.length && (
                    <details className="rounded-xl bg-white/80 dark:bg-[#0c0c0f]/70 border border-gray-200/70 dark:border-white/[0.06] px-3 py-2 text-xs">
                      <summary className="cursor-pointer font-medium text-zinc-900 dark:text-zinc-300">
                        Devly notes · {t.sources.map((s) => s.name).join(', ')}
                      </summary>
                      {t.sources.map((s) => (
                        <p key={s.name} className="mt-1.5 text-muted-foreground">
                          <strong className="text-foreground">{s.name}:</strong> {s.note}
                        </p>
                      ))}
                    </details>
                  )}
                </div>
              </article>
            ))}

            {!busy && memory.turns.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {followUpChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void send(chip)}
                    className="px-3 py-1 rounded-full text-xs border border-zinc-500/30 bg-zinc-400 dark:bg-zinc-300/5 text-zinc-900 dark:text-zinc-200 hover:bg-zinc-400 dark:bg-zinc-300/15 transition-colors"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            )}

            {busy && (
              <div role="status" className="flex items-center gap-2.5 text-sm text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-300 animate-pulse" />
                Preparing your lesson… (Local models typically take 2–15 s.)
              </div>
            )}
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            {notes.map((s) => (
              <p className="text-xs text-muted-foreground" key={s.name}>
                <b className="text-foreground">{s.name}</b> · {s.note}
              </p>
            ))}
          </div>

          <form
            className="border-t border-gray-200 dark:border-white/[0.08] p-4 space-y-3 bg-gray-50/40 dark:bg-[#0c0c0f]/40"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              aria-label="Question"
              ref={input}
              rows={3}
              maxLength={900}
              disabled={busy}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void send();
                }
              }}
              className="w-full bg-background rounded-xl border border-gray-200 dark:border-white/[0.1] p-3 resize-y text-sm focus:outline-none focus:ring-1 focus:ring-zinc-400"
              placeholder="Ask about a Python concept, paste a snippet, or reply to a check (Ctrl+Enter to send)…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <p className="text-[11px] text-muted-foreground max-w-md">
                {mode === 'local'
                  ? 'Ollama on the Devly host — zero Gemini requests.'
                  : 'Gemini may receive this question, goal, review topics, and last 3 exchanges.'}{' '}
                Avoid private data.
              </p>
              <div className="flex items-center gap-2">
                {busy && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => abort.current?.abort()}
                  >
                    <Square className="mr-1.5 h-3.5 w-3.5 fill-current" /> Stop
                  </Button>
                )}
                <Button type="submit" disabled={busy || !question.trim()}>
                  <ArrowUp className="mr-1 h-4 w-4" /> Send
                </Button>
              </div>
            </div>
            {!user && (
              <Link className="text-xs text-zinc-800 dark:text-zinc-300 underline" href="/login?redirect=/tutor">
                Sign in for hybrid/cloud routing and account-scoped memory
              </Link>
            )}
          </form>
        </section>

        <aside className="space-y-4 text-sm">
          <section className="rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-5 space-y-4 shadow-sm">
            <h2 className="flex gap-2 font-semibold items-center">
              <BookOpen size={17} className="text-zinc-600 dark:text-zinc-300" /> Learning memory
            </h2>
            <label className="block text-xs font-medium text-muted-foreground">
              My goal
              <input
                value={memory.goal}
                maxLength={180}
                disabled={busy}
                className="w-full border border-gray-200 dark:border-white/[0.1] rounded-lg bg-background p-2 mt-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-zinc-400"
                placeholder="Prepare for Python lab exam"
                onChange={(e) => setMemory({ ...memory, goal: e.target.value })}
              />
            </label>
            <fieldset disabled={busy}>
              <legend className="mb-2 text-xs font-medium text-muted-foreground">
                Topics to revisit ({memory.review.length}/8)
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {allTopicNames.map((name) => {
                  const on = memory.review.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={on}
                      className="inline-flex items-center gap-1 border border-gray-200 dark:border-white/[0.1] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors aria-pressed:bg-zinc-900 dark:aria-pressed:bg-zinc-100 aria-pressed:text-white dark:aria-pressed:text-zinc-950 aria-pressed:border-zinc-900 dark:aria-pressed:border-zinc-100 hover:border-zinc-500/40"
                      onClick={() =>
                        setMemory({
                          ...memory,
                          review: on ? memory.review.filter((n) => n !== name) : [...memory.review, name],
                        })
                      }
                    >
                      {on && <Check size={11} />}
                      {name}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex gap-2 items-center text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-zinc-500"
              />
              Remember on this browser
            </label>
            <p className="text-[11px] text-muted-foreground leading-snug">
              Stores goal, topics, and last 12 turns locally. The tutor sees the last 3 turns.
            </p>
            {storageError && <p role="alert" className="text-xs text-red-500">{storageError}</p>}
            <Button disabled={busy} variant="outline" size="sm" className="w-full" onClick={clear}>
              <Trash2 size={14} className="mr-1.5" /> Clear memory and chat
            </Button>
          </section>

          <section className="rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-4 space-y-2 text-xs">
            <p className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">Jump to</p>
            <div className="grid gap-1.5">
              <Link href="/learn" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors">
                <BookOpen className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" /> Adaptive practice (84 items)
              </Link>
              <Link href="/compiler" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors">
                <Terminal className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" /> Compiler &amp; Pyodide
              </Link>
              <Link href="/mentor" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors">
                <BrainCircuit className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" /> Coding mentor
              </Link>
              <Link href="/explore" className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors">
                <Compass className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" /> Explore Constellation
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

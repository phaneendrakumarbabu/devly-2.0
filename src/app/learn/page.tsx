'use client';

import { supportCheck } from '@/lib/support-check';
import Link from 'next/link';
import { PracticeAnalytics } from '@/components/practice-analytics';
import { ExtendedPractice } from '@/components/extended-practice';
import { forecast, practiceMode } from '@/lib/forecast';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, LockKeyhole, RotateCcw } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { diagnosticSize, learnerSeedFromId, nextItemFair, profile, readHistory, stage, topics, type Attempt, type Question, type SavedTrack } from '@/lib/learning';

type Result = { correct: boolean; explanation: string };
type Step = { topic: number; item: number };

async function request<T>(step: Step, answer?: number): Promise<T> {
  const res = await fetch('/api/learn', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...step, answer }) });
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}

async function sync(user: User | null, change?: object): Promise<SavedTrack | null> {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (user) headers.set('Authorization', 'Bearer ' + await user.getIdToken());
  const response = await fetch('/api/learn/history', {
    method: change ? 'POST' : 'GET', headers, cache: 'no-store',
    body: change && JSON.stringify(change),
  });
  if (response.status === 204 && !change) return null;
  if (!response.ok || response.status === 204) throw new Error(String(response.status));
  return response.json();
}

export default function Learn() {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="max-w-5xl mx-auto p-6 md:p-10 space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-[var(--muted)]" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-xl border border-[var(--border)] bg-[var(--card)]" />)}
      </div>
      <div className="h-56 rounded-xl border border-[var(--border)] bg-[var(--card)]" />
    </div>
  );
  const id = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1' ? 'demo' : user ? 'uid-' + user.uid : 'guest';
  return <Track key={id} user={user} storageKey={'devly-python-v1-' + id} />;
}

function Track({ storageKey, user }: { storageKey: string; user: User | null }) {
  const [remote, setRemote] = useState<SavedTrack | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [history, setHistory] = useState<Attempt[]>([]);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<(Step & Question) | null>(null);
  const [choice, setChoice] = useState<number>();
  const [level, setLevel] = useState<ReturnType<typeof practiceMode>>();
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<Result>();
  const [trackView, setTrackView] = useState<'core' | 'extended'>('core');

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const saved = user || process.env.NEXT_PUBLIC_LEARNING_DEMO === '1' ? await sync(user) : null;
        if (cancelled) return;
        if (saved) {
          setRemote(saved);
          setHistory(saved.history);
        } else {
          try { setHistory(readHistory(localStorage.getItem(storageKey))); }
          catch { setWarning('Could not restore progress. A new attempt will start a fresh record.'); }
        }
        setReady(true);
      } catch { if (!cancelled) setLoadError(true); }
    }
    // Defer until after React's development-only effect cleanup.
    queueMicrotask(() => { if (!cancelled) void restore(); });
    return () => { cancelled = true; };
  }, [storageKey, user]);

  async function update(change: object) {
    if (!remote) throw new Error('Missing run');
    const saved = await sync(user, { ...change, runId: remote.runId, version: history.length });
    if (!saved) throw new Error('Storage unavailable');
    setRemote(saved);
    setHistory(saved.history);
    return saved;
  }

  async function restart() {
    if (!confirm(remote ? 'Archive this run and start a fresh assessment?' : 'Erase this local run and restart?')) return;
    setBusy(true);
    try {
      if (remote) await update({ action: 'restart' });
      else save([]);
      setActive(null);
      setLevel(undefined);
      setResult(undefined);
      setError('');
    } catch { setLoadError(true); }
    finally { setBusy(false); }
  }

  function save(data: Attempt[]) {
    setHistory(data);
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      setWarning('');
    } catch { setWarning('Storage unavailable. Progress will last only until you leave this page.'); }
  }

  const seed = learnerSeedFromId(remote?.runId ?? storageKey);
  const report = useMemo(() => forecast(history, remote?.prior, seed), [history, remote?.prior, seed]);
  const checkSupport = useMemo(() => supportCheck(history, remote?.prior, seed), [history, remote?.prior, seed]);
  const suggested = report.upcoming ? practiceMode(report.upcoming.probability) : undefined;
  const mode = active ? level : level ?? suggested;
  const next = nextItemFair(history, seed);
  const skills = profile(history);
  const assessed = history.length >= diagnosticSize;
  const mastered = skills.filter(s => s.mastered).length;
  const current = active ?? next;
  const diagnostic = current && current.item < 2;
  const final = current && stage(current.item) === 'final';
  const finalCount = history.filter(a => stage(a.item) === 'final').length;
  const number = (final ? finalCount : history.length) + (result ? 0 : 1);
  const correctCount = (phase: 'diagnostic' | 'final') =>
    history.filter(a => stage(a.item) === phase && a.correct).length;
  const delta = (correctCount('final') - correctCount('diagnostic')) * 100 / diagnosticSize;

  async function start() {
    if (!next || busy) return;
    setBusy(true);
    setError('');
    try {
      const q = await request<Question>(next);
      setLevel(mode);
      setRevealed(false);
      setActive({ ...next, ...q });
      setChoice(undefined);
      setResult(undefined);
    } catch { setError('Could not load the question. Please try again.'); }
    finally { setBusy(false); }
  }

  async function check() {
    if (!active || choice === undefined || busy || result) return;
    setBusy(true);
    setError('');
    const { topic, item } = active;
    try {
      if (remote) {
        const saved = await update({ action: 'answer', topic, item, answer: choice });
        setResult(saved.feedback);
        return;
      }
      const feedback = await request<Result>({ topic, item }, choice);
      setResult(feedback);
      save([...history, { topic, item, correct: feedback.correct, at: Date.now() }]);
    } catch {
      if (remote) setLoadError(true);
      else setError('Your answer was not recorded. Please try again.');
    }
    finally { setBusy(false); }
  }

  function exportData() {
    let i = 0;
    const csv = ['timestamp,skill,stage,item,correct,forecast,baseline', ...history.map(a => {
      const row = stage(a.item) === 'practice' ? report.rows[i++] : null;
      return [new Date(a.at).toISOString(), topics[a.topic].name, stage(a.item), a.item, Number(a.correct),
        row?.probability.toFixed(5), row?.baseline.toFixed(5)].join(',');
    })];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv.join('\r\n')], { type: 'text/csv' }));
    link.download = 'devly-python.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  if (loadError) return <div className="max-w-lg mx-auto p-10 space-y-4" role="alert">
    <p>Could not confirm your saved progress. Another tab may have updated it, or the server may be unavailable. Reload to check your latest run before trying again.</p>
    <Button onClick={() => window.location.reload()}>Reload progress</Button>
  </div>;
  if (!ready) return <p className="p-10">Restoring progress…</p>;
  return <section className="max-w-6xl mx-auto px-5 py-10 space-y-7">
    <div className="flex flex-wrap gap-4 items-end justify-between">
      <div>
        <p className="uppercase tracking-widest text-xs font-semibold text-zinc-900 dark:text-zinc-300">Python fundamentals</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">Adaptive practice</h1>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" asChild><Link href="/classroom">Classroom</Link></Button>
        <Button variant="outline" asChild><Link href="/tutor">AI tutor</Link></Button>
        <Button variant="outline" asChild><Link href="/mentor">Coding mentor</Link></Button>
        <Button variant="outline" disabled={!history.length} onClick={exportData}><Download className="w-4 mr-2"/>Export CSV</Button>
        <Button variant="ghost" disabled={busy || !history.length} onClick={restart}><RotateCcw className="w-4 mr-2"/>Restart</Button>
      </div>
    </div>
    <div role="tablist" aria-label="Practice track" className="inline-flex rounded-xl border bg-muted/40 p-1 gap-1">
      <button
        type="button"
        role="tab"
        aria-selected={trackView === 'core'}
        onClick={() => setTrackView('core')}
        className={'px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ' +
          (trackView === 'core' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
      >
        Core Track · 4 topics (28 items)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={trackView === 'extended'}
        onClick={() => setTrackView('extended')}
        className={'px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ' +
          (trackView === 'extended' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
      >
        Extended Track · 4 topics (56 items)
      </button>
    </div>
    {warning && <p role="alert">{warning}</p>}
    {trackView === 'extended' ? (
      <ExtendedPractice storageKey={storageKey + '-ext'} />
    ) : <>
    <div className="grid lg:grid-cols-[1.65fr_1fr] gap-6 items-start">
      <article className="rounded-2xl glass-panel p-5 sm:p-8 space-y-5">
        {active ? <>
          <p className="text-sm text-muted-foreground">{diagnostic || final ? (final ? 'Final · ' : 'Diagnostic · ') + number + ' of ' + diagnosticSize : 'Practice'} · {topics[active.topic].name}</p>
          <h2 className="text-2xl font-semibold">{active.prompt}</h2>
          <pre className="bg-zinc-950 text-zinc-200 p-5 rounded-xl overflow-auto text-base">{active.code}</pre>
          {mode === 'Guided' && !result && <div className="rounded-xl bg-zinc-400 dark:bg-zinc-300/10 p-4 space-y-1">
            <h3 className="font-semibold">Worked example</h3>
            <p>{[
              'For 14 // 3, count four full groups. For 14 % 3, keep the two left over.',
              'At x = 4, x >= 4 is true and x > 4 is false. Check each comparison before combining them.',
              'range(1, 6, 2) visits 1, 3 and 5. Adding them to zero gives 1, then 4, then 9.',
              'For a = [3, 6, 9], a[0] gives 3, a[-1] gives 9 and a[1:3] gives [6, 9].',
            ][active.topic]}</p>
          </div>}
          {mode === 'Challenge' && !revealed ? <div className="space-y-3">
            <p>Work out your answer before looking at the choices.</p>
            <Button onClick={() => setRevealed(true)}>Reveal choices</Button>
          </div> : <>
          <div role="group" aria-label="Choose one answer" className="grid gap-2">
            {active.options.map((o,i) => <button key={i} disabled={busy || !!result} aria-pressed={choice === i}
              onClick={() => setChoice(i)} className={'rounded-xl border p-3 text-left font-mono ' +
                (choice === i ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-400 dark:bg-zinc-300/10' : 'hover:bg-muted')}>
              <span className="text-muted-foreground mr-5">{'ABC'[i]}</span>{o}</button>)}
          </div>
          {result ? <>
            <p role="status" className="rounded-xl bg-muted p-4"><strong>{result.correct ? 'Correct. ' : 'Incorrect. '}</strong>{result.explanation}</p>
            {(diagnostic && !assessed) || (final && next) ? <Button disabled={busy} onClick={start}>Next question <ArrowRight className="ml-2 w-4"/></Button>
              : <Button onClick={() => { setActive(null); setLevel(undefined); setResult(undefined); }}>{next ? 'View my plan' : 'View results'}</Button>}
          </> : <Button disabled={busy || choice === undefined} onClick={check}>Check answer</Button>}
          </>}
        </> : final ? <>
          <p className="text-sm text-muted-foreground">Final assessment · {finalCount}/8 answered</p>
          <h2 className="text-2xl font-bold">Try eight new questions</h2>
          <p>All four skills have reached the practice target. Compare your performance on fresh examples with your original diagnostic.</p>
          <Button disabled={busy} onClick={start}>{finalCount ? 'Resume final assessment' : 'Start final assessment'}</Button>
        </> : next ? <>
          <p className="text-sm text-muted-foreground">{assessed ? 'Recommended next' : 'Diagnostic assessment'}</p>
          <h2 className="text-2xl font-bold">{assessed ? topics[next.topic].name : 'Find your starting point'}</h2>
          <p>{assessed ? 'This is your lowest-scoring skill with all prerequisites met. Complete three recent practice questions and reach 80% to master it.' :
            'Answer eight short code questions. Start with Expressions. Your answers help us suggest support and plan later topics.'}</p>
          {suggested && report.upcoming && <div className="space-y-3">
            <h3 className="font-semibold">Suggested practice · {suggested}</h3>
            <p className="text-sm text-muted-foreground">{Math.round(report.upcoming.probability * 100)}% estimated chance of answering correctly. Choose the support you want.</p>
            {checkSupport && checkSupport.comparable > 0 && (
              <details className="rounded-xl border p-3 text-sm" open={!!checkSupport.offer}>
                <summary className="cursor-pointer font-medium">
                  {checkSupport.offer ? 'Want a little more help?' : 'How steady is this suggestion?'}
                </summary>
                <p className="mt-2">We tested changing one diagnostic answer in another topic at a time.
                  {' '}{checkSupport.switches} of {checkSupport.comparable} checks that kept the same questions changed the suggested mode.</p>
                {checkSupport.examples.length > 0 && <p className="mt-2">
                  For example, a different answer in {topics[checkSupport.examples[0].topic].name} would suggest {checkSupport.examples[0].mode} here.
                </p>}
                <p className="mt-2 text-muted-foreground">Your answers and grades stay the same. You can choose any mode.</p>
                {checkSupport.offer && mode === suggested && <Button type="button" className="mt-2" size="sm"
                  variant="outline" disabled={busy} onClick={() => setLevel(checkSupport.offer ?? undefined)}>
                  Try {checkSupport.offer} on this question
                </Button>}
              </details>
            )}
            <div role="group" aria-label="Practice difficulty" className="flex flex-wrap gap-2">
              {(['Guided', 'Standard', 'Challenge'] as const).map(option =>
                <Button key={option} size="sm" variant={mode === option ? 'default' : 'outline'}
                  disabled={busy} aria-pressed={mode === option} onClick={() => setLevel(option)}>{option}</Button>)}
            </div>
            <p className="text-sm rounded-xl bg-zinc-400 dark:bg-zinc-300/10 p-4">{mode === 'Challenge'
              ? 'Predict the answer before revealing the options.'
              : mode === 'Guided' ? 'You’ll see a worked example alongside the question.' : topics[next.topic].lesson}</p>
          </div>}
          <Button disabled={busy} onClick={start}>{assessed ? 'Practise ' + topics[next.topic].name : history.length ? 'Resume assessment' : 'Start assessment'}<ArrowRight className="w-4 ml-2"/></Button>
        </> : <>
          <CheckCircle2 className="text-zinc-800 dark:text-zinc-200 w-10 h-10"/>
          <h2 className="text-2xl font-bold">Track complete</h2>
          <p>Diagnostic {correctCount('diagnostic')}/8 · Final {correctCount('final')}/8</p>
          <p className="text-xl font-semibold">{delta > 0 ? '+' : ''}{delta} percentage points</p>
          <table className="w-full text-sm text-left">
            <thead><tr><th>Skill</th><th>Diagnostic</th><th>Final</th></tr></thead>
            <tbody>{skills.map(s => <tr className="border-t" key={s.name}><th className="py-2">{s.name}</th><td>{s.initial}%</td><td>{s.finalScore}%</td></tr>)}</tbody>
          </table>
          <p>{skills.some(s => s.finalScore < 100) ? 'Review ' + skills.filter(s => s.finalScore < 100).map(s => s.name).join(', ') + '.' : 'All final answers were correct.'} Each test samples only two questions per skill.</p>
        </>}
        {error && <p role="alert">{error}</p>}
      </article>
      <aside className="rounded-2xl border p-6 space-y-6">
        <div className="flex justify-between items-center"><h2 className="font-bold text-lg">Skill map</h2>
          <span className="text-sm">{assessed ? mastered + '/4 mastered' : history.length + '/8 answered'}</span></div>
        {skills.map(s => {
          const missing = s.requires.filter(i => !skills[i].mastered);
          return <div key={s.name} className="space-y-2">
            <div className="flex justify-between font-medium"><span>{s.name}</span>{assessed && <span>{s.score}%</span>}</div>
            <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 transition-all" style={{width: (assessed ? s.score : 0) + '%'}}/></div>
            {assessed && <p className="text-xs text-muted-foreground">{missing.length ? <><LockKeyhole className="inline w-3 h-3"/> Master {topics[missing[0]].name} first</> :
              (s.mastered ? 'Mastered' : 'Baseline ' + s.initial + '%') + ' · ' + s.count + (s.count === 1 ? ' practice attempt' : ' practice attempts')}</p>}
          </div>;
        })}
        <details className="text-sm text-muted-foreground"><summary className="cursor-pointer">How scores work</summary>
          <p className="mt-2">Your two diagnostic answers per skill set the baseline. Each of the last three practice answers replaces one third of the 80% practice weight. The baseline keeps the remaining weight. Questions repeat after three attempts.</p>
        </details>
        <div className="rounded-xl bg-muted p-4 text-sm space-y-1">
          <p className="font-medium">{remote ? user ? 'Synced to your account' : 'PostgreSQL demo' : 'Browser storage'}</p>
          <p className="text-xs text-muted-foreground">
            {remote && !user ? 'This browser identifies your demo account.' : !remote ? 'Progress stays in this browser.' : 'Your progress follows your account.'}
          </p>
          {!!history.length && <p className="text-xs text-muted-foreground">Last answer · {new Date(history[history.length - 1].at).toLocaleString()}</p>}
        </div>
      </aside>
    </div>
    <PracticeAnalytics key={(remote?.runId ?? storageKey) + '-' + history.length} report={report}/>
    {remote && remote.previous.length > 0 && <section className="rounded-2xl border p-6 overflow-x-auto">
      <h2 className="text-lg font-bold mb-3">Previous runs</h2>
      <table className="w-full text-left text-sm">
        <thead><tr><th>Archived</th><th>Answers</th><th>Diagnostic</th><th>Final</th><th>Change</th></tr></thead>
        <tbody>{remote.previous.map(run => {
          const gain = (run.final - run.diagnostic) * 100 / diagnosticSize;
          return <tr className="border-t" key={run.id}>
            <td className="py-3 pr-3">{new Date(run.ended).toLocaleString()}</td>
            <td>{run.answers}</td>
            <td>{run.answers >= diagnosticSize ? run.diagnostic + '/8' : 'Incomplete'}</td>
            <td>{run.finalCount === diagnosticSize ? run.final + '/8' : 'Incomplete'}</td>
            <td>{run.finalCount === diagnosticSize ? (gain > 0 ? '+' : '') + gain + ' pp' : '—'}</td>
          </tr>;
        })}</tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">Most recent 10 runs. Change is measured in percentage points.</p>
    </section>}
    </>}
  </section>;
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { addEvent, adviceSchema, classify, frequencies, lessons, logSchema,
  type Case, type Event, type Kind } from '@/lib/mentor';

const mentorReply = adviceSchema.extend({
  worked:z.boolean(),provider:z.string(),reason:z.string(),via:z.string(),elapsed:z.number(),
  sources:z.array(z.object({id:z.string(),title:z.string(),text:z.string()})),
});

const records = z.array(logSchema.extend({ at: z.number() })).max(30);

function useHistory(current?: Case) {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [status, setStatus] = useState('Loading history…');
  const entryId = current?.id;
  const kind = current && classify(current.diagnostic);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const entry = entryId && kind ? { id: entryId, kind } : undefined;
        const demo = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';
        const key = 'devly-mentor-v1-' + (demo ? 'demo' : user ? 'uid-' + user.uid : 'guest');
        if (demo || user) {
          const headers = new Headers({ 'Content-Type': 'application/json' });
          if (user) headers.set('Authorization', 'Bearer ' + await user.getIdToken());
          const url = '/api/learn/history?view=mentor';
          // Establish the same demo cookie as the practice track before writing.
          let response = await fetch(url, { headers, cache: 'no-store' });
          if (!response.ok) throw new Error();
          if (response.status !== 204) {
            if (entry) response = await fetch(url, { headers, method: 'POST', body: JSON.stringify(entry) });
            if (!response.ok) throw new Error();
            const saved = records.parse(await response.json());
            if (!cancelled) { setEvents(saved); setStatus(demo ? 'PostgreSQL demo' : 'Saved to your account'); }
            return;
          }
        }
        const stored = records.parse(JSON.parse(localStorage.getItem(key) || '[]'));
        const saved = entry ? addEvent(stored, { ...entry, at: Date.now() }) : stored;
        if (entry) localStorage.setItem(key, JSON.stringify(saved));
        if (!cancelled) { setEvents(saved); setStatus('Saved in this browser'); }
      } catch {
        if (!cancelled) setStatus('History unavailable. You can still use the hints.');
      }
    }
    queueMicrotask(() => { if (!cancelled) void restore(); });
    return () => { cancelled = true; };
  }, [user, entryId, kind]);
  return { events, status };
}

function Drill({ kind }: { kind: Kind }) {
  const lesson = lessons[kind];
  const [pick, setPick] = useState<number>();
  return <div className="space-y-3">
    <h3 className="font-semibold">Quick check · {lesson.title}</h3>
    <p>{lesson.question}</p>
    <div role="group" aria-label="Quick check answers" className="flex flex-wrap gap-2">
      {lesson.options.map((label,i) => <Button key={i} variant={pick === i ? 'default' : 'outline'}
        className="whitespace-normal h-auto text-left" aria-pressed={pick === i}
        onClick={() => setPick(i)}>{label}</Button>)}
    </div>
    {pick !== undefined && <p role="status" className="flex gap-2 items-start">
      {pick === lesson.answer ? <><CheckCircle2 className="w-4 shrink-0 text-zinc-800 dark:text-zinc-200"/>{lesson.why}</>
        : 'Try again. Trace the example with the smallest possible input.'}
    </p>}
  </div>;
}

function Guidance({ current, repeats }: { current: Case; repeats: number }) {
  const { user } = useAuth();
  const kind = classify(current.diagnostic);
  const lesson = lessons[kind];
  const [shown, setShown] = useState(1);
  const [advice, setAdvice] = useState<z.infer<typeof mentorReply>>();
  const [route,setRoute] = useState('local');
  const sample = process.env.NODE_ENV === 'development' && /^sample-[0-5]$/.test(current.id) && !user;
  const [limited,setLimited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const hints = advice?.hints ?? lesson.hints;
  async function ask() {
    if (busy || (!user && !sample)) return;
    setBusy(true);
    setFailed(false);
    try {
      const { language, code, diagnostic } = current;
      const res = await fetch(sample ? '/api/mentor?example=' + current.id.slice(7) : '/api/mentor', {
        method: 'POST', headers: { 'Content-Type': 'application/json',
          ...(user ? {Authorization: 'Bearer ' + await user.getIdToken()} : {}) },
        body: sample ? undefined : JSON.stringify({ language, code: code.slice(0,6000), diagnostic: diagnostic.slice(-2000), repeats, route }),
        signal: AbortSignal.timeout(220000),
      });
      setLimited(res.status===429);
      if (!res.ok) throw new Error();
      setAdvice(mentorReply.parse(await res.json()));
      setShown(1);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4">
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-300">
        <Lightbulb className="w-4"/>{advice ? advice.provider : 'Built-in hints'}
      </div>
      <h2 className="font-semibold text-xl mt-1">{lesson.title}</h2>
      {repeats > 1 && kind !== 'other' && <p className="text-sm mt-2">This category came up {repeats} times recently. Try the quick check before another run.</p>}
    </div>
    <ol aria-live="polite" className="space-y-2">
      {hints.slice(0,shown).map((text,i) => <li key={i} className="bg-muted p-4 rounded-xl">
        <span className="font-semibold block mb-1">{['1 · Locate','2 · Trace','3 · Repair'][i]}</span>{text}
      </li>)}
    </ol>
    {shown < 3 ? <Button variant="outline" onClick={() => setShown(shown + 1)}>Show hint {shown + 1} of 3</Button> :
      advice && <div className="space-y-2"><p><strong>Another approach</strong> {advice.alternative}</p><p><strong>Test case</strong> {advice.test}</p></div>}
    {advice && <div className="space-y-2 rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">{advice.reason} · {advice.via} · {(advice.elapsed/1000).toFixed(1)} s</p>
      {advice.worked && <p className="text-xs">AI opening question with a Devly trace, repair tip and test.</p>}
      <details><summary className="font-medium cursor-pointer">Devly lessons used ({advice.sources.length})</summary>
        {advice.sources.map(source=><div key={source.id} className="mt-3"><strong>{source.title}</strong>
          <p className="text-muted-foreground">{source.text}</p></div>)}
      </details>
      <Button size="sm" variant="outline" onClick={()=>{setAdvice(undefined);setShown(1);}}>Back to built-in hints</Button>
    </div>}
    {!advice && (user || sample) && process.env.NEXT_PUBLIC_LEARNING_DEMO !== '1' &&
      <div className="space-y-3 rounded-xl border p-4">
        <h3 className="font-semibold">AI tutor</h3>
        {!sample && <label className="block text-sm">Choose a model
          <select value={route} disabled={busy} onChange={e=>{setRoute(e.target.value);setFailed(false);}}
            className="mt-1 block w-full rounded-lg border bg-background p-2">
            <option value="local">Ollama only</option>
            <option value="auto">Automatic · Ollama and Gemini</option>
            <option value="cloud">Gemini only</option>
          </select></label>}
        <p className="text-xs text-muted-foreground">{sample ? 'Try this built-in example with Ollama on the Devly server. No sign-in needed.' :
          route==='local' ? 'Runs on the Devly server using Ollama. No Gemini request.' :
          'Selecting this mode allows Gemini to receive the code, diagnostic and recent error count. Remove private data first.'}</p>
        {route==='auto' && <p className="text-xs">Complex cases go to Gemini first. Other cases use Ollama first. Either can serve as backup.</p>}
        <Button disabled={busy || !current.code.trim()} onClick={ask}><Sparkles className="mr-2 w-4"/>
          {busy ? 'Preparing hints…' : route==='local' ? 'Ask Ollama' : route==='cloud' ? 'Ask Gemini' : 'Ask AI tutor'}</Button>
        {busy && <p role="status" className="text-xs">Loading the model can take a minute. Built-in hints are available above.</p>}
        {failed && <p role="alert">{limited?'Tutor busy. Try again in a minute.':'The model could not provide valid guidance. You can still use the built-in hints.'}</p>}
      </div>}
  </div>;
}

export function MentorPanel({ current, example = false }: { current: Case; example?: boolean }) {
  const { events, status } = useHistory(example ? undefined : current);
  const kind = classify(current.diagnostic);
  const counts = frequencies(events);
  const [target, setTarget] = useState<Kind>();
  const repeats = example ? 0 : counts.find(row => row.kind === kind)?.count ?? 0;
  const focus = target ?? kind;
  return <section className="space-y-5 text-sm font-sans leading-relaxed text-foreground">
    <Guidance current={current} repeats={repeats}/>
    <div className="border-t pt-5"><Drill kind={focus} key={focus}/></div>
    <div className="border-t pt-5 space-y-2">
      <h3 className="font-semibold">Recent errors</h3>
      <p className="text-xs text-muted-foreground">{status} · Last 30 reports · Examples excluded</p>
      {!events.length && <p>Analyse one of your errors to start tracking patterns.</p>}
      {counts.map(row => <button key={row.kind} aria-pressed={focus === row.kind} onClick={() => setTarget(row.kind)}
        className="w-full text-left flex justify-between gap-3 border rounded-lg p-3 hover:bg-muted aria-pressed:border-zinc-900 dark:border-zinc-200">
        <span>{lessons[row.kind].title} · {row.count}</span><span className="text-zinc-900 dark:text-zinc-300">Practise</span>
      </button>)}
      {!!events.length && <details className="text-xs">
        <summary className="cursor-pointer py-2">Report timeline</summary>
        {events.map(e => <p className="py-1" key={e.id}>{new Date(e.at).toLocaleString()} · {lessons[e.kind].title}</p>)}
      </details>}
    </div>
    <Link className="block underline underline-offset-4" href="/tutor">Ask the AI tutor a follow-up</Link>
    <Link className="inline-block underline underline-offset-4" href="/learn">Continue Python practice</Link>
  </section>;
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Code2, Lightbulb } from 'lucide-react';
import { MentorPanel } from '@/components/mentor-panel';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { classify, examples, lessons, type Case } from '@/lib/mentor';

export default function MentorPage() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8">Loading mentor…</p>;
  return <Workspace key={user?.uid ?? 'guest'} signedIn={!!user}/>;
}

function Workspace({ signedIn }: { signedIn: boolean }) {
  const [example, setExample] = useState(true);
  const [draft, setDraft] = useState({ language: 'python', code: '', diagnostic: '' });
  const [current, setCurrent] = useState<Case>({ ...examples[0], id: 'sample-0' });
  const [personal, setPersonal] = useState<Case>();
  const demo = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('devly-mentor-handoff');
      if (!raw) return;
      sessionStorage.removeItem('devly-mentor-handoff');
      const data = JSON.parse(raw);
      if (data && typeof data.diagnostic === 'string' && data.diagnostic.trim()) {
        const handoff = {
          language: typeof data.language === 'string' && data.language.trim() ? data.language.slice(0, 40) : 'python',
          code: typeof data.code === 'string' ? data.code.slice(0, 6000) : '',
          diagnostic: data.diagnostic.slice(0, 2000),
        };
        setDraft(handoff);
        setExample(false);
        setPersonal({ ...handoff, id: crypto.randomUUID() });
      }
    } catch {
      // Ignore malformed handoff payload
    }
  }, []);
  const selected = example ? current : personal;
  const unchanged = personal && personal.code === draft.code && personal.language === draft.language && personal.diagnostic === draft.diagnostic;
  return <section className="max-w-6xl mx-auto px-5 py-10 space-y-6">
    <div className="flex gap-4 items-end flex-wrap justify-between">
      <div>
        <p className="text-zinc-900 dark:text-zinc-300 uppercase text-xs font-semibold tracking-widest">Debugging lab</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">Coding mentor</h1>
        <p className="text-muted-foreground mt-2">Trace a failure, reveal hints one at a time and test your understanding.</p>
      </div>
      {signedIn && <Link href="/compiler" className="flex items-center text-sm font-semibold gap-2">Open compiler <ArrowRight className="w-4"/></Link>}
    </div>
    <div className="grid lg:grid-cols-2 items-start gap-5">
      <article className="min-w-0 rounded-2xl glass-panel p-5 sm:p-7 space-y-5">
        <div role="group" aria-label="Source" className="flex flex-wrap gap-2">
          <Button variant={example ? 'default' : 'outline'} aria-pressed={example} onClick={() => setExample(true)}>Examples</Button>
          <Button variant={!example ? 'default' : 'outline'} aria-pressed={!example} onClick={() => setExample(false)}>My code</Button>
        </div>
        {example ? <>
          <label className="block text-sm font-medium">Choose a debugging example
            <select value={current.id} onChange={e => {
              const id = e.target.value;
              setCurrent({ ...examples[Number(id.split('-')[1])], id });
            }} className="block mt-2 w-full p-3 border rounded-xl bg-background">
              {examples.map((x,i) => <option value={'sample-' + i} key={i}>{lessons[classify(x.diagnostic)].title} · {x.language}</option>)}
            </select>
          </label>
          <div className="rounded-xl bg-zinc-950 text-white overflow-hidden">
            <p className="text-xs px-4 py-3 flex items-center gap-2 border-b border-zinc-800 text-zinc-400"><Code2 className="w-4"/>{current.language}</p>
            <pre className="p-5 text-zinc-200 overflow-auto text-sm leading-7">{current.code}</pre>
          </div>
          <div className="rounded-xl bg-red-500/10 p-4">
            <h2 className="text-xs font-semibold text-red-700 dark:text-red-300 mb-2">Example error</h2>
            <pre className="text-sm whitespace-pre-wrap break-words">{current.diagnostic}</pre>
          </div>
        </> : <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          if (draft.diagnostic.trim() && draft.language.trim() && !unchanged) setPersonal({ ...draft, id: crypto.randomUUID() });
        }}>
          <label className="block font-medium text-sm">Language
            <input required maxLength={40} className="block w-full rounded-xl border bg-background p-3 mt-2" value={draft.language}
              onChange={e => setDraft({ ...draft, language: e.target.value })}/>
          </label>
          <label className="block font-medium text-sm">Source code (optional)
            <textarea maxLength={6000} spellCheck={false} rows={6} value={draft.code} placeholder="Paste a short snippet"
              className="block w-full p-4 mt-2 rounded-xl bg-zinc-950 text-zinc-200 font-mono"
              onChange={e => setDraft({ ...draft, code: e.target.value })}/>
          </label>
          <label className="block font-medium text-sm">Compiler or runtime error
            <textarea required maxLength={2000} rows={3} value={draft.diagnostic} placeholder="Paste the error message"
              className="block w-full p-3 mt-2 rounded-xl bg-background border font-mono"
              onChange={e => setDraft({ ...draft, diagnostic: e.target.value })}/>
          </label>
          <p className="text-xs text-muted-foreground">This form does not run code. History saves the category, time and report ID. Remove secrets before requesting AI feedback.</p>
          <Button disabled={!draft.diagnostic.trim() || !draft.language.trim() || !!unchanged}>Analyse error</Button>
        </form>}
        {demo && <p className="text-sm text-muted-foreground">Local demo · Built-in hints and practice work without Gemini.</p>}
        {!signedIn && !demo && <Link className="text-sm underline" href="/login?redirect=/mentor">Sign in to use Ollama or Gemini with your own code</Link>}
      </article>
      <article className="min-w-0 rounded-2xl glass-panel p-5 sm:p-7">
        {selected && (example || unchanged) ? <MentorPanel key={selected.id} current={selected} example={example}/> :
          <div className="py-8 text-center space-y-2">
            <Lightbulb className="mx-auto w-8 h-8 text-zinc-800 dark:text-zinc-200"/>
            <h2 className="font-semibold">Start with the error message</h2>
            <p className="text-sm text-muted-foreground">Select Analyse error to see a first hint and a practice question.</p>
          </div>}
      </article>
    </div>
  </section>;
}

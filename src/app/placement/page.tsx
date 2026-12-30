'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Download, Save } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { MatchForm, roleName } from '@/components/placement-match';
import { MockInterview } from '@/components/mock-interview';
import { match, planSchema, roadmap, type Plan } from '@/lib/placement';
import { diagnosticSize, profile, readHistory, type Attempt } from '@/lib/learning';

const demo = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';
const tabs = ['Résumé match','Daily plan','Mock interview'];

async function request(user: User|null, view: string, plan?: Plan) {
  const headers = new Headers({'Content-Type':'application/json'});
  if (user) headers.set('Authorization','Bearer ' + await user.getIdToken());
  const res = await fetch('/api/learn/history' + view,{
    headers,method:plan ? 'POST' : 'GET',body:plan && JSON.stringify(plan),cache:'no-store',
  });
  if (!res.ok) throw new Error('Unavailable');
  return res.status === 204 ? null : res.json();
}

export default function Placement() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-10">Loading placements…</p>;
  const id = demo ? 'demo' : user ? 'uid-' + user.uid : 'guest';
  return <Workspace key={id} user={user} id={id}/>;
}

function Workspace({user,id}: {user:User|null; id:string}) {
  const [tab,setTab] = useState(0);
  const [plan,setPlan] = useState<Plan>();
  const [remote,setRemote] = useState<boolean>();
  const [ready,setReady] = useState(false);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  const [topic,setTopic] = useState<string>();
  const [session,setSession] = useState(0);
  const [dirty,setDirty] = useState(false);
  const storage = 'devly-placement-v1-' + id;
  const usesPython = !!plan?.requirements.includes('Python');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = demo || user ? await request(user,'?view=placement') : null;
        if (cancelled) return;
        const saved = data ? data.plan : JSON.parse(localStorage.getItem(storage) ?? 'null');
        if (saved) { setPlan(planSchema.parse(saved)); setTab(1); }
        setRemote(!!data);
      } catch {
        if (!cancelled) setStatus('Could not load your saved plan. Reload before saving. You can still build and download a plan.');
      } finally { if (!cancelled) setReady(true); }
    }
    queueMicrotask(() => { if (!cancelled) void load(); });
    return () => { cancelled = true; };
  },[storage,user]);

  useEffect(() => {
    if (!usesPython) return;
    let cancelled = false;
    async function review() {
      try {
        const data = demo || user ? await request(user,'') : null;
        const history: Attempt[] = data ? data.history : readHistory(localStorage.getItem('devly-python-v1-' + id));
        if (cancelled || history.length < diagnosticSize) return;
        const weak = profile(history).filter(s => !s.mastered).sort((a,b) => a.score-b.score)[0];
        setTopic(weak?.name);
      } catch { /* The plan is usable without a Python assessment. */ }
    }
    void review();
    return () => {cancelled=true;};
  },[usesPython,id,user]);

  async function save() {
    if (!plan || busy || remote === undefined) return;
    setBusy(true);
    try {
      if (remote) {
        if (!await request(user,'?view=placement',plan)) throw new Error('Unavailable');
      } else localStorage.setItem(storage,JSON.stringify(plan));
      setDirty(false);
      setStatus(remote ? 'Plan saved in PostgreSQL.' : 'Plan saved in this browser.');
    } catch { setStatus('Save failed. Your checklist is still available in this tab.'); }
    finally {setBusy(false);}
  }

  function build(next: Plan) {
    if (plan && !confirm('Start a new checklist and interview? Your saved plan remains unchanged until you save again.')) return;
    setPlan(next); setSession(s => s+1); setDirty(true); setTab(1); setStatus('');
  }

  const tasks = plan ? roadmap(plan,topic) : [];
  const gaps = plan ? match(plan.skills,plan.requirements).gaps : [];
  function download() {
    if (!plan) return;
    const lines = ['Devly · ' + roleName(plan.role), 'Skills to review · ' + (gaps.join(', ') || 'Reinforce existing skills'),'',
      ...tasks.map((t,i) => (plan.done.includes(i+1) ? '[x] ' : '[ ] ') + 'Day ' + (i+1) + ' · ' + t.skill + ' · ' + t.task)];
    const a = document.createElement('a');
    a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    a.download='devly-preparation.txt';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href),1000);
  }

  if (!ready) return <p className="p-10">Restoring your plan…</p>;
  return <section className="max-w-6xl mx-auto px-5 py-9 space-y-6">
    <header className="space-y-2">
      <div className="uppercase tracking-widest text-xs text-zinc-900 dark:text-zinc-300 flex gap-2 items-center font-semibold">
        <BriefcaseBusiness className="w-4 h-4"/>Career preparation
      </div>
      <h1 className="font-bold tracking-tight text-3xl sm:text-4xl">Placement preparation</h1>
      <p className="text-muted-foreground text-sm">Compare your experience with a role, practise missing skills and rehearse your interview.</p>
    </header>
    <nav aria-label="Placement steps" className="flex flex-wrap gap-2 border-b">
      {tabs.map((name,i) => <button key={name} aria-pressed={tab===i} disabled={!!i && !plan}
        onClick={() => setTab(i)} className="text-sm font-semibold px-2 pb-3 border-b-2 border-transparent aria-pressed:border-zinc-900 dark:border-zinc-200 disabled:opacity-50">
        {i+1}. {name}</button>)}
    </nav>
    {status && <p role="status" className="text-sm bg-muted rounded-xl p-3">{status}</p>}
    <div hidden={tab!==0}><MatchForm initial={plan} build={build}/></div>
    {plan && <>
      <div hidden={tab!==1}>
        <section className="space-y-5">
          <div className="rounded-2xl p-5 border space-y-4">
            <div className="flex gap-3 items-center flex-wrap justify-between">
              <div>
                <h2 className="text-xl font-bold">{roleName(plan.role)}</h2>
                <p className="text-sm text-muted-foreground">{plan.done.length} of {plan.days} days complete {dirty && '· Unsaved changes'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={download}><Download className="w-4 mr-2"/>Download</Button>
                <Button onClick={save} disabled={!dirty || busy || remote===undefined}><Save className="w-4 mr-2"/>{busy ? 'Saving…' : 'Save plan'}</Button>
              </div>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 h-full" style={{width:(100*plan.done.length/plan.days)+'%'}}/></div>
            <p className="text-sm">{gaps.length ? 'Review first · ' + gaps.join(', ') : 'Practise explaining the skills already in your résumé.'}</p>
            <p className="text-xs text-muted-foreground">{remote===undefined ? 'Saving is unavailable. Download a copy.' :
              'Save replaces your current plan ' + (remote ? 'in PostgreSQL' : 'in this browser') + '. Only the role, skill lists, duration and completed days are saved.'}</p>
            {usesPython && <Link href="/learn" className="block text-sm underline underline-offset-4">
              {topic ? 'Python practice · Review ' + topic : 'Open the Python assessment'}
            </Link>}
          </div>
          {Array.from({length:Math.ceil(tasks.length/7)},(_,week) => <section key={week} className="rounded-xl border overflow-hidden">
            <h3 className="font-semibold px-5 py-3 bg-muted text-sm">Week {week+1}</h3>
            {tasks.slice(week*7,week*7+7).map((t,j) => {
              const day=week*7+j+1;
              const done=plan.done.includes(day);
              return <label key={day} className="flex gap-3 items-start px-5 py-4 border-t cursor-pointer text-sm">
                <input className="mt-1 accent-zinc-500" type="checkbox" disabled={busy} checked={done} onChange={() => {
                  setPlan({...plan,done:done ? plan.done.filter(d => d!==day) : [...plan.done,day]});
                  setDirty(true);setStatus('');
                }}/>
                <span className="w-14 shrink-0 text-muted-foreground">Day {day}</span>
                <span className={done ? 'line-through text-muted-foreground' : ''}><strong>{t.skill}</strong> · {t.task}</span>
              </label>;
            })}
          </section>)}
          <Button onClick={() => setTab(2)}>Practise interview</Button>
        </section>
      </div>
      <div hidden={tab!==2}><MockInterview key={session} plan={plan}/></div>
    </>}
  </section>;
}

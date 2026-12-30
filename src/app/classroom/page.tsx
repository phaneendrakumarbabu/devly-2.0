'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { User } from 'firebase/auth';
import { GraduationCap, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { roles, type Action, type Dashboard, type Role } from '@/lib/classroom';
import { Overview, Summary } from '@/components/class-overview';
import { ProctorPanel } from '@/components/class-proctor';
import { Assignments, Manage, field, type ProctorLogPayload } from '@/components/class-work';

const demo = process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';
const names = { admin:'Admin', faculty:'Faculty', student:'Student' };

export default function ClassroomPage() {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="max-w-5xl mx-auto p-6 md:p-10 space-y-5 animate-pulse">
      <div className="h-8 w-48 rounded-lg bg-[var(--muted)]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-xl border border-[var(--border)] bg-[var(--card)]" />)}
      </div>
      <div className="h-64 rounded-xl border border-[var(--border)] bg-[var(--card)]" />
    </div>
  );
  if (!demo && !user) return <div className="max-w-xl mx-auto p-10 space-y-4">
    <h1 className="font-bold text-2xl">Classroom</h1>
    <p>Sign in to access your classes and assignments.</p>
    <Button asChild><Link href="/login?redirect=/classroom">Sign in</Link></Button>
  </div>;
  return <Workspace key={user?.uid ?? 'demo'} user={user}/>;
}

function Workspace({user}: {user: User | null}) {
  const [state,setState] = useState<Dashboard>();
  const [busy,setBusy] = useState(true);
  const [view,setView] = useState<Role>('faculty');
  const [tab,setTab] = useState('Overview');
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const room = state?.classes.find(c => c.id === state.selected);
  const load = useCallback(async (role: Role, id?: string, action?: Action) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const params = new URLSearchParams({ view:'classroom' });
      if (demo) params.set('as',role);
      if (id) params.set('room',id);
      const headers = new Headers({'Content-Type':'application/json'});
      if (user) headers.set('Authorization','Bearer ' + await user.getIdToken());
      const res = await fetch('/api/learn/history?' + params.toString(), {
        headers, method: action ? 'POST' : 'GET', body: action && JSON.stringify(action), cache:'no-store',
      });
      if (res.status === 204) throw new Error(demo ? 'The classroom needs PostgreSQL. Start Devly with npm run demo:db.' : 'The classroom database is not configured.');
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (res.status === 401 || res.status === 403) setState(undefined);
        throw new Error(data?.error ?? (res.status === 400 ? 'Check the class code and form fields.' : 'Could not load the classroom. Please try again.'));
      }
      const next: Dashboard = await res.json();
      setState(next);
      setView(role);
      if ((!action && !id) || (action && ['create','join','leave','delete_class'].includes(action.action))) setTab('Overview');
      if (action) {
        const notice = ({
          create:'Class created.',
          rename:'Class title updated.',
          delete_class:'Class deleted.',
          rotate_invite:'New invite code generated.',
          remove_student:'Student removed from class.',
          join:'Class joined.',
          leave:'You left the class.',
          publish:'Assignment published.',
          update_assignment:'Assignment updated.',
          delete_assignment:'Assignment deleted.',
          close:'Assignment status updated.',
          transfer:'Instructor updated.',
          log_proctor_event:'',
          clear_proctor_logs:'Proctoring logs cleared.',
        })[action.action];
        if (notice) setMessage(notice);
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your classroom.');
      return false;
    } finally { setBusy(false); }
  },[user]);

  useEffect(() => {
    let stopped = false;
    queueMicrotask(() => { if (!stopped) void load('faculty'); });
    return () => { stopped = true; };
  },[load]);
  const submit = (a: Action) => load(view,undefined,a);
  const logProctor = useCallback(async (classId: string, event: ProctorLogPayload) => {
    try {
      const params = new URLSearchParams({ view:'classroom' });
      if (demo) params.set('as', view);
      const headers = new Headers({ 'Content-Type':'application/json' });
      if (user) headers.set('Authorization','Bearer ' + await user.getIdToken());
      const payload: Action = {
        action:'log_proctor_event',
        classId,
        assignment: event.assignment,
        eventType: event.eventType,
        detail: event.detail ?? '',
        score: event.score,
        total: event.total,
        violations: event.violations ?? 0,
      };
      await fetch('/api/learn/history?' + params.toString(), {
        headers, method:'POST', body:JSON.stringify(payload), cache:'no-store', keepalive:true,
      });
    } catch {
      // Silent best-effort logging so an active quiz never crashes on transient network issues.
    }
  }, [user, view]);
  const totalProctorFlags = (state?.proctorSummary ?? []).reduce((acc, r) => acc + r.totalFlags, 0);

  return <section className="max-w-6xl px-5 py-8 mx-auto space-y-5">
    {demo && <div className="flex flex-wrap items-center gap-3 justify-between bg-muted p-3 rounded-xl">
      <p className="text-xs max-w-md">Local demo · Six simulated learners and your browser’s practice history. Switch roles to explore access.</p>
      <div className="flex gap-1" role="group" aria-label="Demo role">
        {roles.map(role => <Button key={role} variant={view === role ? 'default' : 'ghost'} size="sm"
          aria-pressed={view === role} disabled={busy} onClick={() => load(role)}>{names[role]}</Button>)}
      </div>
    </div>}
    <header className="flex flex-wrap justify-between gap-4 items-end">
      <div>
        <div className="uppercase tracking-widest text-xs font-semibold text-zinc-900 dark:text-zinc-300 flex items-center gap-2">
          <GraduationCap className="w-5"/>Devly classroom</div>
        <h1 className="text-3xl font-bold tracking-tight mt-2">{state ? names[state.role] + ' dashboard' : 'Classroom'}</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        {!!state?.classes.length && <select className="p-2 rounded-lg border bg-background text-sm max-w-[70vw]" aria-label="Class"
          value={state.selected} disabled={busy} onChange={e => load(view,e.target.value)}>
          {state.classes.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>}
        <Button disabled={busy} variant="outline" onClick={() => load(view,room?.id)}><RefreshCw className="h-4 w-4 mr-2"/>Refresh</Button>
      </div>
    </header>
    {error && <p role="alert" className="p-4 bg-red-500/10 rounded-xl">{error}</p>}
    {message && <p role="status" className="text-sm text-zinc-900 dark:text-zinc-300">{message}</p>}
    {!state && busy && <p>Loading class data…</p>}
    {state && <>
      {state.role === 'admin' && <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2 justify-between">
          <h2 className="font-semibold">Class directory · {state.classes.length}</h2>
          <p className="text-sm text-muted-foreground">{new Set(state.classes.map(c => c.instructor)).size} assigned {new Set(state.classes.map(c => c.instructor)).size === 1 ? 'instructor' : 'instructors'}</p>
        </div>
        <div className="flex gap-2 flex-wrap">{state.classes.map(c => <button key={c.id} disabled={busy} onClick={() => load(view,c.id)}
          aria-pressed={room?.id===c.id} className="border rounded-lg px-3 py-2 text-left text-sm aria-pressed:border-zinc-900 dark:border-zinc-200">
          <span className="font-medium">{c.title}</span><span className="block text-xs text-muted-foreground">{c.instructor}</span>
        </button>)}</div>
        <form className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end text-sm" onSubmit={async e => {
          e.preventDefault();
          const form=e.currentTarget;
          const data=new FormData(form);
          if (await submit({action:'create',title:String(data.get('title')),instructor:String(data.get('instructor'))})) form.reset();
        }}>
          <label>Class name<input className={field} name="title" required maxLength={80}/></label>
          <label>Instructor UID<input className={field} name="instructor" required maxLength={128} defaultValue={demo ? 'faculty' : ''}/></label>
          <Button disabled={busy}>Create class</Button>
        </form>
      </section>}
      {state.role !== 'admin' && <details className="text-sm glass-panel rounded-2xl p-4" open={!room}>
        <summary className="cursor-pointer font-medium">Join class</summary>
        <p className="my-3 text-muted-foreground">Joining shares your current run scores and activity, assignment progress and aggregate error categories with the instructor and admins. Leave to revoke access.</p>
        <form className="grid sm:grid-cols-[1fr_1fr_auto] items-end gap-3" onSubmit={async e => {
          e.preventDefault();
          const form=e.currentTarget;
          const data=new FormData(form);
          if (await submit({action:'join',invite:String(data.get('invite')),alias:String(data.get('alias'))})) form.reset();
        }}>
          <label>Class code<input className={field} name="invite" required/></label>
          <label>Display name<input className={field} name="alias" maxLength={80} required/></label>
          <Button disabled={busy}>Join class</Button>
        </form>
      </details>}
      {room && <div className="space-y-5" key={room.id + view}>
        {room.manages ? <>
          <Summary state={state}/>
          <div className="flex gap-1 border-b overflow-x-auto">
            {['Overview','Assignments','Proctoring','Manage'].map(label => <button key={label} onClick={() => setTab(label)}
              className="py-3 px-3 font-semibold text-sm border-b-2 border-transparent text-muted-foreground aria-pressed:text-foreground aria-pressed:border-zinc-900 dark:border-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              aria-pressed={label === tab}>
                {label}
                {label === 'Proctoring' && totalProctorFlags > 0 && (
                  <span className="rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums">
                    {totalProctorFlags}
                  </span>
                )}
              </button>)}
          </div>
          {tab === 'Overview' ? <Overview state={state}/> : tab === 'Assignments' ?
            <Assignments
              room={room}
              state={state}
              busy={busy}
              submit={submit}
              onLogProctor={(ev) => void logProctor(room.id, ev)}
              onRefresh={() => void load(view, room.id)}
            /> : tab === 'Proctoring' ?
            <ProctorPanel
              room={room}
              state={state}
              busy={busy}
              submit={submit}
              refresh={() => void load(view, room.id)}
            /> :
            <Manage room={room} state={state} busy={busy} submit={submit}/>}
        </> : <>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-lg">My assignments · {state.students[0]?.alias}</h2>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
              if (confirm('Leave this class? Your personal learning records will remain. Rejoining starts a new enrollment.')) void submit({action:'leave',classId:room.id});
            }}>Leave class</Button>
          </div>
          <p className="text-sm text-muted-foreground">Only correct practice answers after enrollment and publication count. If you finished the track, restart it to continue. Earlier qualifying answers still count.</p>
          <Assignments
            room={room}
            state={state}
            busy={busy}
            submit={submit}
            onLogProctor={(ev) => void logProctor(room.id, ev)}
          />
        </>}
      </div>}
    </>}
  </section>;
}

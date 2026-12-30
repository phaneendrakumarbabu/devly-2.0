'use client';

import { useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { extract, match, rank, resumeTips, skillNames, targets, type Plan } from '@/lib/placement';
import { careerPaths } from '@/lib/career-paths';
import { readResume } from '@/lib/read-resume';

const sample = 'Projects\nBuilt a library tracker with Java, Spring Boot and PostgreSQL. Designed REST APIs for borrowing books. Added 18 unit tests using JUnit. Collaborated using Git.';
export function roleName(id: string) {
  return careerPaths.find(role => role.slug === id)?.name ?? id;
}
function Checklist({value, change}: {value:string[]; change:(items:string[])=>void}) {
  return <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
    {skillNames.map(s => <label key={s} className="flex gap-1 items-center">
      <input type="checkbox" checked={value.includes(s)} onChange={() => change(value.includes(s) ? value.filter(x => x!==s) : [...value,s])}/>{s}
    </label>)}
  </div>;
}

export function MatchForm({initial,build}: {initial?:Plan; build:(plan:Plan)=>void}) {
  const [resume,setResume] = useState('');
  const [job,setJob] = useState('');
  const [role,setRole] = useState(initial?.role ?? 'backend-developer');
  const [skills,setSkills] = useState<string[]>(initial?.skills ?? []);
  const [requirements,setRequirements] = useState(initial?.requirements ?? targets[role]);
  const [days,setDays] = useState<14|30>(initial?.days ?? 30);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [custom,setCustom] = useState(!!initial && initial.requirements.join() !== targets[role].join());
  const [example,setExample] = useState(false);
  const report = match(skills,requirements);
  const tips = resumeTips(resume);
  const [showResults,setShowResults] = useState(!!initial);
  function input(text: string, isSample = false) {
    setResume(text);
    setExample(isSample);
    setError('');
    setSkills(extract(text));
    setShowResults(!!text.trim());
  }
  function choose(id: string) {
    setRole(id);
    if (!custom) setRequirements(targets[id]);
  }
  return <div className="grid lg:grid-cols-[1.05fr_1fr] gap-5 items-start">
    <section className="border p-5 sm:p-6 rounded-2xl bg-card space-y-5 min-w-0">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <h2 className="text-lg font-semibold">Résumé and role</h2>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => {
          input(sample,true);setJob('');setRole('backend-developer');setRequirements(targets['backend-developer']);setCustom(false);
        }}>Try sample résumé</Button>
      </div>
      <label className="text-sm font-medium block">Résumé text {example && <span className="text-zinc-800">· Sample</span>}
        <textarea className="block w-full mt-2 bg-background rounded-xl p-3 border font-normal" disabled={busy} value={resume}
          placeholder="Paste a résumé or project summary. You can omit contact details." rows={6} maxLength={30000}
          onChange={e => input(e.target.value)}/>
      </label>
      <div className="flex items-center gap-3 flex-wrap">
        <label className="inline-flex items-center gap-2 px-3 py-2 text-sm border rounded-lg cursor-pointer focus-within:ring-2">
          <Upload className="w-4 h-4"/>{busy ? 'Reading…' : 'Choose PDF or TXT'}
          <input disabled={busy} type="file" accept=".pdf,.txt" className="sr-only" onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setBusy(true);
            try { input(await readResume(file)); }
            catch (err) { setError(err instanceof Error ? err.message : 'Paste your résumé text instead.'); }
            finally { setBusy(false); }
          }}/>
        </label>
        <span className="text-xs text-muted-foreground">5 MB · First 10 pages · 30,000 characters</span>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <p className="text-xs text-muted-foreground">Files and pasted text stay in this tab. Check the extracted text before relying on matches.</p>
      <label className="block text-sm font-medium">Target role
        <select className="block w-full mt-2 border bg-background p-3 rounded-xl" value={role} onChange={e => choose(e.target.value)}>
          {careerPaths.map(r => <option key={r.slug} value={r.slug}>{r.name}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium block">Job description (optional)
        <textarea value={job} rows={4} maxLength={20000} placeholder="Paste a posting to replace the sample role requirements."
          className="block w-full mt-2 bg-background rounded-xl p-3 border font-normal" onChange={e => {
            const text = e.target.value;
            setJob(text);setCustom(!!text.trim());setRequirements(text.trim() ? extract(text) : targets[role]);
          }}/>
      </label>
      {custom && <Button variant="outline" size="sm" onClick={() => {
        setJob('');setCustom(false);setRequirements(targets[role]);
      }}>Use role template</Button>}
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Edit requirements · {requirements.length}</summary>
        <p className="text-xs mt-2 text-muted-foreground">Remove optional skills or alternatives. Custom requirements stay fixed when switching the interview role.</p>
        <Checklist value={requirements} change={s => {setCustom(true);setRequirements(s);}}/>
      </details>
    </section>
    <div className="space-y-5 min-w-0">
      <section className="border rounded-2xl bg-card p-5 sm:p-6 space-y-4">
        <p className="text-xs uppercase tracking-wider text-zinc-900 dark:text-zinc-300 font-semibold">{custom ? 'Custom requirements' : 'Role template'} · {roleName(role)}</p>
        {showResults ? <>
          {report.percent !== null ? <div className="flex items-center gap-4">
            <span className="font-bold tracking-tight text-4xl">{report.percent}%</span>
            <span className="text-sm">{report.found.length} of {requirements.length} skills mentioned</span>
          </div> : <p role="alert">No recognised requirements. Edit them manually or use the role template.</p>}
          <div className="h-2 rounded-full overflow-hidden bg-muted"><div className="bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 h-full transition-all" style={{width:(report.percent ?? 0) + '%'}}/></div>
          {['Mentioned','To review'].map((label,i) => {
            const items = i ? report.gaps : report.found;
            return <div key={label}><h3 className="text-sm font-semibold mb-2">{label}</h3>
              <div className="flex flex-wrap gap-1.5">{items.length ? items.map(s =>
                <span key={s} className={'text-xs rounded-md px-2 py-1 ' + (i ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300' : 'bg-zinc-400 dark:bg-zinc-300/10 text-blue-800 dark:text-zinc-200')}>{s}</span>)
                : <span className="text-xs text-muted-foreground">None</span>}</div></div>;
          })}
          <p className="text-xs text-muted-foreground">This counts keyword matches. Missing words may reflect how you wrote your résumé. The percentage does not measure proficiency or predict hiring.</p>
        </> : <div className="rounded-xl bg-muted p-5 space-y-3">
          <FileText className="text-zinc-800 w-7 h-7"/>
          <h2 className="font-semibold">Find the gaps in your résumé</h2>
          <p className="text-sm">Enter your experience, try an example or select skills below. Compare seven roles and create a daily practice plan.</p>
        </div>}
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Review my skills · {skills.length}</summary>
          <p className="text-xs text-muted-foreground mt-2">You can correct keyword matches here. Editing résumé text scans it again.</p>
          <Checklist value={skills} change={s => { setSkills(s); setShowResults(true); }}/>
        </details>
        {!!resume.trim() && <div className="text-sm space-y-1">
          <h3 className="font-semibold">Résumé suggestions</h3>
          {tips.length ? <ul className="list-disc pl-5 space-y-1">{tips.map(t => <li key={t}>{t}</li>)}</ul> :
            <p>Project, action and outcome cues found. Check that each claim is accurate.</p>}
        </div>}
        {showResults && requirements.length > days - 4 && <p className="text-xs text-muted-foreground">
          This plan has {days-4} skill days. Missing skills come first. Narrow the requirements to cover every skill individually.
        </p>}
        <div className="flex flex-wrap gap-2 pt-2">
          <select aria-label="Plan duration" className="border bg-background text-sm rounded-lg p-2" value={days} onChange={e => setDays(Number(e.target.value) as 14|30)}>
            <option value={14}>14 days</option><option value={30}>30 days</option>
          </select>
          <Button className="flex-1" disabled={!showResults || !requirements.length || busy} onClick={() => build({role,skills,requirements,days,done:[]})}>Build my plan</Button>
        </div>
      </section>
      {showResults && <section className="border rounded-2xl bg-card p-5 space-y-3">
        <h2 className="font-semibold">Compare role templates</h2>
        <p className="text-xs text-muted-foreground">Each row uses Devly’s sample requirements. Select a role to prepare for that interview.</p>
        {rank(skills).map(r => <button key={r.role} aria-pressed={r.role===role} onClick={() => choose(r.role)}
          className="w-full text-left block py-1 text-sm aria-pressed:font-bold">
          <span className="flex justify-between mb-1.5"><span>{roleName(r.role)}</span><span>{r.percent}%</span></span>
          <span className="block rounded-full bg-muted h-1.5 overflow-hidden"><span className="block h-full bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950" style={{width:r.percent+'%'}}/></span>
        </button>)}
      </section>}
    </div>
  </div>;
}

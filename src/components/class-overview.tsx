'use client';

import { useState } from 'react';
import { Download, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { needsReview, reportCsv, subjects, type Dashboard } from '@/lib/classroom';
import { SUBJECT_LABEL } from '@/lib/hard-questions';
import { lessons } from '@/lib/mentor';
import { topics } from '@/lib/learning';

const pct = (hits: number, n: number) => n ? Math.round(100 * hits / n) + '%' : '—';
export function Summary({ state }: { state: Dashboard }) {
  const students = state.students;
  const correct = students.reduce((n,s) => n + s.correct, 0);
  const practice = students.reduce((n,s) => n + s.practice, 0);
  const stats = [
    ['Enrolled', students.length, students.filter(s => s.last).length + ' with answers this run'],
    ['Practice accuracy', pct(correct,practice), practice + ' answers'],
    ['Final completed', students.filter(s => s.final !== null).length, 'Out of ' + students.length + ' learners'],
    ['Review suggested', students.filter(needsReview).length, 'Based on observed answers'],
  ];
  return <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    {stats.map(([title,value,detail]) => <div key={title} className="glass-panel rounded-2xl p-4">
      <p className="text-sm font-medium">{title}</p>
      <p className="text-3xl font-bold tracking-tight mt-2 tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground mt-1">{detail}</p>
    </div>)}
  </div>;
}

function download(state: Dashboard) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([reportCsv(state.students,state.assignments)], { type: 'text/csv;charset=utf-8' }));
  link.download = 'devly-class-report.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
}

export function Overview({ state }: { state: Dashboard }) {
  const [query,setQuery] = useState('');
  const [review,setReview] = useState(false);
  const [sortBy,setSortBy] = useState<'name' | 'diagnostic' | 'practice' | 'final' | 'review'>('name');
  const visible = state.students
    .filter(s => s.alias.toLowerCase().includes(query.toLowerCase().trim()) && (!review || needsReview(s)))
    .sort((a, b) => {
      if (sortBy === 'review') return Number(needsReview(b)) - Number(needsReview(a)) || a.alias.localeCompare(b.alias);
      if (sortBy === 'diagnostic') return (b.diagnostic ?? -1) - (a.diagnostic ?? -1);
      if (sortBy === 'final') return (b.final ?? -1) - (a.final ?? -1);
      if (sortBy === 'practice') return b.correct - a.correct;
      return a.alias.localeCompare(b.alias);
    });
  const reports = state.mistakes.reduce((n,m) => n + m.count, 0);
  const diffCounts = {
    standard: state.assignments.filter(a => (a.difficulty ?? 'standard') === 'standard').length,
    intermediate: state.assignments.filter(a => a.difficulty === 'intermediate').length,
    hard: state.assignments.filter(a => a.difficulty === 'hard').length,
  };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="font-semibold text-muted-foreground uppercase tracking-wider mr-1">Assignments by difficulty:</span>
      <span className="px-2.5 py-1 rounded-full border bg-muted">Standard: <strong>{diffCounts.standard}</strong></span>
      <span className="px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">Intermediate: <strong>{diffCounts.intermediate}</strong></span>
      <span className="px-2.5 py-1 rounded-full border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300">Hard: <strong>{diffCounts.hard}</strong></span>
      <span className="hidden sm:inline text-muted-foreground mx-1">|</span>
      {subjects.map(s => {
        const cnt = state.assignments.filter(a => (a.subject ?? 'python') === s).length;
        return cnt > 0 ? (
          <span key={s} className="px-2.5 py-1 rounded-full border bg-card">
            {SUBJECT_LABEL[s]}: <strong>{cnt}</strong>
          </span>
        ) : null;
      })}
    </div>
    <div className="grid md:grid-cols-2 gap-5">
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div><h2 className="font-semibold">Practice by skill</h2><p className="text-xs text-muted-foreground">Correct answers across current runs</p></div>
        {topics.map((topic,i) => {
          const row = state.topics.find(t => t.topic === i);
          const width = row ? pct(row.hits,row.attempts) : '0%';
          return <div key={topic.name}>
            <div className="flex items-baseline justify-between gap-2 text-sm mb-1.5">
              <span>{topic.name}</span>
              <span className="text-xs tabular-nums">{row ? row.hits + '/' + row.attempts + ' · ' + width : 'No answers'}</span>
            </div>
            <div className="rounded-full h-2 bg-muted overflow-hidden"><div className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950" style={{width}}/></div>
          </div>;
        })}
      </section>
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div><h2 className="font-semibold">Common coding errors</h2><p className="text-xs text-muted-foreground">{reports} mentor reports · Past 30 days, after enrollment</p></div>
        {!reports && <p className="text-sm text-muted-foreground">No mentor reports yet.</p>}
        {state.mistakes.map(m => <div key={m.kind} className="text-sm">
          <div className="flex justify-between gap-3 mb-1.5"><span>{lessons[m.kind].title}</span><span>{m.count}</span></div>
          <div className="rounded-full h-2 bg-muted overflow-hidden"><div className="h-full rounded-full bg-zinc-700 dark:bg-zinc-300" style={{width:pct(m.count,reports)}}/></div>
        </div>)}
      </section>
    </div>
    <section className="glass-panel rounded-2xl overflow-hidden">
      <div className="p-5 flex flex-wrap gap-3 items-center justify-between">
        <h2 className="font-semibold text-lg">Students</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="border rounded-lg flex items-center gap-2 px-3 py-2">
            <Search className="w-4 h-4 text-muted-foreground"/><input className="w-32 bg-transparent text-sm outline-none" placeholder="Find a student" aria-label="Find a student" value={query} onChange={e => setQuery(e.target.value)}/>
          </label>
          <select
            aria-label="Sort students"
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="rounded-lg border bg-background px-2.5 py-2 text-xs font-medium"
          >
            <option value="name">Sort: Name</option>
            <option value="review">Sort: Review first</option>
            <option value="diagnostic">Sort: Diagnostic</option>
            <option value="practice">Sort: Practice</option>
            <option value="final">Sort: Final</option>
          </select>
          <Button size="sm" variant={review ? 'default' : 'outline'} aria-pressed={review} onClick={() => setReview(!review)}>Review only</Button>
          <Button size="sm" variant="outline" onClick={() => download(state)} disabled={!state.students.length}><Download className="w-4 mr-2"/>Export class CSV</Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left whitespace-nowrap tabular-nums">
          <thead className="bg-muted"><tr>{['Name','Diagnostic','Practice','Final','Last answer','Progress'].map(label => <th key={label} className="px-5 py-3 font-medium">{label}</th>)}</tr></thead>
          <tbody>{visible.map((s,i) => <tr key={i} className="border-t">
            <th className="px-5 py-3 font-medium">{s.alias}</th>
            <td className="px-5">{s.diagnostic === null ? '—' : s.diagnostic + '/8'}</td>
            <td className="px-5">{s.practice ? s.correct + '/' + s.practice : '—'}</td>
            <td className="px-5">{s.final === null ? '—' : s.final + '/8'}</td>
            <td className="px-5">{s.last ? new Date(s.last).toLocaleDateString() : '—'}</td>
            <td className="px-5"><span className={needsReview(s) ? 'text-amber-700 dark:text-amber-400 font-medium' : 'text-muted-foreground'}>
              {needsReview(s) ? 'Review suggested' : s.final !== null ? 'Completed' : s.last ? 'In progress' : 'Not started'}
            </span></td>
          </tr>)}</tbody>
        </table>
      </div>
      {!visible.length && <p className="p-5 text-sm">{state.students.length ? 'No matching students.' : 'Share your class code to enrol students.'}</p>}
      <p className="text-xs text-muted-foreground p-5 border-t">Current runs only. Review is suggested below 60% on at least three practice answers or below 5/8 on a completed final. These are prompts for a conversation.</p>
    </section>
  </div>;
}

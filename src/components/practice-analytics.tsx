'use client';

import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, FlaskConical } from 'lucide-react';
import { exampleHistory, forecast, metrics, practiceMode } from '@/lib/forecast';
import { topics } from '@/lib/learning';
import { Button } from '@/components/ui/button';

const percent = (value: number) => Math.round(100 * value) + '%';
type Report = ReturnType<typeof forecast>;

export function PracticeAnalytics({ report }: { report: Report }) {
  const [example, setExample] = useState(false);
  const sample = useMemo(() => forecast(exampleHistory()), []);
  const { rows, upcoming, bySkill, model } = example ? sample : report;
  const predicted = metrics(rows, 'probability');
  const baseline = metrics(rows, 'baseline');
  const trend = rows.slice(-30).map(row => ({
    attempt: row.index, forecast: Math.round(row.probability * 100),
    observed: Math.round(row.rolling * 100),
  }));
  const review = bySkill.filter(s => s.misses > 0).sort((a,b) => b.misses - a.misses)[0];
  const hint = review && [
    'Write the result of each operator in order before combining them.',
    'Check the boundary case and evaluate each comparison separately.',
    'List the values produced by range before updating the total.',
    'Label each index and cross out the stop position of a slice.',
  ][topics.findIndex(t => t.name === review.name)];

  return <section className="rounded-2xl border bg-card overflow-hidden" aria-label="Practice analytics">
    <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-7 border-b">
      <div className="flex items-center gap-3">
        <Activity className="text-zinc-800" aria-hidden/>
        <h2 className="text-xl font-bold">Practice analytics</h2>
      </div>
      <Button variant="outline" size="sm" aria-pressed={example} onClick={() => setExample(!example)}>
        <FlaskConical className="w-4 mr-2"/>{example ? 'Back to my results' : 'Preview sample data'}
      </Button>
    </div>
    {example && <p role="status" className="bg-amber-500/10 px-7 py-3 text-sm font-medium">
      Simulated example · These answers are separate from your account and scores.
    </p>}
    <div className="p-5 sm:p-7 space-y-6">
      {!upcoming && !rows.length ? <div className="space-y-2">
        <h3 className="font-semibold">Your first forecast follows the diagnostic</h3>
        <p className="text-sm text-muted-foreground">Finish all eight questions to see a suggested difficulty. Practice answers will update the chart and show which topics need review.</p>
      </div> : <>
        <div className="grid sm:grid-cols-3 gap-5">
          <div>
            <p className="text-xs text-muted-foreground">Next practice · estimated chance of success</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{upcoming ? percent(upcoming.probability) : 'Complete'}</p>
            {upcoming && <p className="text-sm mt-1">{topics[upcoming.topic].name} · {practiceMode(upcoming.probability)}</p>}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Practice accuracy this run</p>
            <p className="mt-1 text-3xl font-bold tracking-tight">{rows.length ? percent(rows.reduce((n,r) => n+r.actual, 0)/rows.length) : '—'}</p>
            <p className="text-sm mt-1">{rows.length} {rows.length === 1 ? 'attempt' : 'attempts'} this run · {model.seen - rows.length} earlier</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Most missed this run</p>
            <p className="mt-1 text-2xl font-bold">{review?.name ?? 'No misses yet'}</p>
            {review && <p className="text-sm mt-1">{review.misses} missed in {review.n} {review.n === 1 ? 'attempt' : 'attempts'}. {hint}</p>}
          </div>
        </div>
        {model.seen < 10 && <p className="text-sm rounded-lg p-3 bg-muted">Early estimate · Fewer than ten practice answers are available. The initial estimate uses diagnostic accuracy.</p>}
        {!!rows.length && <div className="grid gap-7 lg:grid-cols-[1.7fr_1fr] border-t pt-5">
          <div className="min-w-0">
            <h3 className="font-semibold">Forecast and recent accuracy</h3>
            <div className="flex flex-wrap gap-4 text-xs my-3 text-muted-foreground">
              <span><span className="text-zinc-800">●</span> Before each answer</span>
              <span><span className="text-violet-500">●</span> Up to five recent answers</span>
            </div>
            <div className="h-48" role="img" aria-label="Forecast and rolling practice accuracy for the last 30 attempts">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ left: 0, right: 12, top: 6 }}>
                  <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12}/>
                  <XAxis dataKey="attempt" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false}/>
                  <YAxis width={40} domain={[0,100]} ticks={[0,25,50,75,100]} unit="%" fontSize={11} tickLine={false} axisLine={false}/>
                  <Tooltip labelFormatter={n => 'Practice ' + n} contentStyle={{ background: 'var(--card)', borderRadius: 10 }}/>
                  <Line dataKey="forecast" name="Forecast" unit="%" stroke="#52525b" strokeWidth={2.5} dot={{r: 2}} isAnimationActive={false}/>
                  <Line dataKey="observed" name="Recent accuracy" unit="%" stroke="#e4e4e7" strokeWidth={2} dot={{r: 2}} isAnimationActive={false}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="space-y-4">
            <h3 className="font-semibold">Correct by skill</h3>
            {bySkill.map(s => <div key={s.name}>
              <div className="text-sm flex justify-between mb-1"><span>{s.name}</span>
                <span>{s.n ? s.hits + '/' + s.n : 'No practice'}</span></div>
              <div className="h-2 rounded-full bg-muted overflow-hidden"><div className="bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 h-full" style={{width: s.n ? percent(s.hits/s.n) : 0}}/></div>
            </div>)}
          </div>
        </div>}
        <details className="border-t pt-4 text-sm space-y-3">
          <summary className="cursor-pointer font-medium">How accurate are the forecasts?</summary>
          <p>Online logistic regression learns after each practice answer. The baseline uses the fraction correct so far this run, with one extra success and one extra miss to soften small samples. Both use earlier answers only.</p>
          {predicted && baseline && <>
            <table className="w-full text-left text-sm">
              <thead><tr><th>Method</th><th>Accuracy</th><th>F1</th><th>Brier</th></tr></thead>
              <tbody>{[predicted,baseline].map((m,i) => <tr key={i} className="border-t">
                <td className="py-2">{i ? 'Baseline' : 'Model'}</td><td>{percent(m.accuracy)}</td>
                <td>{m.f1?.toFixed(2) ?? '—'}</td><td>{m.brier.toFixed(3)}</td>
              </tr>)}</tbody>
            </table>
            <p>Based on {rows.length} practice {rows.length === 1 ? 'prediction' : 'predictions'} in this run. Accuracy and F1 use a 50% cutoff. Lower Brier scores mean smaller probability errors.</p>
          </>}
          <p className="text-muted-foreground">Repeated questions and small samples limit these estimates. Forecasts only suggest practice support. They have no effect on grades or topic unlocks.</p>
        </details>
      </>}
    </div>
  </section>;
}

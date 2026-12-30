'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/auth-context';
import { checkAnswer, prompts, feedbackSchema, type InterviewFeedback } from '@/lib/interview';
import { match, type Plan } from '@/lib/placement';

export function MockInterview({plan}: {plan: Plan}) {
  const { user } = useAuth();
  const focus = match(plan.skills,plan.requirements).gaps[0] ?? plan.requirements[0];
  const questions = prompts(plan.role,focus);
  const [answers,setAnswers] = useState(['','','']);
  const [index,setIndex] = useState(0);
  const [feedback,setFeedback] = useState<InterviewFeedback>();
  const [mode,setMode]=useState('local');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const results = questions.map((q,i) => checkAnswer(q,answers[i]));
  const total = results.flat().filter(x => x.hit).length;
  async function ask() {
    if (!user || busy) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch('/api/placement',{
        method:'POST',headers: {'x-devly-mode':mode,'Content-Type':'application/json',Authorization:'Bearer ' + await user.getIdToken()},
        body:JSON.stringify({role:plan.role,focus,answers}),signal:AbortSignal.timeout(220000),
      });
      if (!response.ok) throw new Error();
      setFeedback(feedbackSchema.parse(await response.json()));
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  const complete = index === questions.length;
  return <section className="p-5 sm:p-7 rounded-2xl border bg-card space-y-5">
    {!complete ? <>
      <p className="text-xs font-semibold tracking-wider uppercase text-zinc-900 dark:text-zinc-300">
        Question {index+1} of 3 · {['Technical','Project','Teamwork'][index]}
      </p>
      <h2 className="text-xl font-semibold">{questions[index].text}</h2>
      <label className="block text-sm font-medium">Your answer
        <textarea value={answers[index]} rows={6} maxLength={1800} placeholder="Explain your reasoning and give a concrete example."
          onChange={e => setAnswers(answers.map((a,i) => i===index ? e.target.value : a))}
          className="w-full mt-2 block border rounded-xl bg-background p-4 font-normal"/>
      </label>
      <div className="flex gap-3 items-center justify-between">
        <Button variant="outline" disabled={!index} onClick={() => setIndex(index-1)}>Back</Button>
        <Button disabled={!answers[index].trim()} onClick={() => setIndex(index+1)}>{index===2 ? 'Review answers' : 'Next question'}</Button>
      </div>
      <p className="text-xs text-muted-foreground">Answers stay in this tab unless you request AI feedback. Saving the plan excludes them.</p>
    </> : <>
      <h2 className="font-semibold text-xl">Interview review</h2>
      <p className="text-sm">{total} of 9 answer cues detected. These keyword checks can miss good explanations and cannot verify technical correctness.</p>
      {questions.map((q,i) => <div key={q.text} className="border-t pt-4 space-y-3">
        <h3 className="font-medium">{i+1}. {q.text}</h3>
        <details className="text-sm"><summary className="cursor-pointer">Your answer</summary><p className="mt-2 whitespace-pre-wrap break-words">{answers[i]}</p></details>
        <ul className="text-sm space-y-1">{results[i].map(c => <li key={c.label} className={c.hit ? 'text-zinc-900 dark:text-zinc-300' : ''}>
          {c.hit ? '✓ Detected · ' : 'Review · '}{c.label}</li>)}</ul>
        {feedback && <p className="text-sm bg-muted rounded-xl p-3">{feedback.improvements[i]}</p>}
        <Button variant="outline" size="sm" disabled={busy} onClick={() => {setFeedback(undefined); setError(false); setIndex(i);}}>Revise answer {i+1}</Button>
      </div>)}
      {feedback ? <div className="p-4 bg-muted rounded-xl space-y-2"><h3 className="font-semibold">Interview feedback</h3>
        <p>{feedback.strengths}</p><p><strong>Follow-up</strong> · {feedback.followUp}</p></div>
        : user && process.env.NEXT_PUBLIC_LEARNING_DEMO !== '1' && <>
          <p className="text-sm">Your three answers, questions and role go to the Devly server. Automatic and Gemini modes allow cloud processing. Remove private data.</p>
          <select aria-label="Interview AI provider" className="rounded-lg border bg-background p-2" disabled={busy} value={mode} onChange={e=>setMode(e.target.value)}>
            <option value="local">Ollama only</option><option value="auto">Automatic</option><option value="cloud">Gemini only</option>
          </select><p>Choose a model before requesting feedback.</p>
          <Button disabled={busy} onClick={ask}>{busy ? 'Reviewing…' : 'Ask for feedback'}</Button>
          {error && <p role="alert">AI feedback is unavailable. You can still revise your answers here.</p>}
        </>}
    </>}
  </section>;
}

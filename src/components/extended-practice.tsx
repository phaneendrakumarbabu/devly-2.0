'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { extendedTopics, extendedItemCount } from '@/lib/extended-bank';

type ExtAttempt = { topicId: string; index: number; correct: boolean; at: number };

const MASTERY_WINDOW = 3;
const MASTERY_RATE = 0.8;

function readExtHistory(key: string): ExtAttempt[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ExtendedPractice({ storageKey }: { storageKey: string }) {
  const [history, setHistory] = useState<ExtAttempt[]>([]);
  const [ready, setReady] = useState(false);
  const [activeTopicId, setActiveTopicId] = useState<string>(extendedTopics[0].id);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [choice, setChoice] = useState<number | undefined>();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setHistory(readExtHistory(storageKey));
    setReady(true);
  }, [storageKey]);

  const save = (next: ExtAttempt[]) => {
    setHistory(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  };

  const stats = useMemo(() => {
    return extendedTopics.map((topic) => {
      const attempts = history.filter((a) => a.topicId === topic.id);
      const uniqueAnswered = new Set(attempts.map((a) => a.index));
      const correctCount = attempts.filter((a) => a.correct).length;
      const recent = attempts.slice(-MASTERY_WINDOW);
      const recentRate = recent.length ? recent.filter((a) => a.correct).length / recent.length : 0;
      const mastered = recent.length === MASTERY_WINDOW && recentRate >= MASTERY_RATE;
      const score = attempts.length ? Math.round((correctCount / attempts.length) * 100) : 0;
      return { topic, attempts, seen: uniqueAnswered.size, correctCount, score, mastered };
    });
  }, [history]);

  const masteredCount = stats.filter((s) => s.mastered).length;
  const activeStat = stats.find((s) => s.topic.id === activeTopicId) ?? stats[0];
  const activeTopic = activeStat.topic;
  const currentItem = activeTopic.items[questionIdx % activeTopic.items.length];

  const selectTopic = (topicId: string) => {
    const topicAttempts = history.filter((a) => a.topicId === topicId);
    const topic = extendedTopics.find((t) => t.id === topicId)!;
    setActiveTopicId(topicId);
    setQuestionIdx(topicAttempts.length % topic.items.length);
    setChoice(undefined);
    setRevealed(false);
  };

  const submit = () => {
    if (choice === undefined || revealed) return;
    const correct = choice === currentItem.answer;
    setRevealed(true);
    save([...history, { topicId: activeTopic.id, index: questionIdx, correct, at: Date.now() }]);
  };

  const nextQuestion = () => {
    setQuestionIdx((prev) => (prev + 1) % activeTopic.items.length);
    setChoice(undefined);
    setRevealed(false);
  };

  const resetAll = () => {
    if (!confirm('Clear progress for the Extended Python track?')) return;
    save([]);
    setQuestionIdx(0);
    setChoice(undefined);
    setRevealed(false);
  };

  if (!ready) return <div className="h-64 rounded-2xl border bg-card animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-500/20 bg-zinc-400 dark:bg-zinc-300/5 px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-blue-800 dark:text-zinc-200">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            <strong>Extended Track:</strong> 4 extra topics ({extendedItemCount} curated items) saved locally in this browser, keeping your PostgreSQL core track intact.
          </span>
        </div>
        <Button variant="ghost" size="sm" disabled={!history.length} onClick={resetAll}>
          <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset extended
        </Button>
      </div>

      <div className="grid lg:grid-cols-[1.65fr_1fr] gap-6 items-start">
        <article className="rounded-2xl border bg-card shadow-sm p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>{activeTopic.name} · Item {(questionIdx % activeTopic.items.length) + 1} of {activeTopic.items.length}</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-muted">
              Prereq: {activeTopic.requires.join(', ')}
            </span>
          </div>

          <p className="text-sm rounded-xl bg-zinc-400 dark:bg-zinc-300/10 p-3.5 text-foreground/90">
            {activeTopic.lesson}
          </p>

          <h2 className="text-2xl font-semibold">{currentItem.prompt}</h2>
          <pre className="bg-zinc-950 text-zinc-200 p-5 rounded-xl overflow-auto text-base font-mono">
            {currentItem.code}
          </pre>

          <div role="group" aria-label="Choose one answer" className="grid gap-2">
            {currentItem.options.map((opt, i) => {
              const isSelected = choice === i;
              const isCorrect = revealed && i === currentItem.answer;
              const isWrong = revealed && isSelected && i !== currentItem.answer;
              return (
                <button
                  key={i}
                  disabled={revealed}
                  aria-pressed={isSelected}
                  onClick={() => setChoice(i)}
                  className={
                    'rounded-xl border p-3 text-left font-mono transition-colors ' +
                    (isCorrect
                      ? 'border-zinc-400 bg-zinc-400/10'
                      : isWrong
                        ? 'border-red-500 bg-red-500/10'
                        : isSelected
                          ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-400 dark:bg-zinc-300/10'
                          : 'hover:bg-muted')
                  }
                >
                  <span className="text-muted-foreground mr-5">{'ABC'[i]}</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {revealed ? (
            <div className="space-y-4">
              <p role="status" className="rounded-xl bg-muted p-4 text-sm">
                <strong>{choice === currentItem.answer ? 'Correct. ' : 'Incorrect. '}</strong>
                {currentItem.explanation}
              </p>
              <Button onClick={nextQuestion}>
                Next item <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </div>
          ) : (
            <Button disabled={choice === undefined} onClick={submit}>
              Check answer
            </Button>
          )}
        </article>

        <aside className="rounded-2xl border bg-card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg">Extended topics</h2>
            <span className="text-sm text-muted-foreground">{masteredCount}/{extendedTopics.length} mastered</span>
          </div>

          <div className="space-y-3">
            {stats.map(({ topic, attempts, seen, score, mastered }) => {
              const selected = topic.id === activeTopic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => selectTopic(topic.id)}
                  className={
                    'w-full text-left rounded-xl border p-3.5 space-y-2 transition-colors ' +
                    (selected
                      ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-400 dark:bg-zinc-300/5'
                      : 'hover:bg-muted/60')
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm flex items-center gap-1.5">
                      {mastered && <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />}
                      {topic.name}
                    </span>
                    <span className="text-xs text-muted-foreground">{attempts.length ? `${score}%` : 'New'}</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 transition-all"
                      style={{ width: `${Math.min(100, Math.round((seen / topic.items.length) * 100))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {seen}/{topic.items.length} seen · {attempts.length} attempts
                  </p>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}

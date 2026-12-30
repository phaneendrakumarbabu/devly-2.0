'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, Edit3, Flame, Maximize2,
  RefreshCw, ShieldAlert, ShieldCheck, Trash2, UserMinus, X, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  assignmentStatus,
  difficultyLevels,
  subjects,
  topicFocusOptions,
  type Action,
  type Assignment,
  type Dashboard,
  type DifficultyLevel,
  type ProctorEventType,
  type Room,
  type Subject,
  type TopicFocus,
} from '@/lib/classroom';
import { getChallengeSet, SUBJECT_LABEL, type ChallengeQuestion } from '@/lib/hard-questions';

export const field = 'mt-1 block w-full rounded-lg glass-input px-3 py-2 text-sm font-normal';
export type ProctorLogPayload = {
  assignment?: string;
  eventType: ProctorEventType;
  detail?: string;
  score?: number;
  total?: number;
  violations?: number;
};
type Props = {
  room: Room;
  state: Dashboard;
  busy: boolean;
  submit: (action: Action) => Promise<boolean>;
  onLogProctor?: (event: ProctorLogPayload) => void;
  onRefresh?: () => void;
};

const DIFF_LABEL: Record<DifficultyLevel, string> = {
  standard: 'Standard',
  intermediate: 'Intermediate',
  hard: 'Hard',
};

const DIFF_STYLE: Record<DifficultyLevel, string> = {
  standard: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  intermediate: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  hard: 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300',
};

const FOCUS_LABEL: Record<TopicFocus, string> = {
  all: 'All topics',
  expressions: 'Expressions',
  decisions: 'Decisions',
  loops: 'Loops',
  lists: 'Lists',
  strings: 'Strings',
  functions: 'Functions',
  dictionaries: 'Dictionaries',
  'error-handling': 'Error Handling',
};

const PRESETS: { label: string; title: string; subject: Subject; difficulty: DifficultyLevel; topicFocus: TopicFocus; target: number; minPassRate: number; instructions: string }[] = [
  {
    label: 'Python Hard',
    title: 'Python Edge-Case Gauntlet',
    subject: 'python',
    difficulty: 'hard',
    topicFocus: 'all',
    target: 8,
    minPassRate: 80,
    instructions: 'Trace closures, aliasing, mutation in loops, UnboundLocalError, and try/finally overrides.',
  },
  {
    label: 'JS Async & Closures',
    title: 'JavaScript Event Loop & TDZ',
    subject: 'javascript',
    difficulty: 'hard',
    topicFocus: 'functions',
    target: 4,
    minPassRate: 75,
    instructions: 'Predict microtask vs macrotask order, Temporal Dead Zone errors, and Promise.all behavior.',
  },
  {
    label: 'Java Memory & OOP',
    title: 'Java Autoboxing, Strings & Static',
    subject: 'java',
    difficulty: 'intermediate',
    topicFocus: 'all',
    target: 4,
    minPassRate: 75,
    instructions: 'Trace Integer cache bounds, String pool equality, pass-by-value refs, and finally overrides.',
  },
  {
    label: 'C/C++ Pointers & UB',
    title: 'C/C++ Pointer & Precedence Drill',
    subject: 'cpp',
    difficulty: 'hard',
    topicFocus: 'all',
    target: 4,
    minPassRate: 75,
    instructions: 'Watch for signed/unsigned promotion, virtual destructors, dangling references, and unsigned loops.',
  },
  {
    label: 'SQL Joins & NULLs',
    title: 'SQL Three-Valued Logic & Joins',
    subject: 'sql',
    difficulty: 'hard',
    topicFocus: 'all',
    target: 4,
    minPassRate: 75,
    instructions: 'Carefully evaluate NULL comparisons, LEFT JOIN WHERE filters, NOT IN traps, and window ranks.',
  },
  {
    label: 'DSA Complexity',
    title: 'DSA Big-O & Graph Gauntlet',
    subject: 'dsa',
    difficulty: 'hard',
    topicFocus: 'all',
    target: 4,
    minPassRate: 75,
    instructions: 'Analyze bottom-up heapify, Master Theorem, Dijkstra negative edges, and QuickSort worst cases.',
  },
];

const MAX_STRIKES = 3;
const SECONDS_PER_QUESTION = 45;
const STRIKE_COOLDOWN_MS = 1500;

function formatClock(sec: number) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function exitFullscreenSafe() {
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    void document.exitFullscreen().catch(() => {});
  }
}

function ProctoredChallengeModal({
  assignment,
  questions,
  isPreview,
  onLog,
  onClose,
}: {
  assignment: Assignment;
  questions: ChallengeQuestion[];
  isPreview: boolean;
  onLog: (event: ProctorLogPayload) => void;
  onClose: () => void;
}) {
  const totalSeconds = Math.max(60, questions.length * SECONDS_PER_QUESTION);
  const [phase, setPhase] = useState<'rules' | 'active' | 'disqualified' | 'results'>('rules');
  const [idx, setIdx] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [warning, setWarning] = useState('');
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);
  const lastStrikeAtRef = useRef(0);
  const strikesRef = useRef(0);
  const scoreRef = useRef(0);
  const phaseRef = useRef(phase);
  const suppressExitRef = useRef(false);
  const onLogRef = useRef(onLog);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { onLogRef.current = onLog; }, [onLog]);

  const q = questions[idx];
  const passNeeded = Math.ceil((questions.length * assignment.minPassRate) / 100);

  const recordViolation = useCallback(
    (eventType: ProctorEventType, detail: string, countsAsStrike: boolean) => {
      if (phaseRef.current !== 'active') return;
      const now = Date.now();
      let nextStrikes = strikesRef.current;

      if (countsAsStrike && now - lastStrikeAtRef.current >= STRIKE_COOLDOWN_MS) {
        lastStrikeAtRef.current = now;
        nextStrikes = Math.min(MAX_STRIKES, strikesRef.current + 1);
        strikesRef.current = nextStrikes;
        setStrikes(nextStrikes);
      } else if (countsAsStrike) {
        // Cooldown active: still log raw event without double-striking one alt-tab.
        onLogRef.current({ assignment: assignment.id, eventType, detail, violations: nextStrikes });
        setWarning(`${detail} (logged)`);
        return;
      }

      if (nextStrikes >= MAX_STRIKES && countsAsStrike) {
        onLogRef.current({ assignment: assignment.id, eventType, detail, violations: nextStrikes });
        onLogRef.current({
          assignment: assignment.id,
          eventType: 'disqualified',
          detail: `Reached ${MAX_STRIKES}/${MAX_STRIKES} proctoring strikes (${detail})`,
          score: scoreRef.current,
          total: questions.length,
          violations: nextStrikes,
        });
        suppressExitRef.current = true;
        exitFullscreenSafe();
        setPhase('disqualified');
        return;
      }

      onLogRef.current({ assignment: assignment.id, eventType, detail, violations: nextStrikes });
      setWarning(
        countsAsStrike
          ? `${detail} — Strike ${nextStrikes}/${MAX_STRIKES} logged to instructor.`
          : `${detail} — Event logged to instructor.`
      );
    },
    [assignment.id, questions.length]
  );

  // Enter fullscreen & begin quiz
  const startQuiz = async () => {
    suppressExitRef.current = false;
    lastStrikeAtRef.current = 0;
    strikesRef.current = 0;
    scoreRef.current = 0;
    setIdx(0);
    setChoice(null);
    setScore(0);
    setStrikes(0);
    setSecondsLeft(totalSeconds);
    setWarning('');
    setAutoSubmitted(false);

    try {
      const target = modalRef.current ?? document.documentElement;
      if (target.requestFullscreen && !document.fullscreenElement) {
        await target.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      setIsFullscreen(false);
    }

    setPhase('active');
    onLog({
      assignment: assignment.id,
      eventType: 'start',
      detail: `Started ${SUBJECT_LABEL[assignment.subject ?? 'python']} ${DIFF_LABEL[assignment.difficulty]} proctored quiz (${questions.length} Qs, ${formatClock(totalSeconds)} limit)`,
      violations: 0,
    });
  };

  const reenterFullscreen = async () => {
    try {
      const target = modalRef.current ?? document.documentElement;
      if (target.requestFullscreen && !document.fullscreenElement) {
        await target.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      setWarning('Fullscreen permission denied by browser — stay on this tab.');
    }
  };

  // Countdown timer
  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          suppressExitRef.current = true;
          exitFullscreenSafe();
          setAutoSubmitted(true);
          setPhase('results');
          onLogRef.current({
            assignment: assignment.id,
            eventType: 'auto_submit',
            detail: 'Timer expired — automatically submitted',
            score: scoreRef.current,
            total: questions.length,
            violations: strikesRef.current,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, assignment.id, questions.length]);

  // Browser integrity restrictions during active phase
  useEffect(() => {
    if (phase !== 'active') return;

    const onVisibility = () => {
      if (document.hidden) {
        recordViolation('tab_switch', 'Switched browser tab or minimized window', true);
      }
    };
    const onBlur = () => {
      if (!document.hidden) {
        recordViolation('window_blur', 'Left quiz window (Alt+Tab / clicked outside)', true);
      }
    };
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && !suppressExitRef.current) {
        recordViolation('fullscreen_exit', 'Exited fullscreen mode', true);
      }
    };
    const onCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
      recordViolation('copy_attempt', e.type === 'cut' ? 'Cut attempt blocked' : 'Copy attempt blocked', true);
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      recordViolation('paste_attempt', 'Paste attempt blocked', true);
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      recordViolation('context_menu', 'Right-click menu blocked', false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const isDevTools =
        e.key === 'F12' ||
        (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'));
      const isBlockedMod =
        mod && (key === 'u' || key === 'c' || key === 'v' || key === 'x' || key === 'p' || key === 's' || key === 'a');

      if (isDevTools || isBlockedMod) {
        e.preventDefault();
        e.stopPropagation();
        const label =
          e.key === 'F12'
            ? 'F12'
            : `${e.metaKey ? 'Cmd' : 'Ctrl'}${e.shiftKey ? '+Shift' : ''}+${key.toUpperCase()}`;
        recordViolation('shortcut_blocked', `Blocked shortcut ${label}`, true);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopyOrCut);
    document.addEventListener('cut', onCopyOrCut);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopyOrCut);
      document.removeEventListener('cut', onCopyOrCut);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [phase, recordViolation]);

  // Safety cleanup on unmount
  useEffect(() => {
    return () => {
      suppressExitRef.current = true;
      exitFullscreenSafe();
    };
  }, []);

  const handleClose = () => {
    if (phase === 'active') {
      if (!confirm('Leave this active proctored quiz? All logged events remain visible to your instructor.')) {
        return;
      }
    }
    suppressExitRef.current = true;
    exitFullscreenSafe();
    onClose();
  };

  const select = (optIdx: number) => {
    if (choice !== null) return;
    setChoice(optIdx);
    if (optIdx === q.answer) {
      const next = score + 1;
      setScore(next);
      scoreRef.current = next;
    }
  };

  const next = () => {
    if (idx < questions.length - 1) {
      setIdx((i) => i + 1);
      setChoice(null);
    } else {
      suppressExitRef.current = true;
      exitFullscreenSafe();
      setPhase('results');
      onLog({
        assignment: assignment.id,
        eventType: 'completed',
        detail: strikesRef.current === 0 ? 'Completed cleanly with 0 strikes' : `Completed with ${strikesRef.current} strike(s)`,
        score: scoreRef.current,
        total: questions.length,
        violations: strikesRef.current,
      });
    }
  };

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
    >
      <div className="w-full max-w-2xl rounded-2xl glass-modal overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5 bg-muted/40">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                <ShieldCheck className="h-3 w-3" /> Proctored
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-muted text-foreground">
                {SUBJECT_LABEL[assignment.subject ?? 'python']}
              </span>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${DIFF_STYLE[assignment.difficulty]}`}>
                {DIFF_LABEL[assignment.difficulty]}
              </span>
            </div>
            <h3 className="font-bold text-base truncate mt-1">{assignment.title}</h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {phase === 'active' && (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-mono font-semibold tabular-nums ${
                    secondsLeft <= 30
                      ? 'border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400'
                      : 'border-zinc-500/30 bg-muted text-foreground'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" /> {formatClock(secondsLeft)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                    strikes > 0
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-zinc-500/30 bg-muted text-muted-foreground'
                  }`}
                >
                  Strikes {strikes}/{MAX_STRIKES}
                </span>
              </>
            )}
            <Button variant="ghost" size="icon" onClick={handleClose} aria-label="Close proctored quiz">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Live warning bar */}
        {phase === 'active' && (warning || !isFullscreen) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200">
            <span className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {warning || 'Fullscreen mode is recommended. Exiting fullscreen logs a strike.'}
            </span>
            {!isFullscreen && (
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={reenterFullscreen}>
                <Maximize2 className="h-3 w-3 mr-1" /> Re-enter fullscreen
              </Button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {phase === 'rules' && (
            <div className="space-y-4">
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <p className="font-semibold text-sm flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4" /> Proctoring rules &amp; browser restrictions
                </p>
                <p className="text-xs text-muted-foreground">
                  {isPreview
                    ? 'Instructor preview mode: every event you trigger will be logged as a preview entry under the Proctoring tab so you can test the monitoring pipeline.'
                    : 'All integrity events during this quiz are logged live to your instructor’s Proctoring dashboard.'}
                </p>
                <ul className="text-xs space-y-1.5 pt-2 text-muted-foreground list-disc pl-5">
                  <li><strong className="text-foreground">Fullscreen enforced:</strong> Exiting fullscreen triggers a violation strike.</li>
                  <li><strong className="text-foreground">Tab &amp; focus monitoring:</strong> Switching tabs, minimizing, or Alt+Tabbing is logged immediately.</li>
                  <li><strong className="text-foreground">Clipboard &amp; selection locked:</strong> Copy, cut, paste, right-click, and text selection are disabled.</li>
                  <li><strong className="text-foreground">Shortcuts blocked:</strong> <code className="font-mono">F12</code>, DevTools, <code className="font-mono">Ctrl+U/C/V/X/P/S/A</code> are blocked and logged.</li>
                  <li><strong className="text-foreground">Timed auto-submit:</strong> {formatClock(totalSeconds)} total for {questions.length} questions (pass target: {assignment.minPassRate}%).</li>
                  <li><strong className="text-foreground">3-strike limit:</strong> Reaching {MAX_STRIKES} strikes automatically disqualifies and closes the attempt.</li>
                </ul>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Privacy note: No webcam, audio, screen recording, or raw keystrokes are collected — only integrity event metadata and timestamps.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="outline" onClick={onClose}>Cancel</Button>
                <Button onClick={startQuiz}>
                  <Maximize2 className="h-4 w-4 mr-1.5" /> Enter fullscreen &amp; start quiz
                </Button>
              </div>
            </div>
          )}

          {phase === 'disqualified' && (
            <div className="text-center py-6 space-y-3">
              <div className="mx-auto w-12 h-12 rounded-full border border-red-500/40 bg-red-500/10 flex items-center justify-center text-red-600 dark:text-red-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h4 className="text-xl font-bold text-red-600 dark:text-red-400">Attempt disqualified</h4>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                This quiz ended automatically after reaching <strong>{MAX_STRIKES}/{MAX_STRIKES}</strong> proctoring violations.
                Score at termination: <strong>{score}/{questions.length}</strong>. All events have been logged for instructor review.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Button variant="outline" onClick={() => setPhase('rules')}>Review rules</Button>
                <Button onClick={handleClose}>Close</Button>
              </div>
            </div>
          )}

          {phase === 'results' && (
            <div className="text-center py-6 space-y-3">
              <p className="text-3xl font-bold tabular-nums">{score} / {questions.length}</p>
              <p className="text-sm font-medium">
                {autoSubmitted && 'Time expired — auto-submitted. '}
                {score >= passNeeded
                  ? `Passed (${Math.round((score / questions.length) * 100)}% ≥ ${assignment.minPassRate}% required)`
                  : `Below target (${Math.round((score / questions.length) * 100)}% < ${assignment.minPassRate}% required)`}
              </p>
              <p className="text-xs text-muted-foreground">
                Proctoring summary: {strikes === 0 ? 'Clean attempt (0 violations logged).' : `${strikes}/${MAX_STRIKES} violation strike(s) logged to instructor.`}
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Button variant="outline" onClick={() => setPhase('rules')}>Retry proctored quiz</Button>
                <Button onClick={handleClose}>Close</Button>
              </div>
            </div>
          )}

          {phase === 'active' && (
            <>
              <div className="flex items-center justify-between text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                <span>Question {idx + 1} of {questions.length} · {FOCUS_LABEL[q.topic as TopicFocus] ?? q.topic}</span>
                <span>Score: {score}</span>
              </div>
              <h4 className="text-base font-semibold">{q.prompt}</h4>
              <pre className="rounded-xl bg-zinc-950 text-zinc-100 p-4 text-sm font-mono overflow-x-auto border border-white/10">
                {q.code}
              </pre>
              <div className="grid gap-2">
                {q.options.map((opt, i) => {
                  const isSelected = choice === i;
                  const isCorrect = choice !== null && i === q.answer;
                  const isWrong = choice !== null && isSelected && i !== q.answer;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={choice !== null}
                      onClick={() => select(i)}
                      className={
                        'w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left font-mono text-sm transition-colors ' +
                        (isCorrect
                          ? 'border-zinc-200 bg-zinc-100 text-zinc-950 font-bold dark:border-zinc-200'
                          : isWrong
                            ? 'border-red-500/60 bg-red-500/10 text-red-600 dark:text-red-400'
                            : 'hover:bg-muted')
                      }
                    >
                      <span><span className="text-muted-foreground mr-4">{'ABCD'[i]}</span>{opt}</span>
                      {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                      {isWrong && <XCircle className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {choice !== null && (
                <div className="space-y-3 pt-1">
                  <p className="rounded-xl border bg-muted/50 p-3.5 text-sm leading-relaxed">
                    <strong>{choice === q.answer ? 'Correct. ' : 'Incorrect. '}</strong>
                    {q.explanation}
                  </p>
                  <Button onClick={next}>
                    {idx < questions.length - 1 ? 'Next question' : 'Finish & submit'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function Assignments({ room, state, busy, submit, onLogProctor, onRefresh }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  // Create form controlled state (supports 1-click multi-subject presets!)
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject>('python');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [topicFocus, setTopicFocus] = useState<TopicFocus>('all');
  const [target, setTarget] = useState(4);
  const [minPassRate, setMinPassRate] = useState(75);
  const [due, setDue] = useState(defaultDue);
  const [instructions, setInstructions] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string; target: number; due: string; subject: Subject;
    difficulty: DifficultyLevel; topicFocus: TopicFocus; minPassRate: number; instructions: string;
  } | null>(null);

  // Active challenge modal
  const [activeChallenge, setActiveChallenge] = useState<Assignment | null>(null);

  const applyPreset = (p: typeof PRESETS[number]) => {
    setTitle(p.title);
    setSubject(p.subject);
    setDifficulty(p.difficulty);
    setTopicFocus(p.topicFocus);
    setTarget(p.target);
    setMinPassRate(p.minPassRate);
    setInstructions(p.instructions);
  };

  const startEdit = (a: Assignment) => {
    setEditingId(a.id);
    setEditDraft({
      title: a.title,
      target: a.target,
      due: a.due,
      subject: a.subject ?? 'python',
      difficulty: a.difficulty ?? 'standard',
      topicFocus: a.topicFocus ?? 'all',
      minPassRate: a.minPassRate ?? 60,
      instructions: a.instructions ?? '',
    });
  };

  return (
    <div className="space-y-5">
      {room.manages && (
        <form
          className="rounded-2xl glass-panel p-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await submit({
              action: 'publish',
              classId: room.id,
              title: title.trim(),
              target,
              due,
              subject,
              difficulty,
              topicFocus,
              minPassRate,
              instructions: instructions.trim(),
            });
            if (ok) {
              setTitle('');
              setInstructions('');
            }
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">New practice assignment</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Choose a difficulty tier, topic focus, and minimum pass threshold. Higher tiers attach harder multi-step Python challenge questions.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1 rounded-full text-xs font-medium border hover:bg-muted transition-colors"
                >
                  + {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm font-medium">
            <label className="sm:col-span-2 lg:col-span-1">
              Title
              <input
                className={field}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={80}
                placeholder="e.g. Week 4 Hard Scope & Loops"
              />
            </label>
            <label>
              Subject
              <select
                className={field}
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject)}
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>{SUBJECT_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label>
              Difficulty level
              <select
                className={field}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              >
                <option value="standard">Standard (Core basics)</option>
                <option value="intermediate">Intermediate (harder tracing)</option>
                <option value="hard">Hard (tricky edge cases &amp; theory)</option>
              </select>
            </label>
            <label>
              Topic focus
              <select
                className={field}
                value={topicFocus}
                onChange={(e) => setTopicFocus(e.target.value as TopicFocus)}
              >
                {topicFocusOptions.map((opt) => (
                  <option key={opt} value={opt}>{FOCUS_LABEL[opt]}</option>
                ))}
              </select>
            </label>
            <label>
              Correct answers target
              <input
                className={field}
                type="number"
                required
                min={1}
                max={50}
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
              />
            </label>
            <label>
              Min pass threshold (%)
              <input
                className={field}
                type="number"
                required
                min={50}
                max={100}
                value={minPassRate}
                onChange={(e) => setMinPassRate(Number(e.target.value))}
              />
            </label>
            <label>
              Due date (UTC)
              <input
                className={field}
                type="date"
                required
                min={today}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>

          <label className="block text-sm font-medium">
            Instructions for students (optional)
            <input
              className={field}
              maxLength={240}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Trace every iteration by hand before choosing your answer."
            />
          </label>

          <div className="flex justify-end">
            <Button disabled={busy || !title.trim()}>Publish assignment</Button>
          </div>
        </form>
      )}

      {!state.assignments.length && (
        <p className="rounded-xl border p-5 text-sm text-muted-foreground">No active assignments yet.</p>
      )}

      {state.assignments.map((a) => {
        const subj = a.subject ?? 'python';
        const diff = a.difficulty ?? 'standard';
        const focus = a.topicFocus ?? 'all';
        const passRate = a.minPassRate ?? 60;
        const completed = state.students.filter((s) => (s.progress[a.id] ?? 0) >= a.target).length;
        const count = state.students[0]?.progress[a.id] ?? 0;
        const hasChallenge = diff === 'intermediate' || diff === 'hard';
        const isEditing = editingId === a.id && editDraft !== null;

        return (
          <article key={a.id} className="rounded-2xl glass-panel glass-panel-hover p-5 space-y-4">
            <div className="flex flex-wrap justify-between gap-3 items-start">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold break-words">{a.title}</h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                    {SUBJECT_LABEL[subj]}
                  </span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${DIFF_STYLE[diff]}`}>
                    {diff === 'hard' && <Flame className="inline h-3 w-3 mr-0.5 -mt-0.5" />}
                    {DIFF_LABEL[diff]}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border bg-muted text-muted-foreground">
                    {FOCUS_LABEL[focus]}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border text-muted-foreground">
                    Pass ≥ {passRate}%
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Due {a.due} UTC · {a.target} correct answers{a.closed ? ' · Archived' : ''}
                </p>
                {a.instructions && (
                  <p className="text-xs text-muted-foreground italic">“{a.instructions}”</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {hasChallenge && (
                  <Button variant="outline" size="sm" onClick={() => setActiveChallenge(a)}>
                    <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                    {room.manages ? 'Preview proctored' : 'Start proctored quiz'}
                  </Button>
                )}
                {room.manages ? (
                  <>
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => (isEditing ? setEditingId(null) : startEdit(a))}>
                      <Edit3 className="h-3.5 w-3.5 mr-1" /> {isEditing ? 'Cancel' : 'Edit'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => submit({ action: 'close', classId: room.id, assignment: a.id, closed: !a.closed })}
                    >
                      {a.closed ? 'Restore' : 'Archive'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      className="text-red-500 hover:text-red-400"
                      onClick={() => {
                        if (confirm(`Permanently delete assignment "${a.title}"?`)) {
                          void submit({ action: 'delete_assignment', classId: room.id, assignment: a.id });
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : (
                  <Button asChild size="sm"><Link href="/learn">Continue practice</Link></Button>
                )}
              </div>
            </div>

            {isEditing && editDraft && (
              <form
                className="rounded-xl border bg-muted/30 p-4 space-y-3 text-sm"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await submit({
                    action: 'update_assignment',
                    classId: room.id,
                    assignment: a.id,
                    ...editDraft,
                  });
                  if (ok) setEditingId(null);
                }}
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 font-medium">
                  <label className="lg:col-span-2">
                    Title
                    <input className={field} required maxLength={80} value={editDraft.title} onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })} />
                  </label>
                  <label>
                    Subject
                    <select className={field} value={editDraft.subject} onChange={(e) => setEditDraft({ ...editDraft, subject: e.target.value as Subject })}>
                      {subjects.map((s) => <option key={s} value={s}>{SUBJECT_LABEL[s]}</option>)}
                    </select>
                  </label>
                  <label>
                    Difficulty
                    <select className={field} value={editDraft.difficulty} onChange={(e) => setEditDraft({ ...editDraft, difficulty: e.target.value as DifficultyLevel })}>
                      {difficultyLevels.map((lvl) => <option key={lvl} value={lvl}>{DIFF_LABEL[lvl]}</option>)}
                    </select>
                  </label>
                  <label>
                    Topic focus
                    <select className={field} value={editDraft.topicFocus} onChange={(e) => setEditDraft({ ...editDraft, topicFocus: e.target.value as TopicFocus })}>
                      {topicFocusOptions.map((opt) => <option key={opt} value={opt}>{FOCUS_LABEL[opt]}</option>)}
                    </select>
                  </label>
                  <label>
                    Target answers
                    <input className={field} type="number" min={1} max={50} value={editDraft.target} onChange={(e) => setEditDraft({ ...editDraft, target: Number(e.target.value) })} />
                  </label>
                  <label>
                    Min pass %
                    <input className={field} type="number" min={50} max={100} value={editDraft.minPassRate} onChange={(e) => setEditDraft({ ...editDraft, minPassRate: Number(e.target.value) })} />
                  </label>
                  <label className="lg:col-span-2">
                    Due date (UTC)
                    <input className={field} type="date" value={editDraft.due} onChange={(e) => setEditDraft({ ...editDraft, due: e.target.value })} />
                  </label>
                </div>
                <label className="block font-medium">
                  Instructions
                  <input className={field} maxLength={240} value={editDraft.instructions} onChange={(e) => setEditDraft({ ...editDraft, instructions: e.target.value })} />
                </label>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                  <Button size="sm" disabled={busy}>Save changes</Button>
                </div>
              </form>
            )}

            {room.manages ? (
              <details>
                <summary className="cursor-pointer text-sm">{completed} of {state.students.length} completed · Student progress</summary>
                {state.students.map((s, i) => (
                  <div className="flex flex-wrap justify-between gap-2 text-sm border-t py-2 mt-2" key={i}>
                    <span>{s.alias}</span>
                    <span>{s.progress[a.id] ?? 0}/{a.target} · {assignmentStatus(a, s.progress[a.id] ?? 0, today)}</span>
                  </div>
                ))}
              </details>
            ) : (
              <p className="text-sm">{count}/{a.target} correct · {assignmentStatus(a, count, today)}</p>
            )}

            <div className="bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-zinc-900 dark:bg-zinc-100 rounded-full transition-all"
                style={{ width: Math.min(100, room.manages ? (100 * completed) / (state.students.length || 1) : (100 * count) / a.target) + '%' }}
              />
            </div>
          </article>
        );
      })}

      {activeChallenge && (
        <ProctoredChallengeModal
          assignment={activeChallenge}
          questions={getChallengeSet(activeChallenge.difficulty, activeChallenge.topicFocus, activeChallenge.subject ?? 'python')}
          isPreview={room.manages}
          onLog={(event) => onLogProctor?.(event)}
          onClose={() => {
            setActiveChallenge(null);
            if (room.manages) onRefresh?.();
          }}
        />
      )}
    </div>
  );
}

export function Manage({ room, state, busy, submit }: Props) {
  const [copied, setCopied] = useState(false);
  const [className, setClassName] = useState(room.title);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 items-start">
        <div className="p-5 rounded-2xl glass-panel space-y-4">
          <div>
            <h2 className="font-semibold">Invite students</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Share this code privately. Rotate it anytime if leaked — existing students stay enrolled.
            </p>
          </div>
          <code className="block bg-muted rounded-lg p-3 break-all font-mono text-sm">{room.invite}</code>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                try { await navigator.clipboard.writeText(room.invite!); setCopied(true); setTimeout(() => setCopied(false), 1800); }
                catch { window.prompt('Copy this class code', room.invite); }
              }}
            >
              {copied ? 'Copied' : 'Copy class code'}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (confirm('Generate a new invite code? The previous code will stop working immediately.')) {
                  void submit({ action: 'rotate_invite', classId: room.id });
                }
              }}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Rotate code
            </Button>
          </div>
        </div>

        <form
          className="p-5 rounded-2xl glass-panel space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (className.trim() && className.trim() !== room.title) {
              void submit({ action: 'rename', classId: room.id, title: className.trim() });
            }
          }}
        >
          <div>
            <h2 className="font-semibold">Class settings</h2>
            <p className="text-sm text-muted-foreground mt-1">Rename this class without affecting enrollments or assignments.</p>
          </div>
          <label className="block text-sm font-medium">
            Class title
            <input className={field} required maxLength={80} value={className} onChange={(e) => setClassName(e.target.value)} />
          </label>
          <Button disabled={busy || !className.trim() || className.trim() === room.title}>Save title</Button>
        </form>

        {state.role === 'admin' && (
          <form
            className="p-5 rounded-2xl glass-panel space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const instructor = String(new FormData(e.currentTarget).get('instructor')).trim();
              if (instructor !== room.instructor && confirm('Transfer this class and its records to ' + instructor + '?')) {
                void submit({ action: 'transfer', classId: room.id, instructor });
              }
            }}
          >
            <h2 className="font-semibold">Assign instructor (Admin)</h2>
            <p className="text-sm text-muted-foreground">Current instructor · <code>{room.instructor}</code></p>
            <label className="block text-sm font-medium">
              Instructor UID
              <input className={field} name="instructor" required maxLength={128} defaultValue={room.instructor} />
            </label>
            <Button disabled={busy}>Transfer class</Button>
          </form>
        )}

        <div className="p-5 rounded-2xl glass-panel space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Roster management</h2>
              <p className="text-sm text-muted-foreground">Remove a student from this class (their own practice history stays intact).</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted">{state.students.length}</span>
          </div>
          {!state.students.length ? (
            <p className="text-sm text-muted-foreground">No students enrolled yet.</p>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y border rounded-xl">
              {state.students.map((s, i) => (
                <div key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{s.alias}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {s.practice ? `${s.correct}/${s.practice} practice` : 'No answers yet'}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    className="text-red-500 hover:text-red-400 shrink-0"
                    onClick={() => {
                      if (confirm(`Remove "${s.alias}" from "${room.title}"?`)) {
                        void submit({ action: 'remove_student', classId: room.id, alias: s.alias });
                      }
                    }}
                  >
                    <UserMinus className="h-3.5 w-3.5 mr-1" /> Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> Staff views show aliases and error categories only — never raw source code.
          </p>
        </div>
      </div>

      {/* Danger zone: Delete entire class */}
      <div className="p-5 rounded-2xl border border-red-500/30 bg-red-500/5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-semibold text-red-600 dark:text-red-400">Delete class directory</h2>
          <p className="text-sm text-muted-foreground">
            Permanently removes <strong>{room.title}</strong>, its enrollments, and its assignments. Students’ personal practice history stays intact.
          </p>
        </div>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => {
            if (confirm(`Permanently delete the class "${room.title}" along with all its assignments and roster? This cannot be undone.`)) {
              void submit({ action: 'delete_class', classId: room.id });
            }
          }}
        >
          <Trash2 className="h-4 w-4 mr-1.5" /> Delete class
        </Button>
      </div>
    </div>
  );
}

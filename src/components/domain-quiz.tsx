'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import {
  generateConstellationQuiz,
  type ConstellationQuizQuestion,
} from '@/app/actions';
import { recordQuizCompleted } from '@/lib/user-stats';
import { markQuizPassed } from '@/lib/domain-progress';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Brain, AlertTriangle, CheckCircle2,
  XCircle, Loader2, Timer, Trophy, X, RefreshCw,
} from 'lucide-react';
import { Button } from './ui/button';
import confetti from 'canvas-confetti';

// ── Constants ─────────────────────────────────────────────────────────────────
const QUIZ_SECS = 90;
const MAX_WARN  = 3;

// ── Types ─────────────────────────────────────────────────────────────────────
type Phase = 'idle' | 'rules' | 'loading' | 'active' | 'failed' | 'results';

interface Ans {
  q:      ConstellationQuizQuestion;
  picked: number | null;
  ok:     boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────
export function DomainQuiz({
  domainName,
  domainSlug,
}: {
  domainName: string;
  domainSlug: string;
}) {
  const { user } = useAuth();
  const router   = useRouter();

  const [phase,      setPhase]      = useState<Phase>('idle');
  const [qs,         setQs]         = useState<ConstellationQuizQuestion[]>([]);
  const [qIdx,       setQIdx]       = useState(0);
  const [picked,     setPicked]     = useState<number | null>(null);
  const [answers,    setAnswers]    = useState<Ans[]>([]);
  const [warns,      setWarns]      = useState(0);
  const [warnMsg,    setWarnMsg]    = useState<string | null>(null);
  const [secs,       setSecs]       = useState(QUIZ_SECS);
  const [failReason, setFailReason] = useState('');
  const [aiError,    setAiError]    = useState<string | null>(null);

  // Refs — prevent stale closures inside event listeners & timers
  const phaseRef    = useRef<Phase>('idle');
  const warnRef     = useRef(0);
  const answersRef  = useRef<Ans[]>([]);
  const qsRef       = useRef<ConstellationQuizQuestion[]>([]);
  const pickedRef   = useRef<number | null>(null);
  const doneRef     = useRef(false);           // prevent double-finish
  const warnCoolRef = useRef(0);               // ms timestamp of last warning

  useEffect(() => { phaseRef.current  = phase;   }, [phase]);
  useEffect(() => { warnRef.current   = warns;   }, [warns]);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { qsRef.current     = qs;      }, [qs]);
  useEffect(() => { pickedRef.current = picked;  }, [picked]);

  // ── Body scroll lock ─────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'idle') {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [phase]);

  // ── Finish quiz (idempotent) ──────────────────────────────────────────────
  const finishQuiz = useCallback(async (current: Ans[]) => {
    if (doneRef.current) return;
    doneRef.current = true;

    // Pad unanswered questions as wrong
    const all = [...current];
    for (let i = all.length; i < qsRef.current.length; i++) {
      all.push({ q: qsRef.current[i], picked: null, ok: false });
    }

    setAnswers(all);
    setPhase('results');

    const score = all.filter(a => a.ok).length;
    if (score >= 2 && user) {
      try {
        await Promise.all([
          recordQuizCompleted(user.uid, domainName),
          markQuizPassed(user.uid, domainSlug),
        ]);
      } catch { /* silent */ }

      if (score === qsRef.current.length) {
        setTimeout(() => confetti({
          particleCount: 220,
          spread: 110,
          origin:  { y: 0.5 },
          colors: ['#71717a', '#a855f7', '#f59e0b', '#d4d4d8'],
        }), 400);
      }
    }
  }, [user, domainName, domainSlug]);

  // ── Add warning (with 3 s cooldown to prevent burst) ─────────────────────
  const addWarn = useCallback((msg: string) => {
    if (phaseRef.current !== 'active') return;
    const now = Date.now();
    if (now - warnCoolRef.current < 3000) return;   // debounce
    warnCoolRef.current = now;

    const next = warnRef.current + 1;
    setWarns(next);

    if (next >= MAX_WARN) {
      setFailReason(msg);
      setPhase('failed');
    } else {
      setWarnMsg(`⚠️  Warning ${next}/${MAX_WARN}: ${msg}`);
      setTimeout(() => setWarnMsg(null), 5500);
    }
  }, []);

  // ── Anti-cheat listeners (installed only when quiz is active) ─────────────
  useEffect(() => {
    if (phase !== 'active') return;

    // 1. Tab-switch detection
    const onVis = () => {
      if (document.hidden) addWarn('Tab switching detected!');
    };

    // 2. DevTools keyboard shortcuts
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); return; }
      if (e.key === 'F12') {
        e.preventDefault(); addWarn('DevTools shortcut blocked (F12)!'); return;
      }
      const ctrlShift = (e.ctrlKey || e.metaKey) && e.shiftKey;
      if (ctrlShift && ['I','J','C','K'].includes(e.key.toUpperCase())) {
        e.preventDefault(); addWarn('DevTools shortcut blocked!'); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'u') {
        e.preventDefault(); addWarn('View-source blocked!'); return;
      }
      // Silently block copy / paste / cut / select-all
      if ((e.ctrlKey || e.metaKey) && ['c','v','x','a','s'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };

    // 3. Right-click → tries to open DevTools / copy
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      addWarn('Right-click is blocked during quiz!');
    };

    // 4. Clipboard (silent block)
    const onCopy  = (e: ClipboardEvent) => e.preventDefault();
    const onPaste = (e: ClipboardEvent) => e.preventDefault();
    const onCut   = (e: ClipboardEvent) => e.preventDefault();

    // 5. Text selection (silent block)
    const onSel = (e: Event) => e.preventDefault();

    // 6. DevTools size heuristic — poll every 2 s
    const devPoll = setInterval(() => {
      if (phaseRef.current !== 'active') return;
      const wDiff = window.outerWidth  - window.innerWidth;
      const hDiff = window.outerHeight - window.innerHeight;
      if (wDiff > 200 || hDiff > 200) {
        addWarn('DevTools panel detected! Close it to continue.');
      }
    }, 2000);

    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('keydown',          onKey,   true);
    document.addEventListener('contextmenu',      onCtx);
    document.addEventListener('copy',             onCopy);
    document.addEventListener('paste',            onPaste);
    document.addEventListener('cut',              onCut);
    document.addEventListener('selectstart',      onSel);

    return () => {
      clearInterval(devPoll);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('keydown',          onKey,   true);
      document.removeEventListener('contextmenu',      onCtx);
      document.removeEventListener('copy',             onCopy);
      document.removeEventListener('paste',            onPaste);
      document.removeEventListener('cut',              onCut);
      document.removeEventListener('selectstart',      onSel);
    };
  }, [phase, addWarn]);

  // ── Countdown timer ───────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return;
    const t = setInterval(() => {
      setSecs(s => {
        if (s <= 1) {
          clearInterval(t);
          finishQuiz(answersRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, finishQuiz]);

  // ── Start quiz ────────────────────────────────────────────────────────────
  const startQuiz = async () => {
    if (!user) { router.push('/login'); return; }

    setPhase('loading');
    // Reset all state
    setWarns(0);       warnRef.current    = 0;
    setQIdx(0);
    setAnswers([]);    answersRef.current = [];
    setPicked(null);   pickedRef.current  = null;
    setSecs(QUIZ_SECS);
    setWarnMsg(null);
    setFailReason('');
    setAiError(null);
    doneRef.current      = false;
    warnCoolRef.current  = 0;

    const res = await generateConstellationQuiz(domainName);
    if (res.error || !res.data) {
      setAiError(res.error ?? 'Failed to generate quiz. Please try again.');
      setPhase('idle');
      return;
    }
    setQs(res.data.questions);
    qsRef.current = res.data.questions;
    setPhase('active');
  };

  // ── Handle answer selection ───────────────────────────────────────────────
  const handleAnswer = (idx: number) => {
    if (pickedRef.current !== null) return;   // already answered
    pickedRef.current = idx;
    setPicked(idx);

    const q  = qs[qIdx];
    const ok = idx === q.correctAnswerIdx;
    const newAns: Ans = { q, picked: idx, ok };
    const next = [...answersRef.current, newAns];
    answersRef.current = next;
    setAnswers(next);

    setTimeout(() => {
      if (qIdx + 1 >= qs.length) {
        finishQuiz(next);
      } else {
        setQIdx(i => i + 1);
        setPicked(null);
        pickedRef.current = null;
      }
    }, 1400);
  };

  const closeQuiz = () => {
    setPhase('idle');
    setWarns(0);  warnRef.current = 0;
    setWarnMsg(null);
    setPicked(null);  pickedRef.current = null;
    setQIdx(0);
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const timePct  = (secs / QUIZ_SECS) * 100;
  const timerCls = timePct > 50 ? 'bg-zinc-300'
                 : timePct > 20 ? 'bg-amber-500'
                 :                'bg-red-500 animate-pulse';

  const score = answers.filter(a => a.ok).length;
  const curQ  = qs[qIdx];

  // Option button class after selection
  const optCls = (idx: number): string => {
    if (picked === null) {
      return 'border-white/10 bg-white/5 hover:bg-violet-500/15 hover:border-violet-500/40 text-white cursor-pointer';
    }
    if (idx === curQ?.correctAnswerIdx)
      return 'border-zinc-400/60 bg-zinc-400/20 text-zinc-200 cursor-default';
    if (idx === picked)
      return 'border-red-500/60 bg-red-500/20 text-red-300 cursor-default';
    return 'border-white/5 bg-white/5 text-gray-600 opacity-40 cursor-default';
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ════════ IDLE TRIGGER BUTTON ════════ */}
      {phase === 'idle' && (
        <div className="mt-6">
          {aiError && (
            <p className="text-red-400 text-xs text-center mb-3">{aiError}</p>
          )}
          <button
            onClick={() => setPhase('rules')}
            className="group w-full flex items-center justify-between gap-4 px-5 py-4 rounded-2xl border-2 border-dashed border-violet-300/50 dark:border-violet-800/50 bg-violet-50/60 dark:bg-violet-950/20 hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-950/40 transition-all duration-200"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-zinc-700 flex items-center justify-center shadow-lg shadow-violet-500/25 shrink-0 group-hover:scale-110 transition-transform">
                <Brain className="h-5 w-5 text-white" />
              </div>
              <div className="text-left">
                <p className="font-bold text-sm text-[var(--foreground)]">Test Yourself</p>
                <p className="text-xs text-muted-foreground">3 questions · 90 sec · 🛡️ Proctored</p>
              </div>
            </div>
            <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 group-hover:translate-x-1 transition-transform shrink-0">
              Start →
            </span>
          </button>
        </div>
      )}

      {/* ════════ FULL-SCREEN OVERLAY ════════ */}
      <AnimatePresence>
        {phase !== 'idle' && (
          <motion.div
            key="quiz-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[9999] flex flex-col"
            style={{
              background:           '#06080f',
              userSelect:           'none',
              WebkitUserSelect:     'none',
              MozUserSelect:        'none',
            }}
          >
            {/* Subtle dot-grid texture */}
            <div
              className="absolute inset-0 pointer-events-none opacity-[0.035]"
              style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)',
                backgroundSize:  '28px 28px',
              }}
            />

            {/* ── RULES SCREEN ───────────────────────────────── */}
            {phase === 'rules' && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="relative m-auto w-full max-w-md px-4"
              >
                <div className="rounded-3xl border border-white/10 bg-[#0d1117] shadow-2xl overflow-hidden">
                  {/* Gradient accent strip */}
                  <div className="h-1 w-full bg-gradient-to-r from-violet-600 via-blue-500 to-zinc-400" />

                  <div className="p-7">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-zinc-700 flex items-center justify-center shadow-lg shadow-violet-500/20">
                        <Shield className="h-6 w-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h2 className="text-white text-xl font-bold">Proctored Quiz</h2>
                        <p className="text-gray-500 text-sm">{domainName}</p>
                      </div>
                      <button
                        onClick={closeQuiz}
                        className="text-gray-600 hover:text-gray-300 transition-colors"
                        aria-label="Close"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <div className="space-y-2.5 mb-7">
                      {[
                        ['📋', '3 multiple-choice questions'],
                        ['⏱️', '90 seconds — answer before time runs out'],
                        ['🏆', 'Score 2/3 or more to pass and earn +50 XP'],
                        ['🚫', `Tab switching = warning (${MAX_WARN} warnings = terminated)`],
                        ['🔒', 'Copy, paste & right-click are fully disabled'],
                        ['🛠️', 'DevTools detection is active (size + keyboard)'],
                        ['📵', 'F12 / Ctrl+Shift+I / view-source are all blocked'],
                      ].map(([icon, text]) => (
                        <div key={text as string} className="flex items-center gap-3 text-gray-400 text-sm">
                          <span className="text-base shrink-0 w-6 text-center">{icon}</span>
                          <span>{text}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-3">
                      <Button
                        variant="ghost"
                        onClick={closeQuiz}
                        className="flex-1 text-gray-400 border border-white/10 hover:bg-white/5"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={startQuiz}
                        className="flex-1 bg-gradient-to-r from-violet-600 to-zinc-700 text-white hover:brightness-110 font-semibold shadow-lg shadow-violet-500/20"
                      >
                        <Brain className="mr-2 h-4 w-4" />
                        I Understand, Start
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── LOADING SCREEN ─────────────────────────────── */}
            {phase === 'loading' && (
              <div className="m-auto text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-zinc-700 flex items-center justify-center mx-auto mb-5 shadow-xl shadow-violet-500/20">
                  <Loader2 className="h-8 w-8 text-white animate-spin" />
                </div>
                <p className="text-white font-bold text-lg mb-1">Generating quiz…</p>
                <p className="text-gray-500 text-sm">AI is crafting questions for {domainName}</p>
              </div>
            )}

            {/* ── ACTIVE QUIZ ────────────────────────────────── */}
            {phase === 'active' && curQ && (
              <div className="flex flex-col h-full relative">
                {/* Warning slide-down banner */}
                <AnimatePresence>
                  {warnMsg && (
                    <motion.div
                      key="wbanner"
                      initial={{ y: -56, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -56, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      className="relative z-10 flex items-center justify-center gap-2.5 bg-amber-500 text-black text-sm font-bold px-4 py-3 shrink-0"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {warnMsg}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Top status bar */}
                <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/5 shrink-0">
                  {/* Brand */}
                  <div className="flex items-center gap-2">
                    <Shield className="h-3.5 w-3.5 text-zinc-300" />
                    <span className="text-zinc-300 text-[10px] font-bold uppercase tracking-widest">
                      Proctored
                    </span>
                  </div>

                  {/* Right cluster */}
                  <div className="flex items-center gap-4 sm:gap-6">
                    {/* Q-progress dots */}
                    <div className="flex gap-1.5">
                      {qs.map((_, i) => (
                        <div
                          key={i}
                          className={`w-2 h-2 rounded-full transition-all duration-300 ${
                            i < answers.length
                              ? 'bg-violet-500'
                              : i === qIdx
                              ? 'bg-white scale-125'
                              : 'bg-white/20'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Timer */}
                    <div className="flex items-center gap-1.5">
                      <Timer className={`h-3.5 w-3.5 ${secs < 30 ? 'text-red-400 animate-pulse' : 'text-gray-500'}`} />
                      <span className={`text-sm font-mono font-bold tabular-nums ${secs < 30 ? 'text-red-400' : 'text-white'}`}>
                        {fmt(secs)}
                      </span>
                    </div>

                    {/* Warning counter */}
                    <div className={`flex items-center gap-1 ${warns > 0 ? 'text-amber-400' : 'text-gray-700'}`}>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="text-xs font-bold tabular-nums">{warns}/{MAX_WARN}</span>
                    </div>
                  </div>
                </div>

                {/* Timer bar */}
                <div className="h-[3px] bg-white/5 shrink-0">
                  <motion.div
                    className={`h-full transition-colors duration-500 ${timerCls}`}
                    animate={{ width: `${timePct}%` }}
                    transition={{ duration: 0.9 }}
                  />
                </div>

                {/* Question content */}
                <div className="flex-1 overflow-y-auto flex items-start sm:items-center justify-center p-4 sm:p-8 pt-8">
                  <motion.div
                    key={qIdx}
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="w-full max-w-2xl"
                  >
                    <p className="text-zinc-300 text-xs font-bold uppercase tracking-widest mb-3">
                      Question {qIdx + 1} of {qs.length}
                    </p>

                    <h3 className="text-white text-lg sm:text-xl md:text-2xl font-bold mb-8 leading-relaxed">
                      {curQ.question}
                    </h3>

                    <div className="grid gap-2.5">
                      {curQ.options.map((opt, i) => (
                        <button
                          key={i}
                          onClick={() => handleAnswer(i)}
                          disabled={picked !== null}
                          className={`w-full text-left px-5 py-3.5 rounded-xl border text-sm font-medium transition-all ${optCls(i)}`}
                        >
                          <span className="text-gray-500 font-mono mr-3">
                            {String.fromCharCode(65 + i)}.
                          </span>
                          {opt}
                        </button>
                      ))}
                    </div>

                    {/* Explanation revealed after answering */}
                    <AnimatePresence>
                      {picked !== null && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-5 p-4 rounded-xl bg-zinc-400 dark:bg-zinc-300/10 border border-zinc-500/20"
                        >
                          <p className="text-zinc-200 text-sm leading-relaxed">
                            <span className="font-bold">💡 </span>
                            {curQ.explanation}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </div>
              </div>
            )}

            {/* ── TERMINATED SCREEN ──────────────────────────── */}
            {phase === 'failed' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', bounce: 0.3 }}
                className="m-auto w-full max-w-sm px-4 text-center"
              >
                <div className="text-7xl mb-5">🚫</div>
                <h2 className="text-white text-2xl font-extrabold mb-2">Quiz Terminated</h2>
                <p className="text-red-400 font-semibold text-sm mb-2">{failReason}</p>
                <p className="text-gray-500 text-sm mb-8">
                  You received {MAX_WARN} warnings and the quiz has been invalidated.
                  Close any open DevTools and avoid switching tabs, then try again.
                </p>
                <div className="flex gap-3 justify-center">
                  <Button
                    variant="ghost"
                    onClick={closeQuiz}
                    className="text-gray-400 border border-white/10 hover:bg-white/5"
                  >
                    Close
                  </Button>
                  <Button
                    onClick={() => setPhase('rules')}
                    className="bg-gradient-to-r from-violet-600 to-zinc-700 text-white hover:brightness-110 shadow-lg shadow-violet-500/20"
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Try Again
                  </Button>
                </div>
              </motion.div>
            )}

            {/* ── RESULTS SCREEN ─────────────────────────────── */}
            {phase === 'results' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 overflow-y-auto"
              >
                <div className="max-w-2xl mx-auto px-4 py-10 sm:py-14">
                  {/* Score header */}
                  <div className="text-center mb-9">
                    <div className="text-6xl mb-4">
                      {score === qs.length ? '🏆' : score >= 2 ? '🎯' : '📚'}
                    </div>
                    <h2 className="text-white text-4xl font-extrabold mb-1 tabular-nums">
                      {score} / {qs.length}
                    </h2>
                    <p className="text-gray-400 text-sm mb-4">
                      {score === qs.length
                        ? 'Perfect score — absolutely brilliant!'
                        : score >= 2
                        ? 'Passed! Great job.'
                        : 'Not quite — keep studying and try again.'}
                    </p>
                    {score >= 2 && (
                      <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-400/15 border border-zinc-400/30 text-zinc-200 text-sm font-bold">
                        <Trophy className="h-4 w-4" />
                        +50 XP Earned
                      </span>
                    )}
                  </div>

                  {/* Answer review */}
                  <div className="space-y-4 mb-9">
                    {qs.map((q, i) => {
                      const a  = answers[i];
                      const ok = a?.ok ?? false;
                      const p  = a?.picked ?? null;
                      return (
                        <div
                          key={i}
                          className={`rounded-2xl border p-5 ${
                            ok
                              ? 'border-zinc-400/30 bg-zinc-400/10'
                              : 'border-red-500/30 bg-red-500/10'
                          }`}
                        >
                          <div className="flex gap-3 items-start">
                            <div className="shrink-0 mt-0.5">
                              {ok
                                ? <CheckCircle2 className="h-5 w-5 text-zinc-400" />
                                : <XCircle      className="h-5 w-5 text-red-500"     />
                              }
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-white font-semibold text-sm mb-3 leading-relaxed">
                                {q.question}
                              </p>
                              {p !== null && !ok && (
                                <p className="text-red-400 text-xs mb-1.5">
                                  ✗  Your answer: {q.options[p]}
                                </p>
                              )}
                              {p === null && (
                                <p className="text-gray-500 text-xs mb-1.5">
                                  ✗  Not answered (time ran out)
                                </p>
                              )}
                              <p className="text-zinc-200 text-xs mb-3">
                                ✓  Correct: {q.options[q.correctAnswerIdx]}
                              </p>
                              <p className="text-gray-500 text-xs leading-relaxed">
                                💡  {q.explanation}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-3 justify-center">
                    <Button
                      variant="ghost"
                      onClick={closeQuiz}
                      className="text-gray-400 border border-white/10 hover:bg-white/5"
                    >
                      Close
                    </Button>
                    <Button
                      onClick={() => setPhase('rules')}
                      className="bg-gradient-to-r from-violet-600 to-zinc-700 text-white hover:brightness-110 shadow-lg shadow-violet-500/20"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      {score < 2 ? 'Try Again' : 'Retake Quiz'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

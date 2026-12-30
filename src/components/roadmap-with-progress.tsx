'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import {
  subscribeDomainProgress,
  markStepCompleted,
  unmarkStepCompleted,
} from '@/lib/domain-progress';
import { ExplainButton } from './explain-button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Circle, Loader2, LogIn, ZoomIn, ZoomOut, Move, RotateCcw, LayoutList, Workflow } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Step { title: string; description: string }
interface Props { steps: Step[]; domainSlug: string }

export function RoadmapWithProgress({ steps, domainSlug }: Props) {
  const { user, loading: authLoading } = useAuth();
  const [completed, setCompleted]   = useState<string[]>([]);
  const [toggling, setToggling]     = useState<string | null>(null);

  // Roadmap view mode state
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph');
  const [scale, setScale] = useState(1);
  const [selectedNode, setSelectedNode] = useState<number>(0);
  const [viewportKey, setViewportKey] = useState(0);

  useEffect(() => {
    if (!user) { setCompleted([]); return; }
    return subscribeDomainProgress(user.uid, domainSlug, p =>
      setCompleted(p.completedSteps ?? []),
    );
  }, [user, domainSlug]);

  const toggle = async (title: string) => {
    if (!user || toggling) return;
    setToggling(title);
    const done = completed.includes(title);
    if (done) {
      await unmarkStepCompleted(user.uid, domainSlug, title);
    } else {
      await markStepCompleted(user.uid, domainSlug, title);
    }
    setToggling(null);
  };

  const pct = steps.length ? Math.round((completed.length / steps.length) * 100) : 0;

  // Active step index: the first incomplete step
  const activeIdx = useMemo(() => {
    return steps.findIndex(step => !completed.includes(step.title));
  }, [steps, completed]);

  // Layout node coordinates
  const nodeSpacing = 240;
  const canvasWidth = 200 + (steps.length - 1) * nodeSpacing;
  const canvasHeight = 360;

  const nodes = useMemo(() => {
    return steps.map((step, idx) => {
      const x = 100 + idx * nodeSpacing;
      const y = 180 + (idx % 2 === 0 ? -50 : 50);
      return { ...step, x, y };
    });
  }, [steps]);

  const getBezierPath = (x1: number, y1: number, x2: number, y2: number) => {
    const ctrlX = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${ctrlX} ${y1}, ${ctrlX} ${y2}, ${x2} ${y2}`;
  };

  const resetView = () => {
    setScale(1);
    setViewportKey(k => k + 1);
  };

  const selectedStep = steps[selectedNode] !== undefined ? steps[selectedNode] : (steps[0] || null);

  return (
    <div className="space-y-6">
      {/* ── Progress bar (visible when signed in) ── */}
      {user && (
        <div className="mb-2">
          <div className="flex justify-between text-xs font-semibold mb-1.5">
            <span className="text-muted-foreground">Your Progress</span>
            <span className="text-zinc-600 dark:text-zinc-300 dark:text-zinc-300">
              {completed.length}/{steps.length} steps ({pct}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-gray-200 dark:bg-neutral-800 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-zinc-600 via-indigo-500 to-zinc-500"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
          {pct === 100 && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-zinc-400 text-xs font-bold mt-2 text-center"
            >
              🎉 Roadmap complete! Take the quiz below to earn XP.
            </motion.p>
          )}
        </div>
      )}

      {/* ── View switcher segment control ── */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-neutral-800 pb-3">
        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Roadmap View</span>
        <div className="flex bg-gray-100 dark:bg-neutral-900 p-0.5 rounded-xl border border-gray-200 dark:border-neutral-800/80">
          <button
            onClick={() => setViewMode('graph')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'graph' ? 'bg-white dark:bg-black text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Interactive Map</span>
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${viewMode === 'list' ? 'bg-white dark:bg-black text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>List View</span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ── 1. MIND-MAP NODE GRAPH VIEW ── */}
        {viewMode === 'graph' && (
          <motion.div
            key="graph-view"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            <div className="relative w-full h-[400px] bg-gray-50/50 dark:bg-neutral-950/20 border border-gray-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
              
              {/* Canvas controls */}
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1.5 bg-white/80 dark:bg-neutral-900/80 backdrop-blur border border-gray-150 dark:border-neutral-800 p-1.5 rounded-xl shadow-sm">
                <button
                  onClick={() => setScale(s => Math.max(0.5, s - 0.15))}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-mono font-bold text-gray-500 px-1 min-w-[32px] text-center">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  onClick={() => setScale(s => Math.min(2.0, s + 0.15))}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <div className="w-px h-4 bg-gray-200 dark:bg-neutral-800 mx-0.5" />
                <button
                  onClick={resetView}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors"
                  title="Reset View"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Drag instruction overlay */}
              <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 text-[10px] font-bold text-gray-400 select-none">
                <Move className="w-3.5 h-3.5" />
                <span>Drag canvas to pan / Zoom with buttons</span>
              </div>

              {/* Mind-map Viewport */}
              <motion.div
                key={viewportKey}
                drag
                dragMomentum={true}
                dragElastic={0.05}
                animate={{ scale }}
                transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                className="absolute origin-center cursor-grab active:cursor-grabbing select-none"
                style={{ width: canvasWidth, height: canvasHeight }}
              >
                {/* SVG Connections */}
                <svg className="absolute inset-0 pointer-events-none w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="gradient-inactive" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#e2e8f0" />
                      <stop offset="100%" stopColor="#cbd5e1" />
                    </linearGradient>
                    <linearGradient id="gradient-active" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#71717a" />
                      <stop offset="100%" stopColor="#d4d4d8" />
                    </linearGradient>
                  </defs>

                  {/* Draw connecting paths */}
                  {nodes.map((node, idx) => {
                    if (idx === steps.length - 1) return null;
                    const nextNode = nodes[idx + 1];
                    const nextDone = completed.includes(nextNode.title);
                    const currentDone = completed.includes(node.title);
                    const flowActive = currentDone && nextDone;

                    return (
                      <path
                        key={`path-${idx}`}
                        d={getBezierPath(node.x, node.y, nextNode.x, nextNode.y)}
                        stroke={flowActive ? 'url(#gradient-active)' : 'url(#gradient-inactive)'}
                        strokeWidth={flowActive ? '4' : '2.5'}
                        strokeDasharray={flowActive ? '0' : '6, 5'}
                        fill="none"
                        className="transition-all duration-300"
                      />
                    );
                  })}
                </svg>

                {/* RPG-Style Skill Tree Nodes */}
                {nodes.map((node, idx) => {
                  const done = completed.includes(node.title);
                  const isSelected = selectedNode === idx;
                  const isNextStep = idx === activeIdx;

                  return (
                    <div
                      key={`node-${idx}`}
                      onClick={() => setSelectedNode(idx)}
                      className="absolute flex flex-col items-center"
                      style={{ left: node.x, top: node.y, transform: 'translate(-50%, -50%)' }}
                    >
                      <motion.button
                        whileHover={{ scale: 1.12 }}
                        whileTap={{ scale: 0.94 }}
                        className={`w-14 h-14 rounded-full flex items-center justify-center border-2 transition-all relative ${
                          isSelected
                            ? 'border-indigo-500 bg-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.5)]'
                            : done
                            ? 'border-zinc-400 bg-sky-50 text-zinc-700 dark:bg-sky-950/20 dark:text-zinc-200'
                            : 'border-gray-200 bg-white text-gray-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 hover:border-indigo-400 hover:text-indigo-500'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : (
                          <span className="text-sm font-black">{idx + 1}</span>
                        )}

                        {/* Active pulsing tag */}
                        {isNextStep && (
                          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-indigo-500"></span>
                          </span>
                        )}
                      </motion.button>
                      <span className="mt-2.5 text-[11px] font-bold text-center tracking-tight text-gray-600 dark:text-gray-300 max-w-[130px] line-clamp-2 leading-tight">
                        {node.title}
                      </span>
                    </div>
                  );
                })}
              </motion.div>
            </div>

            {/* Selected Node details Panel */}
            {selectedStep && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 backdrop-blur-sm shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 animate-scale-in"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant={completed.includes(selectedStep.title) ? "default" : "outline"} className={completed.includes(selectedStep.title) ? "bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 border-zinc-400/20" : "text-gray-500"}>
                      Step {selectedNode + 1} of {steps.length}
                    </Badge>
                    {selectedNode === activeIdx && (
                      <Badge variant="secondary" className="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20 animate-pulse">
                        Next Up
                      </Badge>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                    {selectedStep.title}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed max-w-3xl font-sans">
                    {selectedStep.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <ExplainButton concept={selectedStep.title} />
                  <button
                    onClick={() => toggle(selectedStep.title)}
                    disabled={!user || !!toggling}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                      completed.includes(selectedStep.title)
                        ? 'bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/25'
                        : 'bg-indigo-600 text-white border-indigo-500 hover:brightness-110 hover:shadow-lg hover:shadow-indigo-500/25'
                    }`}
                  >
                    {toggling === selectedStep.title ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : completed.includes(selectedStep.title) ? (
                      'Mark Incomplete'
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Complete
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* ── 2. TRADITIONAL LIST VIEW ── */}
        {viewMode === 'list' && (
          <motion.div
            key="list-view"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
          >
            <ul className="space-y-4 pl-6">
              {steps.map((step, i) => {
                const done    = completed.includes(step.title);
                const loading = toggling === step.title;
                return (
                  <li key={i} className="relative pl-7 group">
                    <button
                      onClick={() => toggle(step.title)}
                      disabled={!user || !!toggling}
                      className="absolute left-0 top-0.5 flex items-center justify-center rounded-full transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                      title={
                        !user
                          ? 'Sign in to track progress'
                          : done
                          ? 'Click to mark incomplete'
                          : 'Click to mark complete'
                      }
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-zinc-600 dark:text-zinc-300" />
                      ) : done ? (
                        <CheckCircle2 className="h-5 w-5 text-zinc-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground/40 group-hover:text-zinc-300 transition-colors" />
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <h4 className={`font-semibold text-sm transition-colors ${done ? 'line-through text-muted-foreground' : ''}`}>
                        {step.title}
                      </h4>
                      <ExplainButton concept={step.title} />
                    </div>
                    <p className="text-muted-foreground text-sm font-sans">{step.description}</p>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Sign-in nudge ── */}
      {!user && !authLoading && (
        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 hover:underline font-semibold"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Sign in to track your progress</span>
          </Link>
        </div>
      )}
    </div>
  );
}

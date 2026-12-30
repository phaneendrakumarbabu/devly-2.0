'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ProtectedRoute } from '@/components/protected-route';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  Terminal, BrainCircuit, Route, Sparkles, Book,
  Languages, TrendingUp, TrendingDown,
  Target, Zap, Code2, Star,
  ArrowRight, CheckCircle2, Clock, Loader2
} from 'lucide-react';
import {
  subscribeUserStats,
  subscribeRecentActivity,
  type UserStats,
  type ActivityEvent,
} from '@/lib/user-stats';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

// ── 3D Card Hover-Tilt Physics wrapper ──────────────────────────────────────
function TiltCard({ children, className, earned }: { children: React.ReactNode; className: string; earned: boolean }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current || !earned) return;
    const el = cardRef.current;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const normX = (x / rect.width) * 2 - 1;
    const normY = (y / rect.height) * 2 - 1;

    const maxTilt = 15;
    setTilt({
      x: -normY * maxTilt,
      y: normX * maxTilt,
    });
    setCoords({ x, y });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
    setHovered(false);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      className={className}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale3d(${hovered ? 1.05 : 1}, ${hovered ? 1.05 : 1}, 1)`,
        transition: hovered ? 'none' : 'transform 0.4s ease, box-shadow 0.4s ease',
        transformStyle: 'preserve-3d',
      }}
    >
      {hovered && earned && (
        <div
          className="absolute inset-0 pointer-events-none rounded-2xl z-10 opacity-60 transition-opacity"
          style={{
            background: `radial-gradient(circle 100px at ${coords.x}px ${coords.y}px, rgba(255, 255, 255, 0.25), transparent 80%)`,
          }}
        />
      )}
      <div style={{ transform: 'translateZ(20px)' }} className="h-full flex flex-col items-center">
        {children}
      </div>
    </div>
  );
}

// ── GitHub-Style Activity Heatmap Calendar ───────────────────────────────────
function ActivityHeatmap({ dailyActivity }: { dailyActivity: Record<string, number> }) {
  const cells = useMemo(() => {
    const arr = [];
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - 364); // past 52 weeks

    const dayOfWeek = startDate.getDay();
    startDate.setDate(startDate.getDate() - dayOfWeek);

    const dateCursor = new Date(startDate);
    while (dateCursor <= now) {
      const key = dateCursor.toISOString().slice(0, 10);
      const runs = dailyActivity?.[key] || 0;
      arr.push({
        date: new Date(dateCursor),
        key,
        runs,
      });
      dateCursor.setDate(dateCursor.getDate() + 1);
    }
    return arr;
  }, [dailyActivity]);

  return (
    <div className="flex flex-col p-6 rounded-3xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 backdrop-blur-xl">
      <div className="mb-4">
        <h2 className="text-lg font-bold">Coding Activity Heatmap</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Your commit and run activity calendar over the past year</p>
      </div>

      <div className="overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-200 dark:scrollbar-thumb-neutral-800">
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[700px] w-max">
          {cells.map((cell) => {
            let color = 'bg-gray-100 dark:bg-neutral-950 border-gray-200 dark:border-neutral-900';
            if (cell.runs > 0 && cell.runs <= 2) color = 'bg-zinc-400 dark:bg-zinc-300/20 border-zinc-500/20 text-zinc-300';
            else if (cell.runs > 2 && cell.runs <= 5) color = 'bg-zinc-400 dark:bg-zinc-300/50 border-zinc-500/40 text-zinc-200';
            else if (cell.runs > 5) color = 'bg-zinc-400 dark:bg-zinc-300 border-blue-400 text-white shadow-[0_0_8px_rgba(161,161,170,0.4)]';

            return (
              <div
                key={cell.key}
                className={`w-[11px] h-[11px] rounded-[2px] border transition-colors ${color} group relative`}
              >
                {/* Tooltip */}
                <div className="absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 hidden group-hover:block z-50 bg-gray-900 dark:bg-white text-white dark:text-black text-[9px] px-2 py-0.5 rounded shadow whitespace-nowrap pointer-events-none">
                  {cell.runs} run{cell.runs !== 1 ? 's' : ''} on {cell.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 text-[10px] text-gray-400 mt-2 font-semibold">
        <span>Less</span>
        <div className="w-2.5 h-2.5 rounded-[2px] bg-gray-100 dark:bg-neutral-950 border border-gray-200 dark:border-neutral-900" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-zinc-400 dark:bg-zinc-300/20 border border-zinc-500/20" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-zinc-400 dark:bg-zinc-300/50 border border-zinc-500/40" />
        <div className="w-2.5 h-2.5 rounded-[2px] bg-zinc-400 dark:bg-zinc-300 border border-blue-400 shadow-[0_0_8px_rgba(161,161,170,0.4)]" />
        <span>More</span>
      </div>
    </div>
  );
}

// ── Quick-launch links (static config) ─────────────────────────────────────
const quickLinks = [
  { href: '/placement',         icon: Route,        label: 'Placement prep', desc: 'Match skills and practise interviews', gradient: 'from-zinc-800 to-zinc-400' },
  { href: '/classroom',         icon: Book,         label: 'Classroom',      desc: 'Classes and assignments',              gradient: 'from-zinc-800 to-zinc-500' },
  { href: '/tutor',             icon: BrainCircuit, label: 'AI tutor',       desc: 'Ask follow-ups and revisit topics',    gradient: 'from-zinc-700 to-zinc-500' },
  { href: '/mentor',            icon: BrainCircuit, label: 'Coding mentor',  desc: 'Debug with guided hints',              gradient: 'from-zinc-900 to-zinc-500' },
  { href: '/learn',             icon: Terminal,     label: 'Adaptive practice', desc: 'Build Python skills',               gradient: 'from-zinc-700 to-zinc-500' },
  { href: '/compiler',          icon: Terminal,     label: 'Compiler',       desc: 'Run code in 20+ languages',            gradient: 'from-zinc-700 to-zinc-700' },
  { href: '/code-analysis',     icon: BrainCircuit, label: 'AI Analysis',    desc: 'Get feedback on code',                 gradient: 'from-zinc-800 to-zinc-500' },
  { href: '/career-paths',      icon: Route,        label: 'Career Paths',   desc: 'Map your tech journey',                gradient: 'from-zinc-700 to-zinc-400' },
  { href: '/project-generator', icon: Sparkles,     label: 'Project Ideas',  desc: 'Generate unique project ideas',        gradient: 'from-amber-500 to-orange-500' },
  { href: '/summarizer',        icon: Book,         label: 'Summarizer',     desc: 'Summarize learning resources',         gradient: 'from-zinc-700 to-zinc-500' },
  { href: '/languages',         icon: Languages,    label: 'Languages',      desc: 'Explore programming languages',        gradient: 'from-zinc-600 to-zinc-500' },
];

// ── Greeting ────────────────────────────────────────────────────────────────
function Greeting() {
  const [greeting, setGreeting] = useState('Welcome back');
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 18) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  }, []);
  return <>{greeting}</>;
}

// ── Skeleton loader ──────────────────────────────────────────────────────────
function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`animate-pulse rounded-lg bg-gray-200 dark:bg-neutral-800 ${className}`} style={style} />
  );
}

// ── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({
  icon: Icon, label, value, delta, colorClass, loading,
}: {
  icon: any; label: string; value: string | number; delta: number; colorClass: string; loading?: boolean;
}) {
  const positive = delta >= 0;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-6 hover:border-gray-300 dark:hover:border-neutral-700 transition-colors">
      <div className={`absolute top-0 right-0 p-32 rounded-full blur-[80px] opacity-20 -z-10 transition-opacity group-hover:opacity-40 ${colorClass.split(' ')[0]}`} />
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2.5 rounded-xl border ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
      <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${positive ? 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300' : 'bg-red-500/10 text-red-500'}`}>
          {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {positive ? '+' : ''}{delta}%
        </div>
      </div>
      <div>
        {loading ? (
          <Skeleton className="h-9 w-24 mb-2" />
        ) : (
          <p className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">{value}</p>
        )}
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-1">{label}</p>
      </div>
    </div>
  );
}

// ── Radial Progress ───────────────────────────────────────────────────────────
function RadialProgress({ percentage, color, icon: Icon }: { percentage: number; color: string; icon: any }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;
  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-24 h-24 transform -rotate-90">
        <circle cx="48" cy="48" r={radius} stroke="currentColor" strokeWidth="6" fill="transparent" className="text-gray-100 dark:text-neutral-800" />
        <circle cx="48" cy="48" r={radius} stroke={color} strokeWidth="6" fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-1000 ease-out" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Icon className="w-6 h-6" style={{ color }} />
      </div>
    </div>
  );
}

// ── Activity event icon & color map ──────────────────────────────────────────
const EVENT_STYLE: Record<string, { icon: any; color: string }> = {
  run:      { icon: Terminal,     color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
  analysis: { icon: BrainCircuit, color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
  career:   { icon: Route,        color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
  project:  { icon: Sparkles,     color: 'bg-amber-500/10 text-amber-500 border-amber-500/20' },
  badge:    { icon: Star,         color: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' },
  summary:  { icon: Book,         color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
  roadmap:  { icon: Route,        color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
  language: { icon: Languages,    color: 'bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20' },
};

function eventTimeLabel(ts: any): string {
  if (!ts) return '';
  try {
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return '';
  }
}

// ── Achievement thresholds ────────────────────────────────────────────────────
function computeAchievements(stats: UserStats) {
  return [
    {
      id: 1, icon: '🚀', label: 'First Run',
      desc: 'Ran your first program',
      earned: stats.totalRuns >= 1,
    },
    {
      id: 2, icon: '🧠', label: 'AI Explorer',
      desc: 'Used AI Code Analysis',
      earned: stats.totalAnalyses >= 1,
    },
    {
      id: 3, icon: '⭐', label: 'Code Ninja',
      desc: 'Scored 90+ on an analysis',
      earned: stats.avgScore >= 90 && stats.scoreCount > 0,
    },
    {
      id: 4, icon: '🔥', label: '7-Day Streak',
      desc: 'Used Devly 7 days in a row',
      earned: stats.streak >= 7,
    },
    {
      id: 5, icon: '🌍', label: 'Polyglot',
      desc: 'Ran code in 10+ languages',
      earned: stats.totalLanguages >= 10,
    },
    {
      id: 6, icon: '🏆', label: 'Master Builder',
      desc: 'Ran 100+ programs',
      earned: stats.totalRuns >= 100,
    },
    {
      id: 7, icon: '⚔️', label: 'Arena Master',
      desc: 'Solved a Daily AI Puzzle',
      earned: (stats.totalPuzzlesSolved || 0) >= 1,
    },
  ];
}

// ── Language color palette ────────────────────────────────────────────────────
const LANG_COLORS: Record<string, string> = {
  python:     '#a1a1aa',
  javascript: '#f59e0b',
  typescript: '#e4e4e7',
  java:       '#ef4444',
  cpp:        '#a1a1aa',
  'c++':      '#a1a1aa',
  c:          '#64748b',
  go:         '#d4d4d8',
  rust:       '#f97316',
  ruby:       '#ec4899',
  php:        '#71717a',
  swift:      '#f43f5e',
  kotlin:     '#a855f7',
  dart:       '#a1a1aa',
  r:          '#84cc16',
  bash:       '#78716c',
  default:    '#94a3b8',
};

function langColor(name: string): string {
  return LANG_COLORS[name.toLowerCase()] || LANG_COLORS.default;
}

// ── Last 7 days helper ────────────────────────────────────────────────────────
function getLast7Days(): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    days.push({ key, label });
  }
  return days;
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  const uid = user?.uid;
  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Developer';
  const { toast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [prevEarned, setPrevEarned] = useState<Set<number>>(new Set());

  // XP & Level calculations
  const xp = useMemo(() => {
    if (!stats) return 0;
    return (stats.totalRuns || 0) * 10 + (stats.totalAnalyses || 0) * 20 + (stats.totalPuzzlesSolved || 0) * 100 + (stats.totalQuizzesPassed || 0) * 50;
  }, [stats]);

  const level = useMemo(() => {
    return Math.floor(Math.sqrt(xp / 50)) + 1;
  }, [xp]);

  const [prevLevel, setPrevLevel] = useState<number | null>(null);

  // Trigger level-up celebration confetti
  useEffect(() => {
    if (level > 1 && prevLevel !== null && level > prevLevel) {
      confetti({
        particleCount: 200,
        spread: 100,
        origin: { y: 0.5 },
        colors: ['#a1a1aa', '#52525b', '#d4d4d8', '#a1a1aa']
      });
      toast({
        title: `🎉 LEVEL UP! Level ${level}`,
        description: `Congratulations! You crossed the XP threshold to level up! Keep coding!`,
      });
    }
    setPrevLevel(level);
  }, [level, prevLevel, toast]);

  // ── Subscribe to Firestore real-time data ──────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const unsubStats = subscribeUserStats(uid, (s) => {
      setStats(s);
      setStatsLoading(false);
    });
    const unsubEvents = subscribeRecentActivity(uid, setEvents);
    return () => { unsubStats(); unsubEvents(); };
  }, [uid]);

  // ── Derived data ───────────────────────────────────────────────────────────
  const last7Days = useMemo(() => getLast7Days(), []);

  const activityChart = useMemo(() => {
    if (!stats) return last7Days.map((d) => ({ ...d, value: 0, count: 0 }));
    const max = Math.max(1, ...last7Days.map((d) => stats.dailyActivity?.[d.key] || 0));
    return last7Days.map((d) => ({
      ...d,
      value: Math.round(((stats.dailyActivity?.[d.key] || 0) / max) * 100),
      count: stats.dailyActivity?.[d.key] || 0,
    }));
  }, [stats, last7Days]);

  const langRings = useMemo(() => {
    if (!stats?.langCounts) return [];
    const entries = Object.entries(stats.langCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    if (entries.length === 0) return [];
    const max = entries[0][1];
    return entries.map(([name, runs]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      runs,
      color: langColor(name),
      percentage: Math.round((runs / max) * 100),
    }));
  }, [stats]);

  const achievements = useMemo(() => {
    if (!stats) return computeAchievements({ totalRuns: 0, totalAnalyses: 0, avgScore: 0, scoreCount: 0, totalLanguages: 0, langCounts: {}, streak: 0, lastActiveDate: '', dailyActivity: {}, totalPuzzlesSolved: 0, totalQuizzesPassed: 0 });
    return computeAchievements(stats);
  }, [stats]);

  // ── Fire confetti when a new achievement unlocks ───────────────────────────
  useEffect(() => {
    if (!stats) return;
    const nowEarned = new Set(achievements.filter((a) => a.earned).map((a) => a.id));
    const newlyUnlocked = [...nowEarned].filter((id) => !prevEarned.has(id));
    if (newlyUnlocked.length > 0 && prevEarned.size > 0) {
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 }, colors: ['#a1a1aa', '#52525b', '#a1a1aa', '#d4d4d8', '#f59e0b'], disableForReducedMotion: true });
    }
    setPrevEarned(nowEarned);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievements]);

  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-transparent text-gray-900 dark:text-white pb-20 selection:bg-zinc-400 dark:selection:bg-zinc-300/30">

        {/* ── Hero ── */}
        <div className="relative border-b border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0f] overflow-hidden">
          <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, black 1px, transparent 0)', backgroundSize: '24px 24px' }} />
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-zinc-400 dark:bg-zinc-300/15 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-zinc-500/15 rounded-full blur-[120px] pointer-events-none" />
          <div className="relative max-w-[1400px] mx-auto px-6 py-12 lg:py-16">
            <div className="flex flex-col gap-2 animate-fade-in-up">
              <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                <Greeting />, <span className="text-transparent bg-clip-text bg-gradient-to-r from-zinc-800 to-zinc-400 dark:from-zinc-400 dark:to-zinc-200">{firstName}</span>.
              </h1>
              <p className="text-gray-500 dark:text-gray-400 font-medium max-w-xl mt-2 text-sm md:text-base">
                Here's a live snapshot of your learning progress, code executions, and AI interactions. Keep pushing your limits.
              </p>
              {stats && (
                <div className="space-y-4 mt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 border border-zinc-400/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 animate-pulse inline-block" />
                      Live data · syncing with Firestore
                    </span>
                    {stats.streak > 0 && (
                      <span className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                        🔥 {stats.streak}-day streak
                      </span>
                    )}
                    <span className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border border-zinc-500/20">
                      🏆 Level {level} ({xp} XP)
                    </span>
                  </div>
                  
                  {/* Level progress bar */}
                  <div className="max-w-md bg-white/50 dark:bg-black/35 p-3.5 rounded-2xl border border-gray-200/50 dark:border-white/[0.08] shadow-sm backdrop-blur-md">
                    <div className="flex justify-between text-[10px] font-bold text-gray-500 dark:text-gray-400 mb-1 uppercase tracking-wider">
                      <span>Level {level}</span>
                      <span>{xp % 50} / 50 XP to Level {level + 1}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-zinc-800 to-zinc-400 rounded-full transition-all duration-1000"
                        style={{ width: `${((xp % 50) / 50) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-6">

          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            <KpiCard loading={statsLoading} icon={Terminal}     label="Code Executions"  value={stats?.totalRuns?.toLocaleString() ?? 0}      delta={stats && stats.totalRuns > 0 ? 12 : 0}  colorClass="bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border-zinc-500/20" />
            <KpiCard loading={statsLoading} icon={BrainCircuit} label="AI Analyses"       value={stats?.totalAnalyses?.toLocaleString() ?? 0}  delta={stats && stats.totalAnalyses > 0 ? 24 : 0} colorClass="bg-zinc-500/10 text-zinc-800 dark:text-zinc-200 border-zinc-500/20" />
            <KpiCard loading={statsLoading} icon={Code2}        label="Active Languages"  value={stats?.totalLanguages ?? 0}                   delta={0}                                          colorClass="bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 border-zinc-400/20" />
            <KpiCard loading={statsLoading} icon={Target}       label="Avg AI Score"      value={stats?.scoreCount ? `${stats.avgScore}` : '—'} delta={stats?.avgScore ? 4 : 0}                   colorClass="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" />
          </div>

          {/* Activity Chart + Language Rings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>

            {/* Bar Chart */}
            <div className="lg:col-span-8 flex flex-col rounded-3xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 p-6 backdrop-blur-xl">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-lg font-bold">Activity Overview</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Daily code executions — last 7 days</p>
                </div>
                <div className="p-2 rounded-xl bg-gray-100 dark:bg-neutral-800 text-gray-500 dark:text-gray-400">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              {statsLoading ? (
                <div className="flex items-end justify-between gap-2 h-48">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-3 flex-1">
                      <Skeleton className={`w-full`} style={{ height: `${30 + Math.random() * 50}%` } as any} />
                      <Skeleton className="w-8 h-3" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex items-end justify-between gap-2 mt-auto h-48">
                  {activityChart.map((d, i) => {
                    const isToday = i === 6;
                    return (
                      <div key={d.key} className="flex flex-col items-center gap-3 flex-1 group">
                        <div className="w-full relative flex items-end justify-center h-full rounded-lg bg-gray-50 dark:bg-neutral-900/50 overflow-hidden">
                          <div
                            className={`w-full rounded-lg transition-all duration-700 ease-out ${isToday ? 'bg-gradient-to-t from-zinc-900 to-zinc-400 group-hover:from-zinc-800 group-hover:to-zinc-300' : 'bg-gradient-to-t from-zinc-800/60 to-cyan-400/60 group-hover:from-zinc-600 group-hover:to-zinc-200'}`}
                            style={{ height: `${Math.max(d.value, d.count > 0 ? 4 : 0)}%` }}
                          />
                          {/* Tooltip */}
                          <div className="absolute top-2 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-bold py-1 px-2 rounded whitespace-nowrap">
                            {d.count} run{d.count !== 1 ? 's' : ''}
                          </div>
                        </div>
                        <span className={`text-xs font-semibold transition-colors ${isToday ? 'text-zinc-600 dark:text-zinc-300' : 'text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white'}`}>
                          {isToday ? 'Today' : d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Language Rings */}
            <div className="lg:col-span-4 rounded-3xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 p-6 backdrop-blur-xl">
              <div className="mb-6">
                <h2 className="text-lg font-bold">Language Mastery</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Based on your actual runs</p>
              </div>
              {statsLoading ? (
                <div className="flex flex-col gap-6">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4">
                      <Skeleton className="w-24 h-24 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : langRings.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center gap-3">
                  <Terminal className="w-10 h-10 text-gray-300 dark:text-neutral-700" />
                  <p className="text-sm text-gray-400 dark:text-gray-500">Run some code to see your most-used languages here.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {langRings.map((l) => (
                    <div key={l.name} className="flex items-center gap-4">
                      <RadialProgress percentage={l.percentage} color={l.color} icon={Code2} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-base">{l.name}</span>
                          <span className="text-sm font-semibold text-gray-500">{l.percentage}%</span>
                        </div>
                        <p className="text-xs text-gray-400">{l.runs} successful run{l.runs !== 1 ? 's' : ''}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Activity Heatmap Calendar */}
          {stats && (
            <div className="animate-fade-in-up" style={{ animationDelay: '0.25s' }}>
              <ActivityHeatmap dailyActivity={stats.dailyActivity || {}} />
            </div>
          )}

          {/* Quick Launch + Activity Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>

            {/* Quick Launch */}
            <div className="lg:col-span-8">
              <div className="mb-4">
                <h2 className="text-lg font-bold">Quick Launch</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Access your favorite tools instantly</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {quickLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="group relative overflow-hidden rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114]/80 p-5 hover:-translate-y-1 transition-all duration-300 shadow-sm hover:shadow-xl dark:shadow-none dark:hover:shadow-blue-500/10"
                    >
                      <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 bg-gradient-to-br ${link.gradient} transition-opacity duration-300`} />
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${link.gradient} flex items-center justify-center mb-4 shadow-lg`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <h3 className="font-bold text-gray-900 dark:text-white mb-1 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-gray-900 group-hover:to-gray-600 dark:group-hover:from-white dark:group-hover:to-gray-400 transition-all">
                        {link.label}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{link.desc}</p>
                      <div className="absolute top-5 right-5 w-8 h-8 rounded-full border border-gray-100 dark:border-neutral-800 flex items-center justify-center opacity-0 group-hover:opacity-100 translate-x-2 group-hover:translate-x-0 transition-all duration-300">
                        <ArrowRight className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Live Activity Feed */}
            <div className="lg:col-span-4 rounded-3xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 p-6 backdrop-blur-xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold">Activity Feed</h2>
                <span className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-zinc-500/10 text-zinc-700 dark:text-zinc-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 animate-pulse" /> Live
                </span>
              </div>

              {events.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-center gap-3">
                  <Zap className="w-10 h-10 text-gray-300 dark:text-neutral-700" />
                  <p className="text-sm text-gray-400 dark:text-gray-500">No activity yet. Run some code or use a tool to get started!</p>
                </div>
              ) : (
                <div className="relative border-l border-gray-100 dark:border-neutral-800 ml-3 space-y-6">
                  {events.map((item) => {
                    const style = EVENT_STYLE[item.type] || EVENT_STYLE.run;
                    const Icon = style.icon;
                    return (
                      <div key={item.id} className="relative pl-6 animate-fade-in">
                        <div className={`absolute -left-[11px] top-1 w-[22px] h-[22px] rounded-full border-4 border-white dark:border-[#0a0a0a] ${style.color.split(' ')[0]} flex items-center justify-center`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${style.color.split(' ')[1].replace('text-', 'bg-')}`} />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white">{item.label}</p>
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <Clock className="w-3 h-3" />
                            {eventTimeLabel(item.timestamp)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Achievements */}
          <div className="rounded-3xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/40 p-6 backdrop-blur-xl animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold">Achievements</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Auto-unlocked based on your real activity</p>
              </div>
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border border-zinc-500/20">
                {earnedCount} / {achievements.length} Unlocked
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {achievements.map((a) => (
                <TiltCard
                  key={a.id}
                  earned={a.earned}
                  className={`group relative flex flex-col items-center text-center p-4 rounded-2xl border transition-all duration-500 ${
                    a.earned
                      ? 'border-zinc-400/30 bg-zinc-400/5 dark:bg-zinc-400/10 shadow-[0_0_15px_rgba(212,212,216,0.1)]'
                      : 'border-dashed border-gray-200 dark:border-neutral-800 opacity-50'
                  }`}
                >
                  <div className="text-3xl mb-2">{a.icon}</div>
                  <h3 className={`font-bold text-sm mb-1 ${a.earned ? 'text-zinc-900 dark:text-zinc-200' : 'text-gray-700 dark:text-gray-300'}`}>
                    {a.label}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-tight">{a.desc}</p>
                  {a.earned && (
                    <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-zinc-300 flex items-center justify-center border-2 border-white dark:border-[#0a0a0a] shadow-sm animate-scale-in">
                      <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                </TiltCard>
              ))}
            </div>
          </div>

        </div>
      </div>
    </ProtectedRoute>
  );
}

'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { subscribeUserStats, type UserStats, recordQuizCompleted } from '@/lib/user-stats';
import { domains as rawDomains, type Domain } from '@/lib/domains';
import {
  getPersonalizedRoadmap,
  getConceptExplanation,
  generateConstellationQuiz,
  generateProjectStarter,
} from '@/app/actions';
import {
  Code2, Smartphone, BrainCircuit, Cloud, Database,
  Sparkles, Loader2, ArrowLeft, Compass,
  CheckCircle2, ChevronRight, Wand2, Trophy,
  HelpCircle, Code, Copy, ExternalLink, Check,
  XCircle, RefreshCw, Search, ZoomIn, ZoomOut,
  Maximize2, ShieldCheck, Box, Workflow, BarChart,
  Terminal, Paintbrush, Waypoints, Layers, Lock,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import {
  doc, setDoc, updateDoc, onSnapshot, serverTimestamp,
  collection, query, where,
} from 'firebase/firestore';
import confetti from 'canvas-confetti';

type ClusterId = 'all' | 'core' | 'cloud' | 'data';

type NodeConfig = {
  slug: string;
  cluster: Exclude<ClusterId, 'all'>;
  x: number;
  y: number;
  icon: React.ComponentType<{ className?: string }>;
  prereqs: string[];
  compilerLang: string;
};

const CONSTELLATION_CONFIG: NodeConfig[] = [
  // Foundation / Core Dev cluster (left-center)
  { slug: 'data-structures-algorithms', cluster: 'core',  x: 150, y: 310, icon: Workflow,     prereqs: [], compilerLang: 'python' },
  { slug: 'web-development',            cluster: 'core',  x: 330, y: 175, icon: Code2,        prereqs: ['data-structures-algorithms'], compilerLang: 'javascript' },
  { slug: 'ui-ux-design',               cluster: 'core',  x: 320, y: 65,  icon: Paintbrush,   prereqs: ['web-development'], compilerLang: 'javascript' },
  { slug: 'app-development',            cluster: 'core',  x: 345, y: 315, icon: Smartphone,   prereqs: ['data-structures-algorithms'], compilerLang: 'dart' },

  // Cloud & Security cluster (bottom-middle to right)
  { slug: 'linux',                      cluster: 'cloud', x: 340, y: 465, icon: Terminal,     prereqs: ['data-structures-algorithms'], compilerLang: 'bash' },
  { slug: 'cloud-devops',               cluster: 'cloud', x: 560, y: 430, icon: Cloud,        prereqs: ['linux', 'web-development'], compilerLang: 'go' },
  { slug: 'kubernetes',                 cluster: 'cloud', x: 780, y: 470, icon: Box,          prereqs: ['cloud-devops'], compilerLang: 'bash' },
  { slug: 'cybersecurity',              cluster: 'cloud', x: 575, y: 525, icon: ShieldCheck,  prereqs: ['linux'], compilerLang: 'python' },

  // Data & AI cluster (top-middle to far-right)
  { slug: 'data-analytics',             cluster: 'data',  x: 545, y: 170, icon: BarChart,     prereqs: ['data-structures-algorithms'], compilerLang: 'python' },
  { slug: 'data-engineering',           cluster: 'data',  x: 560, y: 295, icon: Database,     prereqs: ['data-structures-algorithms', 'linux'], compilerLang: 'python' },
  { slug: 'machine-learning',           cluster: 'data',  x: 760, y: 225, icon: BrainCircuit, prereqs: ['data-analytics', 'data-engineering'], compilerLang: 'python' },
  { slug: 'generative-ai',              cluster: 'data',  x: 945, y: 165, icon: Sparkles,     prereqs: ['machine-learning'], compilerLang: 'python' },
  { slug: 'llms',                       cluster: 'data',  x: 955, y: 315, icon: Waypoints,    prereqs: ['machine-learning'], compilerLang: 'python' },
];

const CLUSTER_META: Record<ClusterId, { label: string; color: string }> = {
  all:   { label: 'All Paths',        color: 'text-zinc-800 dark:text-zinc-300' },
  core:  { label: 'Core Dev',         color: 'text-zinc-800 dark:text-zinc-300' },
  cloud: { label: 'Cloud & Security', color: 'text-zinc-700 dark:text-zinc-300' },
  data:  { label: 'Data & AI',        color: 'text-zinc-700 dark:text-zinc-300' },
};

const CLUSTER_STROKE: Record<Exclude<ClusterId, 'all'>, string> = {
  core:  '#a1a1aa',
  cloud: '#a1a1aa',
  data:  '#e4e4e7',
};

const VIEW_W = 1120;
const VIEW_H = 610;

interface GraphNode {
  id: string;
  name: string;
  slug: string;
  description: string;
  cluster: Exclude<ClusterId, 'all'>;
  domain: Domain;
  icon: React.ComponentType<{ className?: string }>;
  prereqs: string[];
  compilerLang: string;
  status: 'locked' | 'active' | 'completed';
}

interface GraphLink {
  source: string;
  target: string;
}

interface StarParticle {
  x: number;
  y: number;
  r: number;
  opacity: number;
  dur: number;
  delay: number;
}

export default function ExploreConstellationPage() {
  const { user } = useAuth();
  const uid = user?.uid;
  const { toast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [roadmapsProgress, setRoadmapsProgress] = useState<Record<string, { completed: number; total: number }>>({});
  const [domainProgressMap, setDomainProgressMap] = useState<Record<string, { quizPassed?: boolean; completedSteps?: string[] }>>({});

  // Custom dragged node positions (never overwritten by Firestore refreshes)
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>(() =>
    Object.fromEntries(CONSTELLATION_CONFIG.map((c) => [c.slug, { x: c.x, y: c.y }]))
  );

  // Canvas viewport state
  const svgRef = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeCluster, setActiveCluster] = useState<ClusterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const draggedNodeSlug = useRef<string | null>(null);
  const pointerDownPos = useRef({ x: 0, y: 0 });
  const dragMovedRef = useRef(false);

  // Selected node & drawer state
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'roadmap' | 'quiz' | 'projects'>('overview');

  // Static deterministic starfield (computed once — no 60fps jitter)
  const [stars, setStars] = useState<StarParticle[]>([]);

  // Saved roadmap checklist for selected node
  const [savedRoadmap, setSavedRoadmap] = useState<any>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [savingRoadmap, setSavingRoadmap] = useState(false);

  // AI drawer states
  const [interests, setInterests] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [roadmapResult, setRoadmapResult] = useState<any>(null);
  const [explainingConcept, setExplainingConcept] = useState(false);
  const [explanationResult, setExplanationResult] = useState<any>(null);

  // Quiz states
  const [quiz, setQuiz] = useState<any>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Project Starter states
  const [projectStarter, setProjectStarter] = useState<any>(null);
  const [projectLoading, setProjectLoading] = useState(false);
  const [selectedProjectFileIdx, setSelectedProjectFileIdx] = useState(0);
  const [copiedFileIdx, setCopiedFileIdx] = useState<number | null>(null);

  // Generate starfield once on client mount
  useEffect(() => {
    const arr: StarParticle[] = [];
    for (let i = 0; i < 85; i++) {
      arr.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * VIEW_H,
        r: Math.random() * 1.6 + 0.5,
        opacity: Math.random() * 0.55 + 0.15,
        dur: Math.round((Math.random() * 4 + 2.5) * 10) / 10,
        delay: Math.round(Math.random() * 4 * 10) / 10,
      });
    }
    setStars(arr);
  }, []);

  // Close drawer on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerOpen) setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // Subscribe to user stats
  useEffect(() => {
    if (!uid) {
      setStats(null);
      return;
    }
    return subscribeUserStats(uid, setStats);
  }, [uid]);

  // Listen to user's saved roadmaps progress (owner-scoped)
  useEffect(() => {
    if (!uid || !db) {
      setRoadmapsProgress({});
      return;
    }
    const q = query(collection(db, 'userRoadmaps'), where('uid', '==', uid));
    return onSnapshot(q, (snap) => {
      const prog: Record<string, { completed: number; total: number }> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.uid === uid && data.domain) {
          const total = data.roadmap?.steps?.length || 0;
          const completed = Object.values(data.stepsCompleted || {}).filter(Boolean).length;
          prog[data.domain] = { completed, total };
        }
      });
      setRoadmapsProgress(prog);
    });
  }, [uid]);

  // Listen to domain quiz progress
  useEffect(() => {
    if (!uid || !db) {
      setDomainProgressMap({});
      return;
    }
    return onSnapshot(collection(db, 'userProgress', uid, 'domains'), (snap) => {
      const prog: Record<string, { quizPassed?: boolean; completedSteps?: string[] }> = {};
      snap.docs.forEach((d) => {
        prog[d.id] = d.data() as any;
      });
      setDomainProgressMap(prog);
    });
  }, [uid]);

  // Load saved roadmap for currently selected node
  useEffect(() => {
    if (!uid || !selectedSlug || !db) {
      setSavedRoadmap(null);
      setCompletedSteps({});
      return;
    }
    const docRef = doc(db, 'userRoadmaps', `${uid}_${selectedSlug}`);
    return onSnapshot(docRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setSavedRoadmap(data.roadmap);
        setCompletedSteps(data.stepsCompleted || {});
      } else {
        setSavedRoadmap(null);
        setCompletedSteps({});
      }
    });
  }, [selectedSlug, uid]);

  // Build graph links from prereqs
  const links: GraphLink[] = useMemo(() => {
    const out: GraphLink[] = [];
    CONSTELLATION_CONFIG.forEach((cfg) => {
      cfg.prereqs.forEach((p) => out.push({ source: p, target: cfg.slug }));
    });
    return out;
  }, []);

  // Build node list with real domain data + dynamic status
  const nodes: GraphNode[] = useMemo(() => {
    const domainBySlug = new Map(rawDomains.map((d) => [d.slug, d]));
    const langCounts = stats?.langCounts || {};
    const runCount = stats?.totalRuns || 0;

    const hasCompletedSlug = (slug: string): boolean => {
      if (!uid) return false;
      if (domainProgressMap[slug]?.quizPassed) return true;
      if ((roadmapsProgress[slug]?.completed ?? 0) > 0) return true;
      switch (slug) {
        case 'data-structures-algorithms':
          return runCount > 0 || (stats?.totalQuizzesPassed || 0) > 0;
        case 'web-development':
          return (langCounts['javascript'] || langCounts['typescript'] || 0) > 0;
        case 'app-development':
          return (langCounts['dart'] || langCounts['swift'] || langCounts['kotlin'] || 0) > 0;
        case 'linux':
          return (langCounts['bash'] || 0) > 0;
        case 'cloud-devops':
          return (langCounts['go'] || langCounts['rust'] || 0) > 0;
        case 'data-analytics':
        case 'machine-learning':
          return (langCounts['python'] || langCounts['r'] || 0) > 0;
        default:
          return false;
      }
    };

    const completedSet = new Set(CONSTELLATION_CONFIG.filter((c) => hasCompletedSlug(c.slug)).map((c) => c.slug));

    return CONSTELLATION_CONFIG.map((cfg) => {
      const domain = domainBySlug.get(cfg.slug)!;
      const done = completedSet.has(cfg.slug);
      const prereqsMet = cfg.prereqs.length === 0 || cfg.prereqs.some((p) => completedSet.has(p));
      let status: 'locked' | 'active' | 'completed' = 'active';
      if (!uid) {
        status = 'active'; // Guests can freely inspect every constellation node
      } else if (done) {
        status = 'completed';
      } else if (prereqsMet) {
        status = 'active';
      } else {
        status = 'locked';
      }
      return {
        id: cfg.slug,
        name: domain.name,
        slug: cfg.slug,
        description: domain.description,
        cluster: cfg.cluster,
        domain,
        icon: cfg.icon,
        prereqs: cfg.prereqs,
        compilerLang: cfg.compilerLang,
        status,
      };
    });
  }, [stats, roadmapsProgress, domainProgressMap, uid]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.slug === selectedSlug) ?? null,
    [nodes, selectedSlug]
  );

  const hoveredNode = useMemo(
    () => nodes.find((n) => n.slug === hoveredId) ?? null,
    [nodes, hoveredId]
  );

  const completedCount = nodes.filter((n) => n.status === 'completed').length;
  const activeCount = nodes.filter((n) => n.status === 'active').length;
  const lockedCount = nodes.filter((n) => n.status === 'locked').length;
  const overallPercent = nodes.length ? Math.round((completedCount / nodes.length) * 100) : 0;

  const qLower = searchQuery.trim().toLowerCase();
  const isNodeMatched = useCallback(
    (node: GraphNode) => {
      const clusterOk = activeCluster === 'all' || node.cluster === activeCluster;
      const searchOk =
        !qLower ||
        node.name.toLowerCase().includes(qLower) ||
        node.description.toLowerCase().includes(qLower) ||
        node.slug.includes(qLower);
      return clusterOk && searchOk;
    },
    [activeCluster, qLower]
  );

  const openNodeDrawer = useCallback((slug: string) => {
    setSelectedSlug(slug);
    setDrawerOpen(true);
    setDrawerTab('overview');
    setRoadmapResult(null);
    setExplanationResult(null);
    setQuiz(null);
    setProjectStarter(null);
    setCurrentQuestionIdx(0);
    setSelectedQuizAnswer(null);
    setQuizScore(0);
    setQuizFinished(false);
    setSelectedProjectFileIdx(0);
    setCopiedFileIdx(null);
  }, []);

  // Convert client pointer to SVG viewBox coordinates
  const clientToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = VIEW_W / rect.width;
    const scaleY = VIEW_H / rect.height;
    const vx = (clientX - rect.left) * scaleX;
    const vy = (clientY - rect.top) * scaleY;
    return {
      x: (vx - pan.x) / zoom,
      y: (vy - pan.y) / zoom,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
    dragMovedRef.current = false;
    const pt = clientToWorld(e.clientX, e.clientY);

    const hit = nodes.find((n) => {
      const pos = positions[n.slug];
      return pos && Math.hypot(pos.x - pt.x, pos.y - pt.y) < 38;
    });

    if (hit) {
      draggedNodeSlug.current = hit.slug;
    } else {
      setIsDraggingCanvas(true);
      dragStart.current = { x: e.clientX, y: e.clientY };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const distMoved = Math.hypot(
      e.clientX - pointerDownPos.current.x,
      e.clientY - pointerDownPos.current.y
    );
    if (distMoved > 6) dragMovedRef.current = true;

    if (draggedNodeSlug.current) {
      const pt = clientToWorld(e.clientX, e.clientY);
      const slug = draggedNodeSlug.current;
      setPositions((prev) => ({
        ...prev,
        [slug]: {
          x: Math.max(55, Math.min(VIEW_W - 55, pt.x)),
          y: Math.max(50, Math.min(VIEW_H - 65, pt.y)),
        },
      }));
    } else if (isDraggingCanvas && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const dx = (e.clientX - dragStart.current.x) * (VIEW_W / rect.width);
      const dy = (e.clientY - dragStart.current.y) * (VIEW_H / rect.height);
      dragStart.current = { x: e.clientX, y: e.clientY };
      setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    }
  };

  const handlePointerUp = () => {
    const slug = draggedNodeSlug.current;
    if (slug && !dragMovedRef.current) {
      openNodeDrawer(slug);
    }
    draggedNodeSlug.current = null;
    setIsDraggingCanvas(false);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => Math.max(0.65, Math.min(2.0, Number((z + delta).toFixed(2)))));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleResetLayout = () => {
    setPositions(Object.fromEntries(CONSTELLATION_CONFIG.map((c) => [c.slug, { x: c.x, y: c.y }])));
    handleResetView();
    toast({ title: 'Layout reset', description: 'Constellation nodes restored to default star map.' });
  };

  // Focus & zoom to a searched node
  const focusNode = (slug: string) => {
    const pos = positions[slug];
    if (!pos) return;
    const z = 1.25;
    setZoom(z);
    setPan({ x: VIEW_W / 2 - pos.x * z, y: VIEW_H / 2 - pos.y * z });
    setHoveredId(slug);
  };

  // AI & Firestore actions
  const handleSaveRoadmap = async () => {
    if (!uid || !selectedNode || !roadmapResult || !db) return;
    setSavingRoadmap(true);
    try {
      await setDoc(doc(db, 'userRoadmaps', `${uid}_${selectedNode.slug}`), {
        uid,
        domain: selectedNode.slug,
        title: selectedNode.name,
        roadmap: roadmapResult,
        stepsCompleted: {},
        updatedAt: serverTimestamp(),
      });
      setSavedRoadmap(roadmapResult);
      setCompletedSteps({});
      toast({ title: 'Roadmap saved', description: 'Added to your constellation progress tracker.' });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to save roadmap.', variant: 'destructive' });
    } finally {
      setSavingRoadmap(false);
    }
  };

  const handleToggleStep = async (stepIdx: number) => {
    if (!uid || !selectedNode || !db || !savedRoadmap) return;
    const next = { ...completedSteps, [stepIdx]: !completedSteps[stepIdx] };
    setCompletedSteps(next);
    try {
      await updateDoc(doc(db, 'userRoadmaps', `${uid}_${selectedNode.slug}`), {
        stepsCompleted: next,
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to update step.', variant: 'destructive' });
    }
  };

  const handleGenerateQuiz = async () => {
    if (!selectedNode) return;
    setQuizLoading(true);
    setQuiz(null);
    setCurrentQuestionIdx(0);
    setSelectedQuizAnswer(null);
    setQuizScore(0);
    setQuizFinished(false);
    try {
      const res = await generateConstellationQuiz(selectedNode.name);
      if (res.error) {
        toast({ title: 'Failed to generate quiz', description: res.error, variant: 'destructive' });
      } else if (res.data) {
        setQuiz(res.data);
      }
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Quiz generation failed.', variant: 'destructive' });
    } finally {
      setQuizLoading(false);
    }
  };

  const handleAnswerQuiz = (optionIdx: number) => {
    if (!quiz || selectedQuizAnswer !== null) return;
    setSelectedQuizAnswer(optionIdx);
    const q = quiz.questions[currentQuestionIdx];
    if (optionIdx === q.correctAnswerIdx) setQuizScore((s) => s + 1);
  };

  const handleNextQuizQuestion = async () => {
    if (!quiz) return;
    setSelectedQuizAnswer(null);
    if (currentQuestionIdx < quiz.questions.length - 1) {
      setCurrentQuestionIdx((c) => c + 1);
    } else {
      setQuizFinished(true);
      if (quizScore === 3) {
        confetti({
          particleCount: 150,
          spread: 85,
          origin: { y: 0.6 },
          colors: ['#a1a1aa', '#52525b', '#a1a1aa', '#d4d4d8'],
        });
        if (uid && selectedNode) await recordQuizCompleted(uid, selectedNode.name);
        toast({ title: 'Perfect score! +50 XP', description: `Passed the quiz on ${selectedNode?.name || ''}.` });
      }
    }
  };

  const handleGenerateProjectStarter = async () => {
    if (!selectedNode) return;
    setProjectLoading(true);
    setProjectStarter(null);
    setSelectedProjectFileIdx(0);
    setCopiedFileIdx(null);
    try {
      const res = await generateProjectStarter(selectedNode.name, experienceLevel);
      if (res.error) {
        toast({ title: 'Generation failed', description: res.error, variant: 'destructive' });
      } else if (res.data) {
        setProjectStarter(res.data);
      }
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to generate starter.', variant: 'destructive' });
    } finally {
      setProjectLoading(false);
    }
  };

  const handleWarpToCompiler = (presetCode: string) => {
    if (!selectedNode) return;
    localStorage.setItem('compiler_preset_code', presetCode);
    localStorage.setItem('compiler_preset_lang', selectedNode.compilerLang);
    window.location.href = '/compiler?preset=true';
  };

  const handleGenerateRoadmap = async () => {
    if (!selectedNode) return;
    if (!uid) {
      toast({ title: 'Sign in required', description: 'Sign in to generate personalized AI roadmaps.', variant: 'destructive' });
      return;
    }
    setGeneratingRoadmap(true);
    setRoadmapResult(null);
    try {
      const res = await getPersonalizedRoadmap({
        domain: selectedNode.name,
        interests: interests || 'general concepts',
        experienceLevel,
      });
      if (res.error) toast({ title: 'Generation failed', description: res.error, variant: 'destructive' });
      else if (res.data) setRoadmapResult(res.data);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Roadmap generation failed.', variant: 'destructive' });
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  const handleExplainConcept = async () => {
    if (!selectedNode) return;
    if (!uid) {
      toast({ title: 'Sign in required', description: 'Sign in to use the AI Concept Explainer.', variant: 'destructive' });
      return;
    }
    setExplainingConcept(true);
    setExplanationResult(null);
    try {
      const res = await getConceptExplanation({ concept: selectedNode.name });
      if (res.error) toast({ title: 'Explainer failed', description: res.error, variant: 'destructive' });
      else if (res.data) setExplanationResult(res.data);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Concept explanation failed.', variant: 'destructive' });
    } finally {
      setExplainingConcept(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f8fafc] dark:bg-[#09090b] text-gray-900 dark:text-white flex flex-col relative overflow-hidden">
      {/* Subtle ambient glows matching Devly teal/cyan palette */}
      <div className="absolute top-16 left-1/5 w-[420px] h-[420px] bg-zinc-400 dark:bg-zinc-300/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-12 right-1/5 w-[380px] h-[380px] bg-zinc-500/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Top Toolbar */}
      <header className="px-4 sm:px-6 py-4 border-b border-gray-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#0c0c0f]/80 backdrop-blur-md z-10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-zinc-400 dark:bg-zinc-300/10 border border-zinc-500/20 text-zinc-800 dark:text-zinc-300">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold font-headline tracking-tight flex items-center gap-2">
                Explore Constellation
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border border-zinc-500/20">
                  {nodes.length} domains
                </span>
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Click any star to inspect resources, roadmaps & quizzes · Drag nodes or pan canvas · Scroll to zoom
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick jump to Databases Hub */}
            <Link
              href="/databases"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] hover:border-zinc-500/40 transition-colors"
            >
              <Database className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300" />
              Databases Hub
            </Link>
            {/* Progress pill */}
            {uid && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border border-zinc-400/20 bg-zinc-400/10 text-zinc-900 dark:text-zinc-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {completedCount}/{nodes.length} · {overallPercent}%
              </div>
            )}
            {/* Zoom / Fit / Reset controls */}
            <div className="inline-flex items-center rounded-lg border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] p-0.5">
              <button
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors"
                title="Zoom out"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleResetView}
                className="px-2 py-1 text-[11px] font-mono font-semibold hover:bg-gray-100 dark:hover:bg-white/[0.06] rounded transition-colors"
                title="Reset zoom & pan"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors"
                title="Zoom in"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleResetLayout}
                className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors"
                title="Reset node positions"
                aria-label="Reset node positions"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by cluster">
            {(['all', 'core', 'cloud', 'data'] as ClusterId[]).map((cid) => {
              const active = activeCluster === cid;
              const count = cid === 'all' ? nodes.length : nodes.filter((n) => n.cluster === cid).length;
              return (
                <button
                  key={cid}
                  onClick={() => setActiveCluster(cid)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                      : 'bg-white dark:bg-[#111114] border-gray-200 dark:border-white/[0.08] text-gray-600 dark:text-gray-300 hover:border-zinc-500/40'
                  }`}
                >
                  {CLUSTER_META[cid].label} <span className="opacity-70 ml-1">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && qLower) {
                  const first = nodes.find((n) => isNodeMatched(n));
                  if (first) focusNode(first.slug);
                }
              }}
              placeholder="Search domains (e.g. AI, Linux)..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] focus:outline-none focus:ring-1 focus:ring-zinc-400"
            />
          </div>
        </div>
      </header>

      {/* Interactive Constellation Canvas */}
      <div className="flex-1 relative select-none min-h-[540px]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          style={{ minHeight: 'calc(100vh - 205px)' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        >
          <defs>
            <style>{`
              @keyframes devly-twinkle {
                0%, 100% { opacity: 0.12; }
                50% { opacity: 0.72; }
              }
            `}</style>
            <filter id="blue-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="link-grad-active" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a1a1aa" />
              <stop offset="100%" stopColor="#e4e4e7" />
            </linearGradient>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Subtle starfield (theme-aware) */}
            {stars.map((s, i) => (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r={s.r}
                className="fill-slate-400/40 dark:fill-white pointer-events-none"
                style={{
                  opacity: s.opacity,
                  animation: `devly-twinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
                }}
              />
            ))}

            {/* Subtle cluster labels */}
            <text x="150" y="96" className="fill-sky-600/50 dark:fill-sky-400/45 text-[11px] font-bold uppercase tracking-[0.22em] pointer-events-none">
              Core Dev
            </text>
            <text x="530" y="600" textAnchor="middle" className="fill-cyan-600/50 dark:fill-cyan-400/45 text-[11px] font-bold uppercase tracking-[0.22em] pointer-events-none">
              Cloud &amp; Security
            </text>
            <text x="860" y="96" textAnchor="middle" className="fill-blue-600/50 dark:fill-blue-400/45 text-[11px] font-bold uppercase tracking-[0.22em] pointer-events-none">
              Data &amp; AI
            </text>

            {/* Constellation edges */}
            {links.map((link, idx) => {
              const s = nodes.find((n) => n.slug === link.source);
              const t = nodes.find((n) => n.slug === link.target);
              const sp = positions[link.source];
              const tp = positions[link.target];
              if (!s || !t || !sp || !tp) return null;

              const connectedToHover =
                hoveredId !== null && (link.source === hoveredId || link.target === hoveredId);
              const bothMatched = isNodeMatched(s) && isNodeMatched(t);
              const isCompleted = s.status === 'completed' && t.status !== 'locked';
              const stroke = isCompleted
                ? 'url(#link-grad-active)'
                : connectedToHover
                  ? '#a1a1aa'
                  : '#64748b';
              const opacity = !bothMatched
                ? 0.08
                : hoveredId
                  ? connectedToHover ? 0.95 : 0.14
                  : isCompleted ? 0.85 : 0.35;

              return (
                <line
                  key={idx}
                  x1={sp.x}
                  y1={sp.y}
                  x2={tp.x}
                  y2={tp.y}
                  stroke={stroke}
                  strokeWidth={connectedToHover ? 3.2 : isCompleted ? 3 : 1.7}
                  strokeDasharray={isCompleted || connectedToHover ? undefined : '5,6'}
                  style={{ opacity, transition: 'opacity 180ms ease, stroke-width 180ms ease' }}
                />
              );
            })}

            {/* Constellation nodes */}
            {nodes.map((node) => {
              const pos = positions[node.slug];
              if (!pos) return null;
              const Icon = node.icon;
              const matched = isNodeMatched(node);
              const isSelected = selectedSlug === node.slug && drawerOpen;
              const isHovered = hoveredId === node.slug;
              const clusterColor = CLUSTER_STROKE[node.cluster];

              const progressInfo = roadmapsProgress[node.slug];
              const progressPct =
                progressInfo && progressInfo.total > 0
                  ? Math.round((progressInfo.completed / progressInfo.total) * 100)
                  : 0;

              const isNeighbor =
                hoveredNode !== null &&
                (hoveredNode.prereqs.includes(node.slug) || node.prereqs.includes(hoveredNode.slug));
              const dim = !matched || (hoveredId !== null && !isHovered && !isNeighbor);

              const strokeColor = isSelected
                ? '#52525b'
                : node.status === 'completed'
                  ? '#d4d4d8'
                  : node.status === 'locked'
                    ? '#475569'
                    : clusterColor;

              return (
                <g
                  key={node.slug}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onPointerEnter={() => setHoveredId(node.slug)}
                  onPointerLeave={() => setHoveredId((prev) => (prev === node.slug ? null : prev))}
                  style={{
                    cursor: 'pointer',
                    opacity: dim ? 0.25 : 1,
                    transition: 'opacity 180ms ease',
                  }}
                >
                  {/* Soft glow ring for active / completed / hovered */}
                  {(isHovered || isSelected || node.status === 'completed') && (
                    <circle
                      r={isHovered || isSelected ? 40 : 35}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity={isHovered || isSelected ? 0.45 : 0.22}
                      strokeWidth={isHovered || isSelected ? 7 : 5}
                      filter="url(#blue-glow)"
                    />
                  )}

                  {/* Node body (theme-aware fill) */}
                  <circle
                    r="30"
                    className="fill-white dark:fill-[#111114]"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 3.5 : isHovered ? 3 : 2}
                  />

                  {/* Roadmap checklist progress arc */}
                  {progressPct > 0 && (
                    <circle
                      r="35"
                      fill="none"
                      stroke="#a1a1aa"
                      strokeWidth="3"
                      strokeDasharray="219.9"
                      strokeDashoffset={219.9 - (progressPct / 100) * 219.9}
                      strokeLinecap="round"
                      transform="rotate(-90)"
                    />
                  )}

                  {/* Icon */}
                  <g transform="translate(-11, -11)" className="pointer-events-none">
                    {node.status === 'locked' ? (
                      <Lock className="h-[22px] w-[22px] text-slate-400 dark:text-slate-600" />
                    ) : (
                      <Icon
                        className={`h-[22px] w-[22px] ${
                          node.status === 'completed'
                            ? 'text-zinc-400'
                            : node.cluster === 'cloud'
                              ? 'text-zinc-400'
                              : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      />
                    )}
                  </g>

                  {/* Node label */}
                  <text
                    y="47"
                    textAnchor="middle"
                    className="text-[11px] font-bold pointer-events-none fill-slate-800 dark:fill-zinc-100 select-none"
                  >
                    {node.name.length > 18 ? node.name.replace('Data Structures & Algorithms', 'DSA') : node.name}
                  </text>
                  <text
                    y="59"
                    textAnchor="middle"
                    className="text-[8.5px] font-semibold uppercase tracking-widest pointer-events-none fill-slate-500 dark:fill-zinc-500 select-none"
                  >
                    {progressPct > 0 ? `${progressPct}% done` : node.status}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Bottom-left Legend & Hover Preview Card */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-3">
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#111114]/90 backdrop-blur-md text-[11px] font-medium shadow-sm">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" /> Completed ({completedCount})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-400 dark:bg-zinc-300" /> Active ({activeCount})
            </span>
            {uid && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Locked ({lockedCount})
              </span>
            )}
            <span className="hidden sm:inline text-gray-400">|</span>
            <span className="hidden sm:flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
              <Layers className="h-3 w-3 text-zinc-600 dark:text-zinc-300" /> Outer ring = saved roadmap %
            </span>
          </div>

          {hoveredNode && !drawerOpen && (
            <div className="max-w-xs px-4 py-3 rounded-xl border border-zinc-500/30 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md shadow-lg text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-gray-900 dark:text-white">{hoveredNode.name}</span>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-800 dark:text-zinc-300">
                  {CLUSTER_META[hoveredNode.cluster].label}
                </span>
              </div>
              <p className="text-gray-500 dark:text-gray-400 leading-snug line-clamp-2">{hoveredNode.description}</p>
              <p className="text-[10px] text-zinc-800 dark:text-zinc-300 font-semibold pt-0.5">
                Click to inspect roadmap, resources & quiz →
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Slide-over Side Drawer */}
      <div
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white dark:bg-[#0c0c0f] border-l border-gray-200 dark:border-white/[0.08] shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {selectedNode && (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Drawer Header */}
            <div className="p-5 border-b border-gray-200 dark:border-white/[0.08] flex items-center gap-3 bg-gray-50/70 dark:bg-[#111114]">
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg bg-white dark:bg-[#18181b] border border-gray-200 dark:border-white/[0.08] text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
                aria-label="Close drawer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold text-zinc-800 dark:text-zinc-300 font-mono uppercase tracking-widest">
                  {CLUSTER_META[selectedNode.cluster].label} Node
                </span>
                <h2 className="text-lg font-bold font-headline truncate">{selectedNode.name}</h2>
              </div>
              <Link
                href={`/domain/${selectedNode.slug}`}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-zinc-500/30 bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200 hover:bg-zinc-400 dark:bg-zinc-300/20 transition-colors"
              >
                Full Guide <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-gray-200 dark:border-white/[0.08] bg-gray-50/40 dark:bg-[#09090b]/40">
              {[
                { id: 'overview', label: 'Overview', icon: HelpCircle },
                { id: 'roadmap',  label: 'Roadmap',  icon: Sparkles },
                { id: 'quiz',     label: 'Quiz',     icon: Trophy },
                { id: 'projects', label: 'Projects', icon: Code },
              ].map((t) => {
                const Icon = t.icon;
                const active = drawerTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setDrawerTab(t.id as any)}
                    className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors ${
                      active
                        ? 'border-zinc-500 text-zinc-800 dark:text-zinc-300 bg-zinc-400 dark:bg-zinc-300/5'
                        : 'border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* OVERVIEW TAB (Rich offline-friendly content!) */}
              {drawerTab === 'overview' && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#111114] border border-gray-200 dark:border-white/[0.08] space-y-3">
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{selectedNode.description}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                        selectedNode.status === 'completed'
                          ? 'bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 border-zinc-400/20'
                          : selectedNode.status === 'locked'
                            ? 'bg-slate-500/10 text-slate-500 border-slate-500/20'
                            : 'bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 border-zinc-500/20'
                      }`}>
                        <CheckCircle2 className="h-3 w-3" /> {selectedNode.status.toUpperCase()}
                      </span>
                      {selectedNode.prereqs.length > 0 && (
                        <span className="text-gray-500 dark:text-gray-400">
                          Prereq: {selectedNode.prereqs.map((p) => nodes.find((n) => n.slug === p)?.name || p).join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Built-in Roadmap Snapshot */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Core Learning Path</h3>
                    <div className="space-y-2">
                      {selectedNode.domain.roadmap.map((step, i) => (
                        <div key={i} className="p-3 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] flex gap-3">
                          <span className="h-5 w-5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <div>
                            <p className="text-xs font-bold">{step.title}</p>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400">{step.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Curated Resources */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Top Resources</h3>
                    <div className="grid gap-1.5">
                      {selectedNode.domain.resources.map((res, i) => (
                        <a
                          key={i}
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between px-3 py-2 rounded-xl border border-gray-200 dark:border-white/[0.08] hover:border-zinc-500/40 bg-white dark:bg-[#111114] text-xs transition-colors"
                        >
                          <span className="font-semibold">{res.title}</span>
                          <span className="text-[10px] text-zinc-800 dark:text-zinc-300 inline-flex items-center gap-1">
                            {res.type} <ExternalLink className="h-3 w-3" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>

                  {/* Tools */}
                  {selectedNode.domain.tools?.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Essential Tools</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedNode.domain.tools.map((tool, i) => (
                          <span
                            key={i}
                            title={tool.description}
                            className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-gray-200 dark:border-white/[0.08] bg-gray-50 dark:bg-[#111114]"
                          >
                            {tool.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* AI Concept Explainer */}
                  <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                      <Wand2 className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                      <span>AI Concept Explainer</span>
                    </div>
                    <button
                      onClick={handleExplainConcept}
                      disabled={explainingConcept}
                      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
                    >
                      {explainingConcept ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                      {explainingConcept ? 'Explaining...' : `Explain ${selectedNode.name}`}
                    </button>

                    {explanationResult && (
                      <div className="p-4 rounded-xl border border-zinc-500/20 bg-zinc-400 dark:bg-zinc-300/5 space-y-2.5 text-xs leading-relaxed">
                        <p><strong className="text-zinc-800 dark:text-zinc-300">Overview:</strong> {explanationResult.overview}</p>
                        <p><strong className="text-zinc-800 dark:text-zinc-300">Analogy:</strong> {explanationResult.analogy}</p>
                        {explanationResult.keyPoints?.map((pt: any, i: number) => (
                          <p key={i} className="text-gray-600 dark:text-gray-300">
                            <span className="text-zinc-600 dark:text-zinc-300 font-bold mr-1">•</span>
                            <strong>{pt.point}:</strong> {pt.detail}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ROADMAP TAB */}
              {drawerTab === 'roadmap' && (
                <div className="space-y-5">
                  {savedRoadmap ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/[0.08] pb-3">
                        <div>
                          <h4 className="text-sm font-bold">Saved Roadmap Checklist</h4>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">Check off milestones to update your constellation ring</p>
                        </div>
                        <button
                          onClick={async () => {
                            if (!db || !uid) return;
                            if (confirm('Clear this saved learning path?')) {
                              await setDoc(doc(db, 'userRoadmaps', `${uid}_${selectedNode.slug}`), {
                                uid,
                                domain: selectedNode.slug,
                                roadmap: null,
                                stepsCompleted: {},
                              });
                              setSavedRoadmap(null);
                              setCompletedSteps({});
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-red-500 hover:text-red-400 font-semibold"
                        >
                          <RefreshCw className="h-3 w-3" /> Clear
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {savedRoadmap.steps?.map((step: any, idx: number) => {
                          const done = !!completedSteps[idx];
                          return (
                            <div
                              key={idx}
                              className={`p-3.5 rounded-xl border transition-colors ${
                                done
                                  ? 'bg-zinc-400/5 border-zinc-400/25'
                                  : 'bg-gray-50 dark:bg-[#111114] border-gray-200 dark:border-white/[0.08]'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <button
                                  onClick={() => handleToggleStep(idx)}
                                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                    done
                                      ? 'bg-zinc-300 border-zinc-400 text-white'
                                      : 'border-gray-300 dark:border-white/20 hover:border-zinc-500'
                                  }`}
                                >
                                  {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </button>
                                <div className="space-y-1 min-w-0">
                                  <p className={`text-xs font-bold ${done ? 'text-zinc-700 dark:text-zinc-200 line-through' : ''}`}>
                                    {step.title}
                                  </p>
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{step.description}</p>
                                  <button
                                    onClick={() =>
                                      handleWarpToCompiler(`// ${step.title}\n// Goal: ${step.description}\n\n`)
                                    }
                                    className="inline-flex items-center gap-1 pt-1 text-[10px] font-bold text-zinc-800 dark:text-zinc-300 hover:underline"
                                  >
                                    <ExternalLink className="h-3 w-3" /> Practice in Compiler
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Interests / Goals</label>
                        <input
                          type="text"
                          value={interests}
                          onChange={(e) => setInterests(e.target.value)}
                          placeholder="e.g. build SaaS apps, SQL tuning, NLP"
                          className="w-full px-3 py-2 rounded-xl text-xs border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114] focus:outline-none focus:ring-1 focus:ring-zinc-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Experience Level</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setExperienceLevel(lvl)}
                              className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                                experienceLevel === lvl
                                  ? 'border-zinc-500 bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300'
                                  : 'border-gray-200 dark:border-white/[0.08] text-gray-500 hover:bg-gray-50 dark:hover:bg-white/[0.04]'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={handleGenerateRoadmap}
                        disabled={generatingRoadmap}
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
                      >
                        {generatingRoadmap ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {generatingRoadmap ? 'Generating...' : 'Generate AI Roadmap'}
                      </button>

                      {roadmapResult && (
                        <div className="p-4 rounded-xl border border-zinc-500/20 bg-zinc-400 dark:bg-zinc-300/5 space-y-3 text-xs">
                          <p className="italic text-gray-600 dark:text-gray-300">“{roadmapResult.introduction}”</p>
                          <div className="space-y-2">
                            {roadmapResult.steps?.map((step: any, idx: number) => (
                              <div key={idx} className="p-3 rounded-lg bg-white/70 dark:bg-[#111114] border border-gray-200/70 dark:border-white/[0.08]">
                                <p className="font-bold text-zinc-800 dark:text-zinc-300">{idx + 1}. {step.title}</p>
                                <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">{step.description}</p>
                              </div>
                            ))}
                          </div>
                          <button
                            onClick={handleSaveRoadmap}
                            disabled={savingRoadmap}
                            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white bg-zinc-800 hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-950 dark:hover:bg-white disabled:opacity-50"
                          >
                            {savingRoadmap ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                            Save to Progress Ring
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* QUIZ TAB */}
              {drawerTab === 'quiz' && (
                <div className="space-y-5">
                  {!quiz ? (
                    <div className="flex flex-col items-center justify-center text-center p-6 border border-dashed border-gray-300 dark:border-white/[0.12] rounded-2xl space-y-3 bg-gray-50/50 dark:bg-[#111114]">
                      <div className="p-3 rounded-full bg-amber-500/10 border border-amber-500/20">
                        <Trophy className="h-6 w-6 text-amber-500" />
                      </div>
                      <h4 className="text-sm font-bold">{selectedNode.name} Quiz</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-[260px]">
                        Answer 3 multiple-choice questions correctly to earn <strong>+50 XP</strong> and mark this node completed.
                      </p>
                      <button
                        onClick={handleGenerateQuiz}
                        disabled={quizLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-50"
                      >
                        {quizLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trophy className="h-3.5 w-3.5" />}
                        {quizLoading ? 'Generating...' : 'Start AI Quiz'}
                      </button>
                    </div>
                  ) : !quizFinished ? (
                    <div className="space-y-4 text-xs">
                      <div className="flex items-center justify-between font-bold text-gray-500 uppercase tracking-wider pb-2 border-b border-gray-200 dark:border-white/[0.08]">
                        <span>Question {currentQuestionIdx + 1} of 3</span>
                        <span className="text-zinc-800 dark:text-zinc-300">Score: {quizScore}</span>
                      </div>
                      <p className="text-sm font-bold leading-relaxed">{quiz.questions[currentQuestionIdx].question}</p>
                      <div className="space-y-2">
                        {quiz.questions[currentQuestionIdx].options.map((opt: string, idx: number) => {
                          const selected = selectedQuizAnswer === idx;
                          const isCorrect = idx === quiz.questions[currentQuestionIdx].correctAnswerIdx;
                          let cls = 'border-gray-200 dark:border-white/[0.08] hover:border-zinc-500/50';
                          if (selectedQuizAnswer !== null) {
                            if (isCorrect) cls = 'border-zinc-400 bg-zinc-400/10 text-zinc-900 dark:text-zinc-200 font-bold';
                            else if (selected) cls = 'border-red-500 bg-red-500/10 text-red-600 dark:text-red-400 font-bold';
                            else cls = 'border-gray-200 dark:border-white/[0.06] opacity-50';
                          }
                          return (
                            <button
                              key={idx}
                              onClick={() => handleAnswerQuiz(idx)}
                              disabled={selectedQuizAnswer !== null}
                              className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors ${cls}`}
                            >
                              <span>{opt}</span>
                              {selectedQuizAnswer !== null && isCorrect && <CheckCircle2 className="h-4 w-4 text-zinc-400 shrink-0" />}
                              {selectedQuizAnswer !== null && selected && !isCorrect && <XCircle className="h-4 w-4 text-red-500 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {selectedQuizAnswer !== null && (
                        <>
                          <div className="p-3.5 rounded-xl border border-zinc-500/20 bg-zinc-400 dark:bg-zinc-300/5">
                            <p className="font-bold text-zinc-800 dark:text-zinc-300 text-[10px] uppercase tracking-wider mb-1">Explanation</p>
                            <p className="text-gray-600 dark:text-gray-300">{quiz.questions[currentQuestionIdx].explanation}</p>
                          </div>
                          <button
                            onClick={handleNextQuizQuestion}
                            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                          >
                            {currentQuestionIdx < 2 ? 'Next Question' : 'Finish Quiz'} <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-center p-6 rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-gray-50 dark:bg-[#111114] space-y-3">
                      <Trophy className="h-9 w-9 text-zinc-600 dark:text-zinc-300" />
                      <h3 className="text-base font-bold">Quiz Completed — {quizScore}/3</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {quizScore === 3 ? 'Perfect score! +50 XP awarded.' : 'Retake the quiz to earn +50 XP and complete this node.'}
                      </p>
                      <button
                        onClick={handleGenerateQuiz}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> New Quiz
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* PROJECTS TAB */}
              {drawerTab === 'projects' && (
                <div className="space-y-5">
                  {/* Built-in project ideas from domains.ts */}
                  {selectedNode.domain.projectIdeas?.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Curated Ideas</h3>
                      {selectedNode.domain.projectIdeas.map((idea, i) => (
                        <div key={i} className="p-3 rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-[#111114]">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold">{idea.title}</p>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300">
                              {idea.difficulty}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">{idea.description}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {!projectStarter ? (
                    <div className="flex flex-col items-center text-center p-5 border border-dashed border-gray-300 dark:border-white/[0.12] rounded-2xl space-y-3 bg-gray-50/50 dark:bg-[#111114]">
                      <Code className="h-6 w-6 text-zinc-600 dark:text-zinc-300" />
                      <h4 className="text-sm font-bold">AI Project Starter Generator</h4>
                      <div className="grid grid-cols-3 gap-1 w-full max-w-[240px]">
                        {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setExperienceLevel(lvl)}
                            className={`py-1.5 rounded-lg text-[10px] font-bold capitalize border ${
                              experienceLevel === lvl
                                ? 'border-zinc-500 bg-zinc-400 dark:bg-zinc-300/10 text-zinc-800 dark:text-zinc-300'
                                : 'border-gray-200 dark:border-white/[0.08] text-gray-500'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={handleGenerateProjectStarter}
                        disabled={projectLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-50"
                      >
                        {projectLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Code className="h-3.5 w-3.5" />}
                        {projectLoading ? 'Generating...' : 'Generate Starter Code'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div className="p-3.5 rounded-xl border border-zinc-500/20 bg-zinc-400 dark:bg-zinc-300/5">
                        <h3 className="font-bold text-zinc-800 dark:text-zinc-300 text-sm">{projectStarter.projectName}</h3>
                        <p className="text-gray-600 dark:text-gray-300 mt-1">{projectStarter.projectDescription}</p>
                      </div>
                      {projectStarter.boilerplateFiles?.length > 0 && (
                        <div className="border border-gray-200 dark:border-white/[0.08] rounded-xl overflow-hidden bg-white dark:bg-[#111114]">
                          <div className="flex border-b border-gray-200 dark:border-white/[0.08] overflow-x-auto bg-gray-50 dark:bg-[#09090b]/50">
                            {projectStarter.boilerplateFiles.map((f: any, idx: number) => (
                              <button
                                key={idx}
                                onClick={() => setSelectedProjectFileIdx(idx)}
                                className={`px-3 py-2 text-[10px] font-mono font-bold border-r border-gray-200 dark:border-white/[0.08] shrink-0 ${
                                  selectedProjectFileIdx === idx
                                    ? 'bg-white dark:bg-[#111114] text-zinc-800 dark:text-zinc-300 border-t-2 border-t-blue-500'
                                    : 'text-gray-500'
                                }`}
                              >
                                {f.filename}
                              </button>
                            ))}
                          </div>
                          <div className="p-3 space-y-2">
                            <p className="text-[11px] text-gray-500 dark:text-gray-400">
                              {projectStarter.boilerplateFiles[selectedProjectFileIdx].explanation}
                            </p>
                            <pre className="p-3 rounded-lg bg-zinc-950 text-zinc-200 font-mono text-[10.5px] leading-relaxed max-h-56 overflow-auto whitespace-pre-wrap">
                              {projectStarter.boilerplateFiles[selectedProjectFileIdx].content}
                            </pre>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2 border-t border-gray-200 dark:border-white/[0.08]">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(projectStarter.boilerplateFiles[selectedProjectFileIdx].content);
                                setCopiedFileIdx(selectedProjectFileIdx);
                                setTimeout(() => setCopiedFileIdx(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
                            >
                              {copiedFileIdx === selectedProjectFileIdx ? <Check className="h-3.5 w-3.5 text-zinc-400" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedFileIdx === selectedProjectFileIdx ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              onClick={() => handleWarpToCompiler(projectStarter.boilerplateFiles[selectedProjectFileIdx].content)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                            >
                              <ExternalLink className="h-3 w-3" /> Open in Compiler
                            </button>
                          </div>
                        </div>
                      )}
                      <button
                        onClick={() => setProjectStarter(null)}
                        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-gray-200 dark:border-white/[0.08] hover:bg-gray-50 dark:hover:bg-white/[0.04] font-bold"
                      >
                        <RefreshCw className="h-3 w-3" /> Start Over
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

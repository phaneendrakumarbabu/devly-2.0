import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Pool } from 'pg';
import { infer, modelFor } from '@/ai/helpers/inference';
import { authenticatedLearner } from '@/lib/server/learner';
import { classroom, classroomViewer } from '@/lib/server/classroom-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const connections = globalThis as typeof globalThis & { devlyPool?: Pool };
const langNames = {
  en: 'English',
  hi: 'Hindi',
  te: 'Telugu',
  ta: 'Tamil',
} as const;

const requestSchema = z.object({
  message: z.string().trim().min(1).max(1500),
  language: z.enum(['en', 'hi', 'te', 'ta']).default('en'),
  history: z
    .array(
      z.object({
        sender: z.enum(['user', 'bot']),
        text: z.string().max(1000),
      })
    )
    .max(6)
    .default([]),
  includeProctor: z.boolean().optional(),
});

const PROCTOR_INTENT_RE =
  /\b(proctor|proctoring|violation|violations|tab.?switch|fullscreen|blur|copy|paste|shortcut|flag|flagged|watch|disqualif|dq|cheat|integrity|quiz.?log|attempt|clean.?sub)\b/i;

export type ProctorSnapshot = {
  classTitle: string;
  classCount: number;
  attempts: number;
  totalViolations: number;
  disqualified: number;
  cleanSubmissions: number;
  students: {
    alias: string;
    attempts: number;
    tabSwitches: number;
    fullscreenExits: number;
    windowBlurs: number;
    copyPasteAttempts: number;
    shortcutsBlocked: number;
    disqualifiedCount: number;
    totalFlags: number;
    status: 'Clean' | 'Watch' | 'Flagged';
  }[];
  recentEvents: {
    alias: string;
    eventType: string;
    detail: string;
    violations: number;
    recordedAt: string;
  }[];
};

async function fetchProctorSnapshot(learner: string, demo: boolean): Promise<ProctorSnapshot | null> {
  const url = demo ? process.env.DEVLY_DEMO_URL : process.env.LEARNING_DATABASE_URL;
  if (!url) return null;
  try {
    const pool = (connections.devlyPool ??= new Pool({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 4000,
      statement_timeout: 5000,
    }));
    const viewer = classroomViewer(learner, demo ? 'admin' : 'student');
    const state = await classroom(pool, viewer);
    const managedRooms = state.classes.filter((c) => c.manages);
    if (!managedRooms.length) return null;

    // Default to first managed class (selected if it's managed)
    const targetRoom = managedRooms.find((c) => c.id === state.selected) ?? managedRooms[0];
    const roomState =
      targetRoom.id === state.selected
        ? state
        : await classroom(pool, viewer, targetRoom.id);

    const summary = roomState.proctorSummary ?? [];
    const events = roomState.proctorEvents ?? [];

    return {
      classTitle: targetRoom.title,
      classCount: managedRooms.length,
      attempts: summary.reduce((acc, r) => acc + r.attempts, 0),
      totalViolations: summary.reduce((acc, r) => acc + r.totalFlags, 0),
      disqualified: summary.reduce((acc, r) => acc + r.disqualifiedCount, 0),
      cleanSubmissions: events.filter(
        (e) => (e.eventType === 'completed' || e.eventType === 'auto_submit') && e.violations === 0
      ).length,
      students: summary.slice(0, 8).map((r) => ({
        alias: r.alias,
        attempts: r.attempts,
        tabSwitches: r.tabSwitches,
        fullscreenExits: r.fullscreenExits,
        windowBlurs: r.windowBlurs,
        copyPasteAttempts: r.copyPasteAttempts,
        shortcutsBlocked: r.shortcutsBlocked,
        disqualifiedCount: r.disqualifiedCount,
        totalFlags: r.totalFlags,
        status: r.disqualifiedCount > 0 || r.totalFlags >= 3 ? 'Flagged' : r.totalFlags > 0 ? 'Watch' : 'Clean',
      })),
      recentEvents: events.slice(0, 8).map((e) => ({
        alias: e.alias,
        eventType: e.eventType,
        detail: e.detail,
        violations: e.violations,
        recordedAt: e.recordedAt,
      })),
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const demo =
    process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';

  let learner: string | null = null;
  if (demo) {
    const saved = req.cookies.get('devly_learning_demo')?.value;
    learner = saved && /^[a-f0-9-]{36}$/.test(saved) ? 'demo:' + saved : 'demo:tech-bot';
  } else {
    learner = await authenticatedLearner(req);
  }
  if (!learner) {
    return NextResponse.json({ error: 'Please sign in to chat with Techie.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a shorter message (max 1500 chars).' }, { status: 400 });
  }

  const { message, language, history, includeProctor } = parsed.data;
  const wantsProctor = Boolean(includeProctor) || PROCTOR_INTENT_RE.test(message);
  const proctorSnapshot = wantsProctor ? await fetchProctorSnapshot(learner, demo) : null;

  const selectedModel = modelFor('general');
  const start = Date.now();

  const devlyKnowledge = [
    'You are Techie, the local-first AI assistant built into Devly.',
    `Always reply in ${langNames[language]} in clear, friendly, concise plain text (no markdown tables, under 160 words).`,
    'Answer any programming, AI, technology, interview, or Devly platform question accurately.',
    'Devly features: Adaptive Python Practice (8 topics, 84 items), Hybrid Coding Mentor (Ollama + execution-checked hints), AI Tutor, 20-language Compiler with local Pyodide Python mode, Explore Constellation (13 CS domains), Placement Prep, and Devly Classroom (multi-subject assignments: Python, JS, Java, C/C++, SQL, DSA).',
    'Classroom Proctoring (Admin/Faculty only, under /classroom → Proctoring tab): tracks browser-level integrity events — fullscreen exits, tab switches, window blurs, copy/cut/paste attempts, right-clicks, blocked shortcuts (F12, DevTools, Ctrl+U/C/V/X/P/S/A), 45s/question countdown auto-submit, and 3-strike auto-disqualification. Shows 4 KPI cards, student integrity summary (Clean / Watch / Flagged), filterable live event timeline, formula-safe CSV export, and clear logs. No browser extensions, fingerprinting, webcam, audio, screen recording, or raw code is used.',
    'Only state facts listed here about Devly. Never invent browser extensions, proctoring numbers, or student names. If the user asks for live class proctoring data and none is attached below, tell them to open /classroom → Proctoring as an Admin or Instructor.',
  ].join(' ');

  const promptPayload: Record<string, unknown> = {
    history,
    question: message,
  };
  if (proctorSnapshot) {
    promptPayload.liveProctoringData = proctorSnapshot;
  }

  try {
    const answer = await infer(
      {
        task: 'general',
        system: devlyKnowledge,
        prompt: JSON.stringify(promptPayload),
        config: { maxOutputTokens: 320, temperature: 0.3 },
      },
      'local',
      undefined,
      selectedModel
    );

    return NextResponse.json(
      {
        reply: answer.text.trim(),
        provider: answer.provider,
        elapsed: Date.now() - start,
        proctorSnapshot,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      {
        error: `Ollama (${selectedModel}) did not respond. Make sure Ollama is running on 127.0.0.1:11434.`,
        proctorSnapshot,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

/**
 * user-stats.ts
 * Real-time Firestore helpers for per-user dashboard statistics.
 * Tracks code executions, AI analyses, language usage, streaks, and activity feed.
 */

import {
  doc, collection, getDoc, setDoc, updateDoc,
  addDoc, query, orderBy, limit,
  onSnapshot, increment, serverTimestamp, Timestamp,
  arrayUnion, runTransaction
} from 'firebase/firestore';
import { db } from './firebase';

// ── Types ────────────────────────────────────────────────────────────────────

export interface UserStats {
  totalRuns: number;
  totalAnalyses: number;
  totalLanguages: number;
  avgScore: number;
  scoreCount: number;
  langCounts: Record<string, number>;
  streak: number;
  lastActiveDate: string;
  dailyActivity: Record<string, number>; // key: 'YYYY-MM-DD', value: run count
  totalPuzzlesSolved?: number;
  totalQuizzesPassed?: number;
  updatedAt?: Timestamp;
}

export interface ActivityEvent {
  id: string;
  type: 'run' | 'analysis' | 'career' | 'project' | 'badge' | 'summary' | 'roadmap' | 'language';
  label: string;
  language?: string;
  score?: number;
  timestamp: Timestamp;
}

const DEFAULT_STATS: Omit<UserStats, 'updatedAt'> = {
  totalRuns: 0,
  totalAnalyses: 0,
  totalLanguages: 0,
  avgScore: 0,
  scoreCount: 0,
  langCounts: {},
  streak: 0,
  lastActiveDate: '',
  dailyActivity: {},
  totalPuzzlesSolved: 0,
  totalQuizzesPassed: 0,
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function todayKey(): string {
  return new Date().toISOString().slice(0, 10); // 'YYYY-MM-DD'
}

function statsRef(uid: string) {
  return doc(db, 'userStats', uid);
}

function activityRef(uid: string) {
  return collection(db, 'userStats', uid, 'events');
}

// ── One-time fetch ───────────────────────────────────────────────────────────

export async function getUserStats(uid: string): Promise<UserStats> {
  const snap = await getDoc(statsRef(uid));
  if (!snap.exists()) {
    await setDoc(statsRef(uid), { ...DEFAULT_STATS, updatedAt: serverTimestamp() });
    return { ...DEFAULT_STATS };
  }
  return snap.data() as UserStats;
}

// ── Real-time subscriptions ──────────────────────────────────────────────────

export function subscribeUserStats(
  uid: string,
  callback: (stats: UserStats) => void
): () => void {
  return onSnapshot(statsRef(uid), (snap) => {
    if (!snap.exists()) {
      callback({ ...DEFAULT_STATS });
    } else {
      callback(snap.data() as UserStats);
    }
  });
}

export function subscribeRecentActivity(
  uid: string,
  callback: (events: ActivityEvent[]) => void
): () => void {
  const q = query(activityRef(uid), orderBy('timestamp', 'desc'), limit(10));
  return onSnapshot(q, (snap) => {
    const events = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityEvent));
    callback(events);
  });
}

// ── Write helpers ─────────────────────────────────────────────────────────────

/** Ensure the userStats document exists, merging defaults */
async function ensureStatsDoc(uid: string) {
  const ref = statsRef(uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { ...DEFAULT_STATS, updatedAt: serverTimestamp() });
  }
}

/**
 * Record a code execution run.
 * - Increments totalRuns
 * - Adds/increments langCounts[language]
 * - Updates totalLanguages (distinct count)
 * - Updates daily activity bucket
 * - Updates streak
 * - Logs an activity event
 */
export async function recordRun(uid: string, language: string): Promise<void> {
  try {
    await ensureStatsDoc(uid);
    const today = todayKey();
    const langKey = language.toLowerCase();

    await runTransaction(db, async (tx) => {
      const ref = statsRef(uid);
      const snap = await tx.get(ref);
      const data = (snap.exists() ? snap.data() : { ...DEFAULT_STATS }) as UserStats;

      // Language counts
      const langCounts = { ...data.langCounts };
      langCounts[langKey] = (langCounts[langKey] || 0) + 1;
      const totalLanguages = Object.keys(langCounts).length;

      // Daily activity
      const dailyActivity = { ...data.dailyActivity };
      dailyActivity[today] = (dailyActivity[today] || 0) + 1;

      // Streak
      let { streak, lastActiveDate } = data;
      if (lastActiveDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = yesterday.toISOString().slice(0, 10);
        streak = lastActiveDate === yesterdayKey ? streak + 1 : 1;
        lastActiveDate = today;
      }

      tx.update(ref, {
        totalRuns: increment(1),
        langCounts,
        totalLanguages,
        dailyActivity,
        streak,
        lastActiveDate,
        updatedAt: serverTimestamp(),
      });
    });

    // Log activity event
    await addDoc(activityRef(uid), {
      type: 'run',
      label: `Ran ${capitalize(language)} code`,
      language: langKey,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[user-stats] recordRun error:', err);
  }
}

/**
 * Record an AI code analysis result.
 * - Increments totalAnalyses
 * - Updates rolling avgScore
 * - Logs an activity event
 */
export async function recordAnalysis(uid: string, score?: number): Promise<void> {
  try {
    await ensureStatsDoc(uid);

    await runTransaction(db, async (tx) => {
      const ref = statsRef(uid);
      const snap = await tx.get(ref);
      const data = (snap.exists() ? snap.data() : { ...DEFAULT_STATS }) as UserStats;

      let { avgScore, scoreCount } = data;
      if (score !== undefined && score >= 0) {
        scoreCount += 1;
        avgScore = Math.round(((avgScore * (scoreCount - 1)) + score) / scoreCount);
      }

      tx.update(ref, {
        totalAnalyses: increment(1),
        avgScore,
        scoreCount,
        updatedAt: serverTimestamp(),
      });
    });

    await addDoc(activityRef(uid), {
      type: 'analysis',
      label: `Analysed code with AI${score !== undefined ? ` (score: ${score})` : ''}`,
      ...(score !== undefined ? { score } : {}),
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[user-stats] recordAnalysis error:', err);
  }
}

/**
 * Record a feature page visit (career, project, summarizer, etc.)
 * Only logs an activity event; does not change KPI counters.
 */
export async function recordPageVisit(
  uid: string,
  type: ActivityEvent['type'],
  label: string
): Promise<void> {
  try {
    await addDoc(activityRef(uid), {
      type,
      label,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[user-stats] recordPageVisit error:', err);
  }
}

// ── Utils ────────────────────────────────────────────────────────────────────

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Record a solved daily AI puzzle.
 * - Increments totalPuzzlesSolved
 * - Updates daily activity bucket
 * - Updates streak
 * - Logs an activity event
 */
export async function recordPuzzleSolved(uid: string): Promise<void> {
  try {
    await ensureStatsDoc(uid);
    const today = todayKey();

    await runTransaction(db, async (tx) => {
      const ref = statsRef(uid);
      const snap = await tx.get(ref);
      const data = (snap.exists() ? snap.data() : { ...DEFAULT_STATS }) as UserStats;

      // Daily activity
      const dailyActivity = { ...data.dailyActivity };
      dailyActivity[today] = (dailyActivity[today] || 0) + 1;

      // Streak
      let { streak, lastActiveDate } = data;
      if (lastActiveDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = yesterday.toISOString().slice(0, 10);
        streak = lastActiveDate === yesterdayKey ? streak + 1 : 1;
        lastActiveDate = today;
      }

      tx.update(ref, {
        totalPuzzlesSolved: increment(1),
        dailyActivity,
        streak,
        lastActiveDate,
        updatedAt: serverTimestamp(),
      });
    });

    // Log activity event
    await addDoc(activityRef(uid), {
      type: 'badge',
      label: `Solved Daily AI Code Puzzle (+100 XP)`,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[user-stats] recordPuzzleSolved error:', err);
  }
}

/**
 * Record a completed AI domain quiz.
 * - Increments totalQuizzesPassed
 * - Updates daily activity bucket
 * - Updates streak
 * - Logs an activity event
 */
export async function recordQuizCompleted(uid: string, domain: string): Promise<void> {
  try {
    await ensureStatsDoc(uid);
    const today = todayKey();

    await runTransaction(db, async (tx) => {
      const ref = statsRef(uid);
      const snap = await tx.get(ref);
      const data = (snap.exists() ? snap.data() : { ...DEFAULT_STATS }) as UserStats;

      // Daily activity
      const dailyActivity = { ...data.dailyActivity };
      dailyActivity[today] = (dailyActivity[today] || 0) + 1;

      // Streak
      let { streak, lastActiveDate } = data;
      if (lastActiveDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = yesterday.toISOString().slice(0, 10);
        streak = lastActiveDate === yesterdayKey ? streak + 1 : 1;
        lastActiveDate = today;
      }

      tx.update(ref, {
        totalQuizzesPassed: increment(1),
        dailyActivity,
        streak,
        lastActiveDate,
        updatedAt: serverTimestamp(),
      });
    });

    // Log activity event
    await addDoc(activityRef(uid), {
      type: 'badge',
      label: `Passed AI Quiz for ${domain} (+50 XP)`,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[user-stats] recordQuizCompleted error:', err);
  }
}



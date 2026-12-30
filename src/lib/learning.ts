export const topics = [
  { name: 'Expressions', lesson: 'Python evaluates multiplication before addition. Use // for whole-number division and % for the remainder.', requires: [] },
  { name: 'Decisions', lesson: 'Each comparison produces True or False. With and, both sides must hold. With or, one is enough.', requires: [0] },
  { name: 'Loops', lesson: 'range(start, stop, step) includes start and excludes stop. Track the accumulator after every iteration.', requires: [0] },
  { name: 'Lists', lesson: 'Indexes start at zero. A slice excludes the stop index. Negative indexes count backwards from the end.', requires: [2] },
];
export type Question = { prompt: string; code: string; options: string[] };
export type Attempt = { topic: number; item: number; correct: boolean; at: number };
export const diagnosticSize = topics.length * 2;
export const practiceSize = 3;

export const finalStart = 2 + practiceSize;
export function stage(item: number) {
  return item < 2 ? 'diagnostic' : item < finalStart ? 'practice' : 'final';
}

export function profile(history: Attempt[]) {
  return topics.map((topic, index) => {
    const attempts = history.filter(a => a.topic === index);
    const baseline = attempts.filter(a => a.item < 2);
    const practice = attempts.filter(a => stage(a.item) === 'practice');
    const final = attempts.filter(a => stage(a.item) === 'final');
    const recent = practice.slice(-practiceSize);
    const hits = (list: Attempt[]) => list.filter(a => a.correct).length;
    const initial = hits(baseline) * 50;
    // Blend in practice gradually. Never certify mastery from the diagnostic alone.
    const score = Math.round(initial * (1 - 0.8 * recent.length / practiceSize)
      + 80 * hits(recent) / practiceSize);
    return { ...topic, index, initial, score, finalScore: hits(final) * 50, count: practice.length,
      mastered: recent.length === practiceSize && score >= 80 };
  });
}

export function nextItem(history: Attempt[], seed?: number): Pick<Attempt, "topic" | "item"> | null {
  if (seed !== undefined) return nextItemFair(history, seed);
  if (history.length < diagnosticSize) {
    return { topic: history.length % topics.length, item: Math.floor(history.length / topics.length) };
  }
  const skills = profile(history);
  const next = skills.filter(s => !s.mastered && s.requires.every(i => skills[i].mastered))
    .sort((a,b) => a.score - b.score || a.index - b.index)[0];
  if (next) return { topic: next.index, item: 2 + next.count % practiceSize };
  const completed = history.filter(a => stage(a.item) === 'final').length;
  if (completed >= diagnosticSize) return null;
  return { topic: completed % topics.length, item: finalStart + Math.floor(completed / topics.length) };
}

export function learnerSeedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministic learner-seeded tie-breaking selector eliminating fixed
 * Decisions-over-Loops curriculum bias while staying 100% reproducible.
 */
export function nextItemFair(history: Attempt[], learnerSeed: number) {
  if (history.length < diagnosticSize) return nextItem(history);
  const skills = profile(history);
  const hash = (t: number) => {
    let x = Math.imul((learnerSeed ^ (history.length + 1) ^ Math.imul(t + 1, 2654435761)) >>> 0, 2246822519);
    x = (x ^ (x >>> 15)) >>> 0;
    return x;
  };
  const next = skills.filter(s => !s.mastered && s.requires.every(i => skills[i].mastered))
    .sort((a, b) => a.score - b.score || hash(a.index) - hash(b.index))[0];
  if (next) return { topic: next.index, item: 2 + next.count % practiceSize };
  return nextItem(history);
}

export function readHistory(raw: string | null): Attempt[] {
  if (!raw) return [];
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || data.some(a => !a || !Number.isInteger(a.topic)
    || !topics[a.topic] || !Number.isInteger(a.item) || a.item < 0 || a.item >= finalStart + 2
    || typeof a.correct !== 'boolean' || !Number.isSafeInteger(a.at) || a.at < 0 || a.at > 8640000000000000)) {
    throw new Error('Invalid progress');
  }
  return data;
}

export type RunSummary = {
  id: string;
  ended: string;
  answers: number;
  diagnostic: number;
  final: number;
  finalCount: number;
};

export type SavedTrack = {
  prior: import('./forecast').Model;
  runId: string;
  history: Attempt[];
  previous: RunSummary[];
  feedback?: { correct: boolean; explanation: string };
};

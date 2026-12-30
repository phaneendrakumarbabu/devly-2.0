import { forecast, practiceMode, type Model } from './forecast';
import { diagnosticSize, nextItem, type Attempt } from './learning';

// Keep the actual item sequence fixed. Once a path differs, subsequent
// responses cannot be assigned to the same questions without assumptions.
export function followsPath(history: Attempt[], seed?: number) {
  const prefix: Attempt[] = [];
  for (const a of history) {
    const item = nextItem(prefix, seed);
    if (!item || item.topic !== a.topic || item.item !== a.item) return false;
    prefix.push(a);
  }
  return true;
}

export const auditDepth = 6;
export function supportCheck(history: Attempt[], prior?: Model, seed?: number) {
  if (history.length < diagnosticSize || history.length > diagnosticSize + auditDepth ||
    !followsPath(history, seed)) return null;
  const target = forecast(history, prior, seed).upcoming;
  if (!target) return null;
  const base = practiceMode(target.probability);
  const modes = ['Guided', 'Standard', 'Challenge'] as const;
  let changedPath = 0, changedTarget = 0, switches = 0;
  let low = target.probability, high = low;
  const examples: {topic: number; mode: typeof base}[] = [];
  for (let i = 0; i < diagnosticSize; i++) {
    if (history[i].topic === target.topic) continue;
    const replay = history.map((a,j) => i === j ? {...a, correct: !a.correct} : a);
    if (!followsPath(replay, seed)) { changedPath++; continue; }
    const alt = forecast(replay, prior, seed).upcoming;
    if (!alt || alt.topic !== target.topic || alt.item !== target.item) {
      changedTarget++;
      continue;
    }
    low = Math.min(low, alt.probability);
    high = Math.max(high, alt.probability);
    const mode = practiceMode(alt.probability);
    if (mode !== base) {
      switches++;
      examples.push({topic: history[i].topic, mode});
    }
  }
  const fallback = modes[Math.max(0,modes.indexOf(base)-1)];
  return {base, probability: target.probability, low, high, switches,
    offer: examples.some(x => modes.indexOf(x.mode) < modes.indexOf(base)) ? fallback : null,
    examples, changedPath, changedTarget,
    comparable: history.slice(0,diagnosticSize).filter(a => a.topic !== target.topic).length
      - changedPath - changedTarget};
}

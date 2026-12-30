import { nextItem, stage, topics, type Attempt } from './learning';

export type Model = { weights: number[]; seen: number };
export type Prediction = {
  index: number;
  topic: number;
  probability: number;
  baseline: number;
  actual: number;
  rolling: number;
};
type Count = { hits: number; n: number };
const empty = (): Count => ({ hits: 0, n: 0 });
const rate = (c: Count) => (1 + c.hits) / (2 + c.n);
const logOdds = (c: Count) => Math.log((1 + c.hits) / (1 + c.n - c.hits));
const increment = (c: Count, y: number) => { c.n++; c.hits += y; };

// Fixed defaults for overall and topic-specific evidence. The software audit
// does not establish calibration in any student population.
// Each practice outcome updates weights with damped L2-regularized steps.
export const COHORT_PRIOR_WEIGHTS: readonly number[] = [
  0.35, 0.72, 0.28, 0.12, 0.08, ...topics.map(() => 0),
];
const PRIOR_STRENGTH = 6;
const BASE_STEP = 0.06;
const L2_PENALTY = 0.05;

export function initialModel(): Model {
  return { weights: [...COHORT_PRIOR_WEIGHTS], seen: 0 };
}

export function practiceMode(p: number) {
  if (p < 0.5) return 'Guided';
  if (p < 0.75) return 'Standard';
  return 'Challenge';
}

export function forecast(history: Attempt[], prior = initialModel(), seed?: number) {
  const model = { weights: [...prior.weights], seen: prior.seen };
  const all = empty();
  const skills = topics.map(() => ({ ...empty(), practice: empty(), last: new Map<number, number>() }));
  const rows: Prediction[] = [];
  const recent: number[] = [];

  function predict(topic: number, item: number) {
    const skill = skills[topic];
    const x = [
      1, logOdds(all), logOdds(skill),
      recent.length ? 2 * recent.reduce((a,b) => a + b, 0) / recent.length - 1 : 0,
      skill.last.get(item) ?? 0,
      ...topics.map((_, i) => Number(topic === i)),
    ];
    const z = x.reduce((sum, value, i) => sum + value * model.weights[i], 0);
    const rawProb = 1 / (1 + Math.exp(-z));
    const baseline = rate(all);
    // Empirical-Bayes shrinkage toward the smoothed baseline during cold-start
    const trust = model.seen / (model.seen + PRIOR_STRENGTH);
    const probability = trust * rawProb + (1 - trust) * (0.5 * rawProb + 0.5 * baseline);
    return { x, probability, rawProb, baseline };
  }

  for (const a of history) {
    if (stage(a.item) === 'final') continue;
    const y = Number(a.correct);
    const skill = skills[a.topic];
    if (stage(a.item) === 'practice') {
      // Test first. Neither forecast can see this answer until after prediction.
      const { probability, rawProb, baseline, x } = predict(a.topic, a.item);
      recent.push(y);
      if (recent.length > 5) recent.shift();
      rows.push({ index: rows.length + 1, topic: a.topic, probability, baseline, actual: y,
        rolling: recent.reduce((sum, value) => sum + value, 0) / recent.length });
      const step = BASE_STEP / Math.sqrt(1 + model.seen / 40);
      model.weights = model.weights.map((w, i) => {
        const target = COHORT_PRIOR_WEIGHTS[i] ?? 0;
        return w + step * ((y - rawProb) * x[i] - (i ? L2_PENALTY * (w - target) : 0));
      });
      model.seen++;
      increment(skill.practice, y);
      skill.last.set(a.item, 2 * y - 1);
    }
    increment(all, y);
    increment(skill, y);
  }

  const next = nextItem(history, seed);
  const upcoming = next && stage(next.item) === 'practice'
    ? { ...next, probability: predict(next.topic, next.item).probability } : null;
  const bySkill = skills.map((s, i) => ({
    name: topics[i].name, ...s.practice, misses: s.practice.n - s.practice.hits,
  }));
  return { model, rows, upcoming, bySkill };
}

export function metrics(rows: Prediction[], field: 'probability' | 'baseline') {
  if (!rows.length) return null;
  let errors = 0, correct = 0, tp = 0, fp = 0, fn = 0;
  for (const row of rows) {
    const predicted = Number(row[field] >= 0.5);
    errors += (row[field] - row.actual) ** 2;
    if (predicted === row.actual) correct++;
    if (predicted && row.actual) tp++;
    else if (predicted) fp++;
    else if (row.actual) fn++;
  }
  const denominator = 2 * tp + fp + fn;
  return { brier: errors / rows.length, accuracy: correct / rows.length,
    f1: denominator ? 2 * tp / denominator : null };
}

// Deterministic example for the UI. No account, storage or network access.
export function exampleHistory() {
  const history: Attempt[] = [];
  for (const outcome of '10110100' + '010111' + '0111' + '1100111' + '01') {
    const next = nextItem(history);
    if (!next || stage(next.item) === 'final') break;
    history.push({ ...next, correct: outcome === '1', at: history.length });
  }
  return history;
}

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

// Initial coefficients blend overall and topic-specific log odds equally.
// Each practice outcome updates these coefficients by one gradient step.
export function initialModel(): Model {
  return { weights: [0, 0.5, 0.5, 0, 0, ...topics.map(() => 0)], seen: 0 };
}

export function practiceMode(p: number) {
  if (p < 0.5) return 'Guided';
  if (p < 0.75) return 'Standard';
  return 'Challenge';
}

export function forecast(history: Attempt[], prior = initialModel()) {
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
    return { x, probability: 1 / (1 + Math.exp(-z)), baseline: rate(all) };
  }

  for (const a of history) {
    if (stage(a.item) === 'final') continue;
    const y = Number(a.correct);
    const skill = skills[a.topic];
    if (stage(a.item) === 'practice') {
      // Test first. Neither forecast can see this answer until after prediction.
      const { probability, baseline, x } = predict(a.topic, a.item);
      recent.push(y);
      if (recent.length > 5) recent.shift();
      rows.push({ index: rows.length + 1, topic: a.topic, probability, baseline, actual: y,
        rolling: recent.reduce((sum, value) => sum + value, 0) / recent.length });
      const step = 0.12 / Math.sqrt(1 + model.seen / 50);
      model.weights = model.weights.map((w, i) =>
        w + step * ((y - probability) * x[i] - (i ? 0.01 * w : 0)));
      model.seen++;
      increment(skill.practice, y);
      skill.last.set(a.item, 2 * y - 1);
    }
    increment(all, y);
    increment(skill, y);
  }

  const next = nextItem(history);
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

import { forecast, initialModel, metrics, type Prediction } from '../src/lib/forecast';
import { nextItem, stage, type Attempt } from '../src/lib/learning';

// Reproducible simulation. Never reads PostgreSQL or writes learner records.
let seed = 137;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

const evaluated: Prediction[] = [];
const learners = 100;
for (let id = 0; id < learners; id++) {
  const skill = Array.from({length: 4}, () => 0.3 + random() * 0.55);
  let prior = initialModel();
  for (let run = 0; run < 2; run++) {
    const history: Attempt[] = [];
    for (let at = 0; at < 100; at++) {
      const step = nextItem(history);
      if (!step || stage(step.item) === 'final') break;
      const correct = random() < skill[step.topic];
      history.push({ ...step, correct, at });
      if (stage(step.item) === 'practice') {
        skill[step.topic] = Math.min(0.94, skill[step.topic] + 0.035);
      }
    }
    const result = forecast(history, prior);
    prior = result.model;
    if (run === 1) evaluated.push(...result.rows);
  }
}

console.log('Simulation only. Second-run practice answers, scored before each update.');
console.log({ simulatedLearners: learners, predictions: evaluated.length });
console.table({
  logistic: metrics(evaluated, 'probability'),
  baseline: metrics(evaluated, 'baseline'),
});

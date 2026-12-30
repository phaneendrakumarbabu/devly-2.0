// Supplemental analysis of the protocol in scripts/evaluate-forecast.ts.
// Run with npx --no-install tsx capstone/evidence/sensitivity.ts from the repo root.
import { forecast, initialModel, metrics, type Prediction } from '../../src/lib/forecast';
import { nextItem, stage, type Attempt } from '../../src/lib/learning';

function evaluateSeed(initial: number) {
  let seed = initial;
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
  const logistic = metrics(evaluated, 'probability')!;
  const baseline = metrics(evaluated, 'baseline')!;
  const positives = evaluated.filter(row => row.actual === 1).length;
  const fields = ['probability', 'baseline'] as const;
  const counts = fields.flatMap(key => {
    const tp = evaluated.filter(row => row.actual && row[key] >= 0.5).length;
    const fp = evaluated.filter(row => !row.actual && row[key] >= 0.5).length;
    return [tp, fp, evaluated.length - positives - fp, positives - tp];
  });
  return [initial, learners, evaluated.length, positives, logistic.brier, baseline.brier,
    logistic.accuracy, baseline.accuracy, logistic.f1, baseline.f1, ...counts];
}

console.log('seed,learners,forecasts,actual_correct,log_brier,base_brier,log_accuracy,base_accuracy,log_f1,base_f1,log_tp,log_fp,log_tn,log_fn,base_tp,base_fp,base_tn,base_fn');
for (let s = 137; s <= 166; s++) console.log(evaluateSeed(s).join(','));

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exampleHistory, forecast, metrics, practiceMode, type Prediction } from '../src/lib/forecast';
import { nextItem, type Attempt } from '../src/lib/learning';

test('forecasts begin after the diagnostic and react to prior evidence', () => {
  const log = exampleHistory().slice(0, 8);
  assert.equal(forecast(log.slice(0,7)).upcoming, null);
  const good = forecast(log.map(a => ({...a, correct: true})));
  const poor = forecast(log.map(a => ({...a, correct: false})));
  assert.equal(good.rows.length, 0);
  assert.equal(practiceMode(good.upcoming!.probability), 'Challenge');
  assert.equal(practiceMode(poor.upcoming!.probability), 'Guided');
  assert.equal(practiceMode(0.5), 'Standard');
  assert.equal(practiceMode(0.75), 'Challenge');
});

test('every logged forecast is identical to the prediction before the answer', () => {
  const log = exampleHistory();
  const report = forecast(log);
  assert.ok(report.rows.length > 10);
  report.rows.forEach((row, i) => {
    const prefix = log.slice(0, 8+i);
    const before = forecast(prefix);
    assert.equal(row.probability, before.upcoming!.probability);
    assert.equal(row.topic, before.upcoming!.topic);
    assert.equal(row.baseline, (1 + prefix.filter(a => a.correct).length)/(2+prefix.length));
    assert.ok(row.rolling >= 0 && row.rolling <= 1);
  });
});

test('training transfers only the supplied learner model and leaves it unmodified', () => {
  const log = exampleHistory();
  const trained = forecast(log).model;
  const original = JSON.stringify(trained);
  const another = forecast(log, trained);
  assert.equal(JSON.stringify(trained), original);
  assert.equal(another.model.seen, trained.seen * 2);
  assert.notEqual(another.rows[0].probability, forecast(log).rows[0].probability);
});

test('final questions cannot affect model training, predictions or skill gaps', () => {
  const log: Attempt[] = [];
  for (let i=0; i<20; i++) log.push({ ...nextItem(log)!, at: i, correct: true });
  const completed = forecast(log);
  assert.equal(completed.upcoming, null);
  assert.equal(completed.model.seen, 12);
  for (let i=0; i<8; i++) log.push({ ...nextItem(log)!, at: 20+i, correct: false });
  assert.deepEqual(forecast(log), completed);
});

test('Brier, F1 and accuracy handle both classes and empty data', () => {
  const row: Prediction = { index: 1, actual: 1, topic: 0, probability: 0.75, baseline: 0.5, rolling: 1 };
  const rows = [row, {...row, index: 2, actual: 0, probability: 0.25}];
  assert.deepEqual(metrics(rows, 'probability'), { brier: 0.0625, accuracy: 1, f1: 1 });
  assert.deepEqual(metrics(rows, 'baseline'), { brier: 0.25, accuracy: 0.5, f1: 2/3 });
  assert.equal(metrics([rows[1]], 'probability')?.f1, null);
  assert.equal(metrics([], 'probability'), null);
});

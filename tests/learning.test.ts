import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextItem, profile, readHistory, type Attempt } from '../src/lib/learning';
import { POST } from '../src/app/api/learn/route';

const answer = (log: Attempt[], correct: boolean) => {
  const next = nextItem(log);
  assert.ok(next);
  log.push({ ...next, correct, at: Date.now() });
};
const assess = (correct: boolean) => {
  const log: Attempt[] = [];
  for (let i = 0; i < 8; i++) answer(log, correct);
  return log;
};

test('diagnostic alone cannot unlock prerequisites', () => {
  const log = assess(true);
  assert.ok(profile(log).every(s => s.initial === 100 && !s.mastered));
  assert.equal(nextItem(log)?.topic, 0);
});

test('weakest available skill comes first, even when a locked skill scores lower', () => {
  const log = assess(true);
  log[2].correct = log[3].correct = log[7].correct = false;
  for (let i = 0; i < 3; i++) answer(log, true);
  assert.equal(nextItem(log)?.topic, 2);
  for (let i = 0; i < 3; i++) answer(log, true);
  assert.equal(nextItem(log)?.topic, 3);
});

test('missed practice can be recovered and a zero baseline can reach mastery', () => {
  const log = assess(false);
  answer(log, false);
  answer(log, true);
  answer(log, true);
  assert.equal(profile(log)[0].mastered, false);
  answer(log, true);
  assert.equal(profile(log)[0].score, 80);
  assert.equal(profile(log)[0].mastered, true);
  for (let i = 0; i < 9; i++) answer(log, true);
  assert.deepEqual(nextItem(log), { topic: 0, item: 5 });
  for (let i = 0; i < 8; i++) answer(log, false);
  assert.equal(nextItem(log), null);
  assert.ok(profile(log).every(s => s.mastered && s.finalScore === 0));
  assert.deepEqual(readHistory(JSON.stringify(log)), log);
  assert.throws(() => readHistory('[{}]'));
});

function call(body: object) {
  return POST(new Request('http://localhost/api/learn', { method: 'POST', body: JSON.stringify(body) }));
}

test('rejects malformed answers and client-supplied scores', async () => {
  for (const data of [{topic: 0, item: 7}, {topic: 4, item: 0}, {topic: 1, item: 0, answer: -1},
    {topic: 0, item: 0, correct: true}]) assert.equal((await call(data)).status, 400);
});

test('complete track has 28 questions, each with exactly one correct option and no key in the prompt', async () => {
  const log: Attempt[] = [];
  const seen = new Set();
  for (let i = 0; i < 28; i++) {
    const step = nextItem(log);
    assert.ok(step);
    const question = await (await call(step)).json();
    assert.deepEqual(Object.keys(question).sort(), ['code','options','prompt']);
    seen.add(question.code);
    let hits = 0;
    for (const option of question.options.keys()) {
      const feedback = await (await call({...step, answer: option})).json();
      assert.ok(feedback.explanation);
      hits += Number(feedback.correct);
    }
    assert.equal(hits, 1);
    answer(log, true);
  }
  assert.equal(seen.size, 28);
  assert.equal(nextItem(log), null);
});

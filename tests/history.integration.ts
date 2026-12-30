import { placementPlan } from '../src/lib/server/placement-store';
import type { Plan } from '../src/lib/placement';
import { mentorEvents } from '../src/lib/server/mentor-store';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Pool } from 'pg';
import { NextRequest } from 'next/server';
import { syncTrack, StaleRun, changeSchema } from '../src/lib/server/learning-store';
import { bank } from '../src/lib/server/python-bank';
import { nextItem, learnerSeedFromId } from '../src/lib/learning';
import { GET, POST } from '../src/app/api/learn/history/route';

const password = readFileSync('.env.learn-demo', 'utf8').trim().split('=')[1];
const connectionString = 'postgresql://devly:' + password + '@127.0.0.1:15439/devly_demo';

test('PostgreSQL stores ordered results, isolates learners and archives runs', async () => {
  const pool = new Pool({ connectionString });
  const a = 'test:' + randomUUID();
  const b = 'test:' + randomUUID();
  try {
    const first = await syncTrack(pool, a);
    const other = await syncTrack(pool, b);
    assert.notEqual(first.runId, other.runId);
    const change = { action: 'answer' as const, runId: first.runId, version: 0, topic: 0, item: 0, answer: 1 };
    assert.equal(changeSchema.safeParse({...change, correct: true}).success, false);
    await assert.rejects(syncTrack(pool, b, change), StaleRun);
    await assert.rejects(syncTrack(pool, a, {...change, item: 1}), StaleRun);
    const pair = await Promise.allSettled([syncTrack(pool, a, change), syncTrack(pool, a, change)]);
    assert.equal(pair.filter(r => r.status === 'fulfilled').length, 1);
    assert.ok(pair.some(r => r.status === 'rejected' && r.reason instanceof StaleRun));
    let current = await syncTrack(pool, a);
    assert.equal(current.history.length, 1);
    assert.equal(current.history[0].correct, true);
    for (let version = 1; version < 28; version++) {
      const step = nextItem(current.history, learnerSeedFromId(current.runId));
      assert.ok(step);
      const key = bank[step.topic][step.item].key;
      current = await syncTrack(pool, a, { ...change, ...step, version, answer: version === 27 ? (key+1)%3 : key });
    }
    assert.equal(nextItem(current.history, learnerSeedFromId(current.runId)), null);
    const fresh = await syncTrack(pool, a, { action: 'restart', runId: first.runId, version: 28 });
    assert.notEqual(first.runId, fresh.runId);
    assert.deepEqual(fresh.history, []);
    assert.equal(fresh.prior.seen, 12);
    assert.deepEqual((await syncTrack(pool, a)).prior, fresh.prior);
    assert.equal(other.prior.seen, 0);
    assert.equal(fresh.previous[0].answers, 28);
    assert.equal(fresh.previous[0].diagnostic, 8);
    assert.equal(fresh.previous[0].final, 7);
    await assert.rejects(syncTrack(pool, a, change), StaleRun);
    assert.deepEqual(await syncTrack(pool, b), other);
  } finally {
    await pool.query('DELETE FROM devly_runs WHERE learner = ANY($1::text[])', [[a, b]]);
    await pool.end();
  }
});

test('account history rejects missing and invalid credentials before database access', async () => {
  process.env.LEARNING_DATABASE_URL = connectionString;
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-devly';
  delete process.env.NEXT_PUBLIC_LEARNING_DEMO;
  const url = 'http://localhost/api/learn/history';
  assert.equal((await GET(new NextRequest(url))).status, 401);
  assert.equal((await POST(new NextRequest(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer invalid' },
    body: '{}',
  }))).status, 401);
});

test('mentor history is idempotent and scoped to the current learner', async () => {
  const pool = new Pool({ connectionString });
  const a = 'test:' + randomUUID();
  const b = 'test:' + randomUUID();
  try {
    const entry = { id: randomUUID(), kind: 'syntax' as const };
    const [row] = await mentorEvents(pool, a, entry);
    assert.deepEqual(Object.keys(row).sort(), ['at','id','kind']);
    assert.deepEqual(await mentorEvents(pool, a, entry), [row]);
    assert.deepEqual(await mentorEvents(pool, b), []);
    const saved = await mentorEvents(pool,a,{...entry,id:randomUUID()});
    assert.equal(saved.length,2);
    assert.deepEqual(await mentorEvents(pool,a),saved);
  } finally {
    await pool.query('DELETE FROM devly_mentor_events WHERE learner = ANY($1::text[])', [[a,b]]);
    await pool.end();
  }
});

test('placement plans resume per learner and reject extra content', async () => {
  const pool = new Pool({connectionString});
  const key = 'test:' + randomUUID();
  const plan: Plan = {role:'backend-developer',skills:['Java'],requirements:['SQL'],days:30,done:[1,4]};
  try {
    await placementPlan(pool,key,plan);
    assert.deepEqual((await placementPlan(pool,key)).plan,plan);
    assert.equal((await placementPlan(pool,key+'other')).plan,null);
    await assert.rejects(placementPlan(pool,key,{...plan,resume:'should not persist'} as Plan));
    await placementPlan(pool,key,{...plan,done:[1,2]});
    assert.deepEqual((await placementPlan(pool,key)).plan?.done,[1,2]);
  } finally {
    await pool.query('DELETE FROM devly_placement_plans WHERE learner=$1',[key]);
    await pool.end();
  }
});

import { forecast, initialModel } from '../forecast';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { learnerSeedFromId, nextItemFair, type Attempt, type RunSummary, type SavedTrack } from '../learning';
import { bank } from './python-bank';

const revision = { runId: z.string().uuid(), version: z.number().int().nonnegative() };
export const changeSchema = z.discriminatedUnion('action', [
  z.object({ ...revision, action: z.literal('restart') }).strict(),
  z.object({
    ...revision, action: z.literal('answer'),
    topic: z.number().int().min(0).max(bank.length - 1),
    item: z.number().int().min(0).max(6),
    answer: z.number().int().min(0).max(2),
  }).strict(),
]);

export class StaleRun extends Error {}

async function createRun(db: PoolClient, learner: string) {
  const result = await db.query<{ id: string }>(
    'INSERT INTO devly_runs (learner) VALUES ($1) RETURNING id', [learner]);
  return result.rows[0].id;
}

export async function syncTrack(pool: Pool, learner: string, change?: z.infer<typeof changeSchema>): Promise<SavedTrack> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // Serialize first loads, concurrent submissions and restarts for this learner.
    await db.query('SELECT pg_advisory_xact_lock(87431, hashtext($1))', [learner]);
    const active = await db.query<{ id: string }>(
      'SELECT id FROM devly_runs WHERE learner = $1 AND archived_at IS NULL', [learner]);
    let runId = active.rows[0]?.id ?? await createRun(db, learner);
    let history = (await db.query<Attempt>(
      `SELECT topic, item, correct, floor(extract(epoch FROM answered_at)*1000)::float8 AS at
       FROM devly_answers WHERE run_id = $1 ORDER BY seq`, [runId])).rows;
    let feedback: SavedTrack['feedback'];
    if (change) {
      if (change.runId !== runId || change.version !== history.length) throw new StaleRun();
      if (change.action === 'restart') {
        if (!history.length) throw new StaleRun();
        await db.query('UPDATE devly_runs SET archived_at = clock_timestamp() WHERE id = $1', [runId]);
        runId = await createRun(db, learner);
        history = [];
      } else {
        const { topic, item, answer } = change;
        const fair = nextItemFair(history, learnerSeedFromId(runId));
        if (!fair || fair.topic !== topic || fair.item !== item) throw new StaleRun();
        const { key, explanation } = bank[topic][item];
        const correct = answer === key;
        const inserted = await db.query<{ at: number }>(
          `INSERT INTO devly_answers (run_id,seq,topic,item,choice,correct)
           VALUES ($1,$2,$3,$4,$5,$6)
           RETURNING floor(extract(epoch FROM answered_at)*1000)::float8 AS at`,
          [runId, history.length, topic, item, answer, correct]);
        history.push({ topic, item, correct, at: inserted.rows[0].at });
        feedback = { correct, explanation };
      }
    }

    const previous = (await db.query<RunSummary>(
      `SELECT r.id, r.archived_at AS ended, count(*)::int AS answers,
              count(*) FILTER (WHERE a.item < 2 AND a.correct)::int AS diagnostic,
              count(*) FILTER (WHERE a.item >= 5 AND a.correct)::int AS final,
              count(*) FILTER (WHERE a.item >= 5)::int AS "finalCount"
       FROM devly_runs r JOIN devly_answers a ON a.run_id = r.id
       WHERE r.learner = $1 AND r.archived_at IS NOT NULL
       GROUP BY r.id ORDER BY r.archived_at DESC LIMIT 10`, [learner])).rows;
    // Reconstruct this learner's starting model, oldest archived run first.
    // Do not send individual archived answers to the browser.
    let prior = initialModel();
    if (previous.length) {
      const archive = await db.query<Attempt & { run: string }>(
        `SELECT a.run_id AS run, a.topic, a.item, a.correct,
                floor(extract(epoch FROM a.answered_at)*1000)::float8 AS at
         FROM devly_answers a JOIN devly_runs r ON r.id = a.run_id
         WHERE r.learner = $1 AND r.id = ANY($2::uuid[]) ORDER BY a.seq`,
        [learner, previous.map(r => r.id)]);
      for (const run of [...previous].reverse()) {
        const records = archive.rows.filter(a => a.run === run.id);
        prior = forecast(records, prior).model;
      }
    }
    await db.query('COMMIT');
    return { runId, history, previous, feedback, prior };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

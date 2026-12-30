import type { Pool } from 'pg';
import type { Event } from '../mentor';

export async function mentorEvents(pool: Pool, learner: string, entry?: Pick<Event, 'id' | 'kind'>) {
  if (entry) {
    await pool.query(
      'INSERT INTO devly_mentor_events (learner,event_id,kind) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [learner, entry.id, entry.kind]);
  }
  return (await pool.query<Event>(
    `SELECT event_id AS id, kind, floor(extract(epoch FROM recorded_at)*1000)::float8 AS at
     FROM devly_mentor_events WHERE learner=$1 ORDER BY recorded_at DESC LIMIT 30`, [learner])).rows;
}

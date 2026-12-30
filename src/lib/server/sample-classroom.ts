import { bank } from './python-bank';
import type { PoolClient } from 'pg';
import { nextItem, type Attempt } from '../learning';

// Each local demo browser has its own class. Synthetic IDs never overlap with Firebase accounts.
export async function seedClassroom(db: PoolClient, workspace: string) {
  if (!workspace.startsWith('demo:')) throw new Error('Demo workspace required');
  await db.query('SELECT pg_advisory_xact_lock(87432,hashtext($1))',[workspace]);
  if ((await db.query('SELECT 1 FROM devly_classes WHERE workspace=$1 LIMIT 1',[workspace])).rowCount) return;
  const id = (await db.query<{id:string}>(
    `INSERT INTO devly_classes (workspace,title,instructor) VALUES ($1,'Python fundamentals','faculty') RETURNING id`,
    [workspace])).rows[0].id;
  await db.query(
    `INSERT INTO devly_assignments (class_id,title,target,published_at,due)
     VALUES ($1,'Python practice sprint',5,now()-interval '10 days',current_date+5)`,[id]);
  const labels = ['Asha','Dev','Fatima','Kiran','Neha','Ravi'];
  const responses = [
    '10110100111011111111110101100111',
    '1100100101001',
    '1111011111111111111111111111',
    '100001',
    '0111100111111011',
    '001011010001010',
  ];
  for (const [i,alias] of [...labels,'You'].entries()) {
    const learner = i === labels.length ? workspace : workspace + ':sample:' + i;
    await db.query(
      `INSERT INTO devly_enrollments (class_id,learner,alias,joined_at)
       VALUES ($1,$2,$3,now()-interval '10 days')`,[id,learner,alias]);
    if (learner === workspace) continue;
    const run = (await db.query<{id:string}>(
      "INSERT INTO devly_runs (learner,started_at) VALUES ($1,now()-interval '2 days') RETURNING id",[learner])).rows[0].id;
    const log: Attempt[] = [];
    for (const bit of responses[i]) {
      const step = nextItem(log);
      if (!step) break;
      const correct = bit === '1';
      log.push({...step,correct,at:log.length});
    }
    await db.query(
      `INSERT INTO devly_answers (run_id,seq,topic,item,choice,correct,answered_at)
       SELECT $1,a.at,a.topic,a.item,a.choice,a.correct,now()-interval '1 day'+a.at*interval '1 minute'
       FROM jsonb_to_recordset($2::jsonb) a(at int,topic int,item int,choice int,correct boolean)`,
      [run, JSON.stringify(log.map(a => {
        const key = bank[a.topic][a.item].key;
        return {...a,choice: a.correct ? key : (key+1)%3};
      }))]);
    for (const kind of [['bounds'],['syntax','syntax'],[],['type'],['name','bounds'],['bounds','type','bounds']][i]) {
      await db.query('INSERT INTO devly_mentor_events (learner,event_id,kind) VALUES ($1,gen_random_uuid(),$2)',[learner,kind]);
    }
  }
}

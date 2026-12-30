import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Pool } from 'pg';
import { NextRequest } from 'next/server';
import { GET } from '../src/app/api/learn/history/route';
import { classroom, classroomViewer, ClassroomError, type Viewer } from '../src/lib/server/classroom-store';
import { syncTrack } from '../src/lib/server/learning-store';
import { actionSchema, assignmentStatus, needsReview, reportCsv } from '../src/lib/classroom';
import { bank } from '../src/lib/server/python-bank';
import { nextItem } from '../src/lib/learning';

const password = readFileSync('.env.learn-demo', 'utf8').trim().split('=')[1];
const connectionString = 'postgresql://devly:' + password + '@127.0.0.1:15439/devly_demo';

test('only server configuration grants live admin access', async () => {
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'class-test';
  process.env.DEVLY_ADMIN_UID = 'owner';
  process.env.LEARNING_DATABASE_URL = connectionString;
  delete process.env.NEXT_PUBLIC_LEARNING_DEMO;
  assert.equal(classroomViewer('firebase:class-test:learner','admin').admin,false);
  assert.equal(classroomViewer('firebase:class-test:owner').admin,true);
  assert.throws(() => classroomViewer('firebase:elsewhere:owner'),ClassroomError);
  assert.equal((await GET(new NextRequest('http://localhost/api/learn/history?view=classroom&as=admin'))).status,401);
  assert.equal(actionSchema.safeParse({action:'create',title:'Python',instructor:'faculty',admin:true}).success,false);
});

test('classroom enrollment, scopes, progress, transfer and CSV safety', async () => {
  const workspace = 'test:' + randomUUID();
  const viewer = (uid: string): Viewer => ({workspace,learner:workspace + ':' + uid,uid,admin:uid==='admin',demo:false});
  const [admin,faculty,learner,peer,outsider] = ['admin','staff','student','peer','other'].map(viewer);
  const pool = new Pool({ connectionString });
  try {
    const create = {action:'create' as const,title:'Python',instructor:'staff'};
    await assert.rejects(classroom(pool,faculty,undefined,create),ClassroomError);
    const state = await classroom(pool,admin,undefined,create);
    const {id,invite} = state.classes[0];
    assert.equal((await classroom(pool,faculty,id)).role,'faculty');
    await assert.rejects(classroom(pool,outsider,id),ClassroomError);
    await assert.rejects(classroom(pool,{...admin,workspace:'elsewhere'},id),ClassroomError);
    await assert.rejects(classroom(pool,learner,undefined,{action:'join',invite:randomUUID().replaceAll('-',''),alias:'A'}),ClassroomError);
    await classroom(pool,peer,undefined,{action:'join',invite:invite!,alias:'Peer'});
    const mine = await classroom(pool,learner,undefined,{action:'join',invite:invite!,alias:'=test'});
    assert.equal(mine.students.length,1);
    assert.equal(mine.students[0].alias,'=test');
    assert.equal(mine.classes[0].invite,null);
    assert.ok(!JSON.stringify(mine).includes('Peer'));
    const teacher = await classroom(pool,faculty,id);
    assert.equal(teacher.students.length,2);
    assert.ok(reportCsv(teacher.students,[]).includes("'=test"));
    const publish = {action:'publish' as const, classId:id, title:'Task',due:'2099-12-31',target:1};
    await assert.rejects(classroom(pool,learner,id,publish),ClassroomError);
    await assert.rejects(classroom(pool,outsider,id,publish),ClassroomError);
    await assert.rejects(classroom(pool,faculty,id,{...publish,due:'2000-01-01'}),ClassroomError);

    let run = await syncTrack(pool,learner.learner);
    async function answer(correct: boolean) {
      const item = nextItem(run.history)!;
      const key = bank[item.topic][item.item].key;
      run = await syncTrack(pool,learner.learner,{action:'answer',runId:run.runId,version:run.history.length,
        ...item, answer:correct ? key : (key+1)%3});
    }
    for (let i=0;i<9;i++) await answer(true);
    const posted = await classroom(pool,faculty,id,publish);
    const task = posted.assignments[0];
    assert.equal((await classroom(pool,learner,id)).students[0].progress[task.id],undefined);
    await answer(false);
    await answer(false);
    const after = await classroom(pool,learner,id);
    assert.equal(after.students[0].diagnostic,8);
    assert.equal(needsReview(after.students[0]),true);
    assert.equal(after.students[0].progress[task.id],undefined);
    await answer(true);
    await syncTrack(pool,learner.learner,{action:'restart',runId:run.runId,version:run.history.length});
    const resumed = await classroom(pool,learner,id);
    assert.equal(resumed.students[0].progress[task.id],1);
    assert.equal(resumed.students[0].practice,0);
    assert.equal(assignmentStatus(task,0,'2100-01-01'),'Overdue');
    assert.equal(assignmentStatus(task,1,'2100-01-01'),'Complete');
    const archive = {action:'close' as const,classId:id,assignment:task.id,closed:true};
    await assert.rejects(classroom(pool,learner,id,archive),ClassroomError);
    await classroom(pool,faculty,id,archive);
    assert.equal((await classroom(pool,learner,id)).assignments.length,0);
    await classroom(pool,faculty,id,{...archive,closed:false});
    const transfer = {action:'transfer' as const,classId:id,instructor:outsider.uid};
    await assert.rejects(classroom(pool,faculty,id,transfer),ClassroomError);
    await classroom(pool,admin,id,transfer);
    await assert.rejects(classroom(pool,faculty,id),ClassroomError);
    assert.equal((await classroom(pool,outsider,id)).students.length,2);
    await classroom(pool,learner,id,{action:'leave',classId:id});
    await assert.rejects(classroom(pool,learner,id),ClassroomError);
    assert.equal((await classroom(pool,outsider,id)).students.length,1);
  } finally {
    await pool.query('DELETE FROM devly_classes WHERE workspace=$1',[workspace]);
    await pool.query('DELETE FROM devly_runs WHERE learner=$1',[learner.learner]);
    await pool.end();
  }
});

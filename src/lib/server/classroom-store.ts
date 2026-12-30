import type { Pool, PoolClient } from 'pg';
import type { Action, Assignment, Dashboard, ProctorEvent, ProctorSummaryRow, Room, Role, Student } from '../classroom';
import { seedClassroom } from './sample-classroom';

export type Viewer = { workspace: string; uid: string; learner: string; admin: boolean; demo: boolean };
export function classroomViewer(learner: string, demoRole: Role = 'faculty'): Viewer {
  if (learner.startsWith('demo:')) {
    return { workspace: learner, uid: demoRole, learner: demoRole === 'student' ? learner : learner + ':' + demoRole,
      admin: demoRole === 'admin', demo: true };
  }
  const prefix = 'firebase:' + process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID + ':';
  if (!learner.startsWith(prefix) || !process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) throw new ClassroomError(403);
  const uid = learner.slice(prefix.length);
  return { workspace: prefix, learner, uid, admin: !!uid && uid === process.env.DEVLY_ADMIN_UID, demo: false };
}

export class ClassroomError extends Error {
  constructor(public status: number, message = 'Class unavailable for this account.') { super(message); }
}

async function change(db: PoolClient, viewer: Viewer, action: Action) {
  const { workspace, admin, uid, learner } = viewer;
  if (action.action === 'create') {
    if (!admin) throw new ClassroomError(403);
    const result = await db.query<{id:string}>(
      'INSERT INTO devly_classes (workspace,title,instructor) VALUES ($1,$2,$3) RETURNING id',
      [workspace, action.title, action.instructor]);
    return result.rows[0].id;
  }
  if (action.action === 'join') {
    const result = await db.query<{id:string}>(
      `INSERT INTO devly_enrollments (class_id,learner,alias)
       SELECT id,$2,$3 FROM devly_classes WHERE workspace=$1 AND invite=$4
       ON CONFLICT (class_id, learner) DO UPDATE SET alias=excluded.alias RETURNING class_id AS id`,
      [workspace,learner,action.alias,action.invite]);
    if (!result.rowCount) throw new ClassroomError(404,'Check your class code.');
    return result.rows[0].id;
  }
  const id = action.classId;
  if (action.action === 'log_proctor_event') {
    const enrolled = await db.query<{ alias: string }>(
      `SELECT m.alias FROM devly_enrollments m
       JOIN devly_classes c ON c.id = m.class_id
       WHERE c.workspace = $1 AND m.class_id = $2 AND m.learner = $3`,
      [workspace, id, learner]
    );
    const manages = !enrolled.rowCount
      ? await db.query(
          'SELECT id FROM devly_classes WHERE workspace=$1 AND id=$2 AND (instructor=$3 OR $4)',
          [workspace, id, uid, admin]
        )
      : null;
    if (!enrolled.rowCount && !manages?.rowCount) throw new ClassroomError(403);
    if (action.assignment) {
      const owns = await db.query(
        'SELECT id FROM devly_assignments WHERE class_id=$1 AND id=$2',
        [id, action.assignment]
      );
      if (!owns.rowCount) throw new ClassroomError(404, 'Assignment unavailable.');
    }
    const alias = enrolled.rows[0]?.alias ?? (admin ? 'Admin (preview)' : 'Instructor (preview)');
    await db.query(
      `INSERT INTO devly_proctor_events (class_id, assignment_id, learner, alias, event_type, detail, score, total, violations)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        id,
        action.assignment ?? null,
        learner,
        alias,
        action.eventType,
        action.detail ?? '',
        action.score ?? null,
        action.total ?? null,
        action.violations ?? 0,
      ]
    );
    return id;
  }
  if (action.action === 'leave') {
    const result = await db.query(
      `DELETE FROM devly_enrollments m USING devly_classes c
       WHERE c.id=m.class_id AND c.workspace=$1 AND m.class_id=$2 AND m.learner=$3`,[workspace,id,learner]);
    if (!result.rowCount) throw new ClassroomError(403);
    return undefined;
  }
  const allowed = await db.query(
    'SELECT id FROM devly_classes WHERE workspace=$1 AND id=$2 AND (instructor=$3 OR $4) FOR UPDATE',
    [workspace,id,uid,admin]);
  if (!allowed.rowCount) throw new ClassroomError(403);
  if (action.action === 'transfer') {
    if (!admin) throw new ClassroomError(403);
    await db.query('UPDATE devly_classes SET instructor=$2 WHERE id=$1',[id,action.instructor]);
  } else if (action.action === 'rename') {
    await db.query('UPDATE devly_classes SET title=$2 WHERE id=$1',[id,action.title]);
  } else if (action.action === 'delete_class') {
    await db.query('DELETE FROM devly_classes WHERE workspace=$1 AND id=$2',[workspace,id]);
    return undefined;
  } else if (action.action === 'rotate_invite') {
    await db.query("UPDATE devly_classes SET invite=replace(gen_random_uuid()::text,'-','') WHERE id=$1",[id]);
  } else if (action.action === 'remove_student') {
    await db.query('DELETE FROM devly_enrollments WHERE class_id=$1 AND alias=$2',[id,action.alias]);
  } else if (action.action === 'publish') {
    if (action.due < new Date().toISOString().slice(0,10)) throw new ClassroomError(400,'Choose today or a later date in UTC.');
    await db.query(
      `INSERT INTO devly_assignments (class_id,title,target,due,subject,difficulty,topic_focus,min_pass_rate,instructions)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        id, action.title, action.target, action.due,
        action.subject ?? 'python',
        action.difficulty ?? 'standard',
        action.topicFocus ?? 'all',
        action.minPassRate ?? 60,
        action.instructions ?? '',
      ]);
  } else if (action.action === 'update_assignment') {
    const updated = await db.query(
      `UPDATE devly_assignments
       SET title = COALESCE($3, title),
           target = COALESCE($4, target),
           due = COALESCE($5, due),
           subject = COALESCE($6, subject),
           difficulty = COALESCE($7, difficulty),
           topic_focus = COALESCE($8, topic_focus),
           min_pass_rate = COALESCE($9, min_pass_rate),
           instructions = COALESCE($10, instructions)
       WHERE class_id=$1 AND id=$2`,
      [
        id, action.assignment,
        action.title ?? null,
        action.target ?? null,
        action.due ?? null,
        action.subject ?? null,
        action.difficulty ?? null,
        action.topicFocus ?? null,
        action.minPassRate ?? null,
        action.instructions ?? null,
      ]);
    if (!updated.rowCount) throw new ClassroomError(404,'Assignment unavailable.');
  } else if (action.action === 'delete_assignment') {
    const deleted = await db.query('DELETE FROM devly_assignments WHERE class_id=$1 AND id=$2',[id,action.assignment]);
    if (!deleted.rowCount) throw new ClassroomError(404,'Assignment unavailable.');
  } else if (action.action === 'clear_proctor_logs') {
    await db.query('DELETE FROM devly_proctor_events WHERE class_id=$1',[id]);
  } else {
    const updated = await db.query('UPDATE devly_assignments SET closed=$3 WHERE class_id=$1 AND id=$2',
      [id,action.assignment,action.closed]);
    if (!updated.rowCount) throw new ClassroomError(404,'Assignment unavailable.');
  }
  return id;
}

type Member = Omit<Student,'progress'> & { learner: string };
async function details(db: PoolClient, room: Room, learner: string, state: Dashboard) {
  const params = [room.id, room.manages, learner];
  const members = (await db.query<Member>(
    `SELECT m.learner, m.alias, max(a.answered_at) AS last,
       CASE WHEN count(*) FILTER (WHERE a.item<2)=8 THEN count(*) FILTER (WHERE a.item<2 AND a.correct)::int END AS diagnostic,
       CASE WHEN count(*) FILTER (WHERE a.item>=5)=8 THEN count(*) FILTER (WHERE a.item>=5 AND a.correct)::int END AS final,
       count(*) FILTER (WHERE a.item BETWEEN 2 AND 4)::int AS practice,
       count(*) FILTER (WHERE a.item BETWEEN 2 AND 4 AND a.correct)::int AS correct
     FROM devly_enrollments m
     LEFT JOIN devly_runs r ON r.learner=m.learner AND r.archived_at IS NULL
     LEFT JOIN devly_answers a ON a.run_id=r.id
     WHERE m.class_id=$1 AND ($2 OR m.learner=$3)
     GROUP BY m.learner,m.alias ORDER BY m.alias,m.learner`, params)).rows;
  state.assignments = (await db.query<Assignment>(
    `SELECT id,title,target,to_char(due,'YYYY-MM-DD') AS due,closed,
            COALESCE(subject,'python') AS subject,
            COALESCE(difficulty,'standard') AS difficulty,
            COALESCE(topic_focus,'all') AS "topicFocus",
            COALESCE(min_pass_rate,60)::int AS "minPassRate",
            COALESCE(instructions,'') AS instructions
     FROM devly_assignments
     WHERE class_id=$1 AND ($2 OR NOT closed) ORDER BY closed,due,published_at DESC`,params.slice(0,2))).rows;

  // An assignment counts only correct practice responses since publication and enrollment.
  // Replaying archived runs cannot double count an answer.
  const progress = (await db.query<{ learner: string; task: string; hits: number }>(
    `SELECT m.learner,t.id AS task,count(*)::int AS hits
     FROM devly_enrollments m JOIN devly_assignments t ON t.class_id=m.class_id
     JOIN devly_runs r ON r.learner=m.learner JOIN devly_answers a ON a.run_id=r.id
     WHERE m.class_id=$1 AND ($2 OR (m.learner=$3 AND NOT t.closed))
       AND a.item BETWEEN 2 AND 4 AND a.correct AND a.answered_at>=greatest(t.published_at,m.joined_at)
     GROUP BY m.learner,t.id`,params)).rows;
  state.students = members.map(({learner: key,...scores}) => ({
    ...scores, progress: Object.fromEntries(progress.filter(x => x.learner === key).map(x => [x.task,x.hits])),
  }));
  if (!room.manages) return;
  state.topics = (await db.query<Dashboard['topics'][number]>(
    `SELECT a.topic,count(*)::int AS attempts,count(*) FILTER (WHERE a.correct)::int AS hits
     FROM devly_enrollments m JOIN devly_runs r ON r.learner=m.learner AND r.archived_at IS NULL
     JOIN devly_answers a ON a.run_id=r.id AND a.item BETWEEN 2 AND 4
     WHERE m.class_id=$1 GROUP BY a.topic ORDER BY a.topic`,[room.id])).rows;
  state.mistakes = (await db.query<Dashboard['mistakes'][number]>(
    `SELECT e.kind,count(*)::int AS count FROM devly_enrollments m
     JOIN devly_mentor_events e ON e.learner=m.learner
     WHERE m.class_id=$1 AND e.recorded_at>=greatest(m.joined_at,now()-interval '30 days')
     GROUP BY e.kind ORDER BY count DESC,e.kind`,[room.id])).rows;
  state.proctorEvents = (await db.query<ProctorEvent>(
    `SELECT p.id, p.alias, p.assignment_id AS "assignmentId", a.title AS "assignmentTitle",
            p.event_type AS "eventType", p.detail, p.score, p.total, p.violations,
            p.recorded_at AS "recordedAt"
     FROM devly_proctor_events p
     LEFT JOIN devly_assignments a ON a.id = p.assignment_id
     WHERE p.class_id = $1
     ORDER BY p.recorded_at DESC
     LIMIT 120`, [room.id])).rows;
  state.proctorSummary = (await db.query<ProctorSummaryRow>(
    `SELECT p.alias,
            count(*) FILTER (WHERE p.event_type = 'start')::int AS attempts,
            max(p.score) FILTER (WHERE p.event_type IN ('completed','auto_submit','disqualified'))::int AS "bestScore",
            max(p.total) FILTER (WHERE p.event_type IN ('completed','auto_submit','disqualified'))::int AS "bestTotal",
            count(*) FILTER (WHERE p.event_type = 'tab_switch')::int AS "tabSwitches",
            count(*) FILTER (WHERE p.event_type = 'fullscreen_exit')::int AS "fullscreenExits",
            count(*) FILTER (WHERE p.event_type = 'window_blur')::int AS "windowBlurs",
            count(*) FILTER (WHERE p.event_type IN ('copy_attempt','paste_attempt'))::int AS "copyPasteAttempts",
            count(*) FILTER (WHERE p.event_type = 'shortcut_blocked')::int AS "shortcutsBlocked",
            count(*) FILTER (WHERE p.event_type = 'context_menu')::int AS "contextMenus",
            count(*) FILTER (WHERE p.event_type = 'disqualified')::int AS "disqualifiedCount",
            count(*) FILTER (WHERE p.event_type IN ('tab_switch','fullscreen_exit','window_blur','copy_attempt','paste_attempt','shortcut_blocked','context_menu'))::int AS "totalFlags",
            max(p.recorded_at) AS "lastEventAt"
     FROM devly_proctor_events p
     WHERE p.class_id = $1
     GROUP BY p.alias
     ORDER BY "disqualifiedCount" DESC, "totalFlags" DESC, p.alias`, [room.id])).rows;
}

export async function classroom(pool: Pool, viewer: Viewer, selected?: string, action?: Action): Promise<Dashboard> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    if (viewer.demo) await seedClassroom(db,viewer.workspace);
    if (action) selected = await change(db,viewer,action);
    const { workspace, uid, admin, learner } = viewer;
    const classes = (await db.query<Room>(
      `SELECT c.id,c.title,(c.instructor=$2 OR $3) AS manages,
          CASE WHEN $3 THEN c.instructor END AS instructor,
          CASE WHEN c.instructor=$2 OR $3 THEN c.invite END AS invite
       FROM devly_classes c WHERE c.workspace=$1 AND
         (c.instructor=$2 OR $3 OR EXISTS (SELECT 1 FROM devly_enrollments m WHERE m.class_id=c.id AND m.learner=$4))
       ORDER BY c.created_at,c.id`,[workspace,uid,admin,learner])).rows;
    const room = selected ? classes.find(c => c.id === selected) : classes[0];
    if (selected && !room) throw new ClassroomError(403);
    const state: Dashboard = {
      role: admin ? 'admin' : classes.some(c => c.manages) ? 'faculty' : 'student',
      demo: viewer.demo, classes, selected: room?.id, assignments: [], students: [], topics: [], mistakes: [],
    };
    if (room) await details(db,room,learner,state);
    await db.query('COMMIT');
    return state;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

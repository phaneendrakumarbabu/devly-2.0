import { planSchema } from '../../../../lib/placement';
import { placementPlan } from '../../../../lib/server/placement-store';
import { z } from 'zod';
import { actionSchema, roles } from '../../../../lib/classroom';
import { classroom, classroomViewer, ClassroomError } from '../../../../lib/server/classroom-store';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { authenticatedLearner } from '../../../../lib/server/learner';
import { mentorEvents } from '../../../../lib/server/mentor-store';
import { logSchema } from '../../../../lib/mentor';
import { changeSchema, StaleRun, syncTrack } from '../../../../lib/server/learning-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const connections = globalThis as typeof globalThis & { devlyPool?: Pool };
const cookie = 'devly_learning_demo';
const headers = { 'Cache-Control': 'private, no-store' };
const fail = (status: number) => new NextResponse(null, { status, headers });

async function handle(req: NextRequest) {
  const demo = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_LEARNING_DEMO === '1';
  const url = demo ? process.env.DEVLY_DEMO_URL : process.env.LEARNING_DATABASE_URL;
  if (!url) return fail(204);
  if (req.method === 'POST' && !req.headers.get('content-type')?.startsWith('application/json')) return fail(415);

  let learner: string;
  let session: string | undefined;
  if (demo) {
    const saved = req.cookies.get(cookie)?.value;
    if (saved && /^[a-f0-9-]{36}$/.test(saved)) session = saved;
    else if (req.method === 'GET') session = randomUUID();
    else return fail(401);
    learner = 'demo:' + session;
  } else {
    const verified = await authenticatedLearner(req);
    if (!verified) return fail(401);
    learner = verified;
  }

  const query = req.nextUrl.searchParams;
  const mentor = query.get('view') === 'mentor';
  const placement = query.get('view') === 'placement';
  const teaching = query.get('view') === 'classroom';
  const body = req.method === 'POST' ? await req.json().catch(() => null) : null;
  const plan = placement && req.method === 'POST' ? planSchema.safeParse(body) : null;
  if (plan && !plan.success) return fail(400);
  const parsed = !placement && !teaching && !mentor && req.method === 'POST' ? changeSchema.safeParse(body) : null;
  const entry = mentor && req.method === 'POST' ? logSchema.safeParse(body) : null;
  const action = teaching && req.method === 'POST' ? actionSchema.safeParse(body) : null;
  const preview = z.enum(roles).safeParse(demo ? query.get('as') ?? 'faculty' : 'student');
  const room = z.string().uuid().nullable().safeParse(query.get('room'));
  if (teaching && !demo && query.has('as')) return fail(403);
  if (!preview.success || !room.success || (action && !action.success)) return fail(400);
  if ((parsed && !parsed.success) || (entry && !entry.success)) return fail(400);
  try {
    const pool = connections.devlyPool ??= new Pool({
      connectionString: url, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 8000,
    });
    const state = placement ? await placementPlan(pool, learner, plan?.data) : teaching
      ? await classroom(pool, classroomViewer(learner, preview.data), room.data ?? undefined, action?.data)
      : mentor ? await mentorEvents(pool, learner, entry?.data)
      : await syncTrack(pool, learner, parsed?.data);
    const response = NextResponse.json(state, { headers });
    if (session && session !== req.cookies.get(cookie)?.value) {
      response.cookies.set(cookie, session, { httpOnly: true, sameSite: 'strict',
        path: '/api/learn/history', maxAge: 60 * 60 * 24 * 30 });
    }
    return response;
  } catch (error) {
    if (error instanceof ClassroomError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return fail(error instanceof StaleRun ? 409 : 503);
  }
}

export const GET = handle;
export const POST = handle;

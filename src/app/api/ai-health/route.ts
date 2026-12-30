import { NextRequest, NextResponse } from 'next/server';
import { getHealthStats } from '@/ai/diagnostics/health';
import { authenticatedLearner } from '@/lib/server/learner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req: NextRequest) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const adminUid = process.env.DEVLY_ADMIN_UID;
  const learner = await authenticatedLearner(req);
  if (!learner) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401, headers });
  }
  const prefix = projectId ? `firebase:${projectId}:` : '';
  const uid = prefix && learner.startsWith(prefix) ? learner.slice(prefix.length) : '';
  if (!adminUid || !uid || uid !== adminUid) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403, headers });
  }

  try {
    return NextResponse.json(getHealthStats(), { headers });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch AI health status' }, { status: 500, headers });
  }
}

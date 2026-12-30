import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export async function authenticatedLearner(req: Request) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return null;
  if (!projectId) return null;
  try {
    const name = 'devly-learning';
    const app = getApps().find(a => a.name === name) ?? initializeApp({ projectId }, name);
    const { uid } = await getAuth(app).verifyIdToken(token);
    return 'firebase:' + projectId + ':' + uid;
  } catch { return null; }
}

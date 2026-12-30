import {
  doc, getDoc, setDoc, onSnapshot,
  updateDoc, arrayUnion, arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

// ── Types ────────────────────────────────────────────────────────────────────

export interface DomainProgress {
  slug: string;
  completedSteps: string[];   // titles of completed roadmap steps
  quizPassed?: boolean;
  lastUpdated?: any;
}

// ── Firestore ref ─────────────────────────────────────────────────────────────

function pRef(uid: string, slug: string) {
  return doc(db, 'userProgress', uid, 'domains', slug);
}

// ── Real-time subscription ────────────────────────────────────────────────────

export function subscribeDomainProgress(
  uid: string,
  slug: string,
  cb: (p: DomainProgress) => void,
): () => void {
  return onSnapshot(pRef(uid, slug), snap => {
    cb(snap.exists()
      ? (snap.data() as DomainProgress)
      : { slug, completedSteps: [] },
    );
  });
}

// ── Write helpers ─────────────────────────────────────────────────────────────

export async function markStepCompleted(
  uid: string,
  slug: string,
  title: string,
): Promise<void> {
  const r = pRef(uid, slug);
  try {
    const snap = await getDoc(r);
    if (!snap.exists()) {
      await setDoc(r, { slug, completedSteps: [title], lastUpdated: serverTimestamp() });
    } else {
      await updateDoc(r, { completedSteps: arrayUnion(title), lastUpdated: serverTimestamp() });
    }
  } catch (e) {
    console.error('[domain-progress] markStepCompleted:', e);
  }
}

export async function unmarkStepCompleted(
  uid: string,
  slug: string,
  title: string,
): Promise<void> {
  try {
    await updateDoc(pRef(uid, slug), {
      completedSteps: arrayRemove(title),
      lastUpdated: serverTimestamp(),
    });
  } catch (e) {
    console.error('[domain-progress] unmarkStepCompleted:', e);
  }
}

export async function markQuizPassed(uid: string, slug: string): Promise<void> {
  const r = pRef(uid, slug);
  try {
    const snap = await getDoc(r);
    if (!snap.exists()) {
      await setDoc(r, { slug, completedSteps: [], quizPassed: true, lastUpdated: serverTimestamp() });
    } else {
      await updateDoc(r, { quizPassed: true, lastUpdated: serverTimestamp() });
    }
  } catch (e) {
    console.error('[domain-progress] markQuizPassed:', e);
  }
}

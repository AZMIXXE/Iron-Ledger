import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Routine, UserSettings, WorkoutSession } from '../types/workout';
import {
  sanitizeRoutineForStorage,
  sanitizeSettingsForStorage,
  sanitizeWorkoutForStorage,
} from '../utils/strength';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function tsToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function fetchUserSettings(uid: string): Promise<UserSettings | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return sanitizeSettingsForStorage({
      unit: d.unit,
      defaultRestSec: d.defaultRestSec,
      formula: d.formula,
      soundEnabled: d.soundEnabled,
      sampleSeeded: d.sampleSeeded,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserSettings(
  uid: string,
  settings: UserSettings,
  isCreate: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  const clean = sanitizeSettingsForStorage(settings);
  try {
    if (isCreate) {
      await setDoc(doc(db, 'users', uid), {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchUserRoutines(uid: string): Promise<Routine[]> {
  const path = `users/${uid}/routines`;
  try {
    const q = query(
      collection(db, 'users', uid, 'routines'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          notes: String(d.notes ?? ''),
          exercises: Array.isArray(d.exercises) ? d.exercises : [],
          createdAtIso: tsToIso(d.createdAt),
          updatedAtIso: tsToIso(d.updatedAt),
        } as Routine;
      })
      .sort((a, b) => new Date(b.updatedAtIso).getTime() - new Date(a.updatedAtIso).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRoutineToCloud(
  uid: string,
  routine: Routine,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/routines/${routine.id}`;
  const clean = sanitizeRoutineForStorage(routine);
  try {
    const ref = doc(db, 'users', uid, 'routines', routine.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteRoutineFromCloud(uid: string, routineId: string): Promise<void> {
  const path = `users/${uid}/routines/${routineId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'routines', routineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserWorkouts(uid: string): Promise<WorkoutSession[]> {
  const path = `users/${uid}/workouts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'workouts'),
      where('ownerId', '==', uid),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          routineId: String(d.routineId ?? ''),
          name: String(d.name ?? ''),
          notes: String(d.notes ?? ''),
          startedAt: String(d.startedAt ?? ''),
          completedAt: String(d.completedAt ?? ''),
          durationSec: Number(d.durationSec ?? 0),
          totalVolumeKg: Number(d.totalVolumeKg ?? 0),
          totalSets: Number(d.totalSets ?? 0),
          prCount: Number(d.prCount ?? 0),
          exercises: Array.isArray(d.exercises) ? d.exercises : [],
        } as WorkoutSession;
      })
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWorkoutToCloud(uid: string, workout: WorkoutSession): Promise<void> {
  const path = `users/${uid}/workouts/${workout.id}`;
  const clean = sanitizeWorkoutForStorage(workout);
  try {
    await setDoc(doc(db, 'users', uid, 'workouts', workout.id), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteWorkoutFromCloud(uid: string, workoutId: string): Promise<void> {
  const path = `users/${uid}/workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleBatchToCloud(
  uid: string,
  routines: Routine[],
  workouts: WorkoutSession[],
  settings: UserSettings,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    // Keep initial seed compact (all routines + up to 10 recent workouts) to stay lean on quota
    const limitedWorkouts = workouts.slice(0, 7);
    for (const r of routines) {
      const ref = doc(db, 'users', uid, 'routines', r.id);
      batch.set(ref, {
        ownerId: uid,
        ...sanitizeRoutineForStorage(r),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const w of limitedWorkouts) {
      const ref = doc(db, 'users', uid, 'workouts', w.id);
      batch.set(ref, {
        ownerId: uid,
        ...sanitizeWorkoutForStorage(w),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const cleanSettings = sanitizeSettingsForStorage({ ...settings, sampleSeeded: true });
    batch.set(doc(db, 'users', uid), {
      ownerId: uid,
      ...cleanSettings,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

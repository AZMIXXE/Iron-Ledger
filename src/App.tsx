import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Clock,
  Dumbbell,
  LayoutDashboard,
  ListChecks,
  LogIn,
  Play,
  Settings,
  Timer,
} from 'lucide-react';
import { getExerciseById } from './data/exercises';
import { createSeedRoutines, createSeedWorkouts, DEFAULT_SETTINGS } from './data/seedData';
import {
  auth,
  deleteRoutineFromCloud,
  deleteWorkoutFromCloud,
  fetchUserRoutines,
  fetchUserSettings,
  fetchUserWorkouts,
  saveRoutineToCloud,
  saveWorkoutToCloud,
  seedSampleBatchToCloud,
  signInWithGoogle,
  signOutAccount,
  upsertUserSettings,
} from './lib/firebase';
import type {
  ActiveWorkout,
  AppView,
  RestTimerState,
  Routine,
  UserSettings,
  WorkoutSession,
} from './types/workout';
import {
  calculateWorkoutTotals,
  formatCountdown,
  getPreviousExerciseSets,
} from './utils/strength';
import { playTimerChime } from './utils/sound';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { OverviewView } from './components/OverviewView';
import { ProgressView } from './components/ProgressView';
import { RestTimerBar } from './components/RestTimerBar';
import { RoutineBuilderModal } from './components/RoutineBuilderModal';
import { RoutinesView } from './components/RoutinesView';
import { SettingsModal } from './components/SettingsModal';
import { WorkoutLoggerView } from './components/WorkoutLoggerView';

const STORAGE_KEYS = {
  routines: 'ironledger_routines_v1',
  workouts: 'ironledger_workouts_v1',
  settings: 'ironledger_settings_v1',
  active: 'ironledger_active_workout_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // storage quota ignored
  }
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'routines', label: 'Routines', icon: ListChecks },
  { id: 'log', label: 'Log Workout', icon: Dumbbell },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'history', label: 'History', icon: Clock },
];

function IronLedgerApp() {
  const [view, setView] = useState<AppView>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [hasSettingsDoc, setHasSettingsDoc] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [settings, setSettings] = useState<UserSettings>(() =>
    readStorage<UserSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  );
  const [routines, setRoutines] = useState<Routine[]>(() => {
    const saved = readStorage<Routine[] | null>(STORAGE_KEYS.routines, null);
    return saved ?? createSeedRoutines();
  });
  const [workouts, setWorkouts] = useState<WorkoutSession[]>(() => {
    const saved = readStorage<WorkoutSession[] | null>(STORAGE_KEYS.workouts, null);
    return saved ?? createSeedWorkouts();
  });
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(() =>
    readStorage<ActiveWorkout | null>(STORAGE_KEYS.active, null),
  );

  const [lastCompleted, setLastCompleted] = useState<WorkoutSession | null>(null);
  const [selectedProgressExercise, setSelectedProgressExercise] = useState('barbell-bench-press');
  const [routineModalState, setRoutineModalState] = useState<{
    open: boolean;
    editing: Routine | null;
  }>({ open: false, editing: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [timer, setTimer] = useState<RestTimerState | null>(null);
  const soundEnabledRef = useRef(settings.soundEnabled);
  soundEnabledRef.current = settings.soundEnabled;

  // Brief inline notice helper
  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Persist local mode data automatically when signed out
  useEffect(() => {
    if (!user) {
      writeStorage(STORAGE_KEYS.settings, settings);
    }
  }, [settings, user]);

  useEffect(() => {
    if (!user) {
      writeStorage(STORAGE_KEYS.routines, routines);
    }
  }, [routines, user]);

  useEffect(() => {
    if (!user) {
      writeStorage(STORAGE_KEYS.workouts, workouts);
    }
  }, [workouts, user]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.active, activeWorkout);
  }, [activeWorkout]);

  // Escape key closes open dialogs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (routineModalState.open) setRoutineModalState({ open: false, editing: null });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen, routineModalState.open]);

  // Firebase Auth listener & cloud hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setHasSettingsDoc(false);
        setSettings(readStorage<UserSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
        setRoutines(readStorage<Routine[] | null>(STORAGE_KEYS.routines, null) ?? createSeedRoutines());
        setWorkouts(
          readStorage<WorkoutSession[] | null>(STORAGE_KEYS.workouts, null) ?? createSeedWorkouts(),
        );
        return;
      }

      setCloudBusy(true);
      try {
        const [cloudSettings, cloudRoutines, cloudWorkouts] = await Promise.all([
          fetchUserSettings(nextUser.uid),
          fetchUserRoutines(nextUser.uid),
          fetchUserWorkouts(nextUser.uid),
        ]);
        if (cloudSettings) {
          setHasSettingsDoc(true);
          setSettings(cloudSettings);
        } else {
          setHasSettingsDoc(false);
          const freshSettings: UserSettings = { ...DEFAULT_SETTINGS, sampleSeeded: false };
          await upsertUserSettings(nextUser.uid, freshSettings, true);
          setHasSettingsDoc(true);
          setSettings(freshSettings);
        }
        setRoutines(cloudRoutines);
        setWorkouts(cloudWorkouts);
      } catch (err) {
        console.error(err);
        showNotice('Could not sync cloud data. Check permissions or try signing in again.');
      } finally {
        setCloudBusy(false);
      }
    });
    return unsub;
  }, [showNotice]);

  // Drift-free rest countdown timer loop
  useEffect(() => {
    if (!timer || !timer.isRunning || !timer.endTimestampMs) return;
    const endMs = timer.endTimestampMs;

    const tick = () => {
      const rem = Math.ceil((endMs - Date.now()) / 1000);
      if (rem <= 0) {
        setTimer((prev) =>
          prev
            ? { ...prev, remainingSec: 0, isRunning: false, isFinished: true, endTimestampMs: null }
            : null,
        );
        if (soundEnabledRef.current) {
          playTimerChime();
        }
      } else {
        setTimer((prev) => (prev && prev.remainingSec !== rem ? { ...prev, remainingSec: rem } : prev));
      }
    };

    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [timer?.isRunning, timer?.endTimestampMs]);

  const startRestTimer = useCallback((sec: number, exerciseName: string) => {
    const cleanSec = Math.max(5, Math.min(600, Math.round(sec)));
    setTimer({
      remainingSec: cleanSec,
      totalSec: cleanSec,
      isRunning: true,
      isFinished: false,
      exerciseName,
      endTimestampMs: Date.now() + cleanSec * 1000,
    });
  }, []);

  const toggleTimerPause = useCallback(() => {
    setTimer((prev) => {
      if (!prev || prev.isFinished) return prev;
      if (prev.isRunning) {
        return { ...prev, isRunning: false, endTimestampMs: null };
      }
      return {
        ...prev,
        isRunning: true,
        endTimestampMs: Date.now() + prev.remainingSec * 1000,
      };
    });
  }, []);

  const adjustTimer = useCallback((deltaSec: number) => {
    setTimer((prev) => {
      if (!prev) return prev;
      const nextRemaining = Math.max(0, Math.min(600, prev.remainingSec + deltaSec));
      if (nextRemaining === 0) {
        return {
          ...prev,
          remainingSec: 0,
          isRunning: false,
          isFinished: true,
          endTimestampMs: null,
        };
      }
      const nextTotal = Math.max(prev.totalSec, nextRemaining);
      return {
        ...prev,
        remainingSec: nextRemaining,
        totalSec: nextTotal,
        isFinished: false,
        isRunning: prev.isRunning || prev.isFinished,
        endTimestampMs:
          prev.isRunning || prev.isFinished ? Date.now() + nextRemaining * 1000 : null,
      };
    });
  }, []);

  const handleUpdateSettings = async (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (user) {
      try {
        await upsertUserSettings(user.uid, next, !hasSettingsDoc);
        setHasSettingsDoc(true);
      } catch (err) {
        console.error(err);
        showNotice('Could not save settings to cloud.');
      }
    }
  };

  const handleSaveRoutine = async (
    payload: Omit<Routine, 'createdAtIso' | 'updatedAtIso'>,
    isNew: boolean,
  ) => {
    const nowIso = new Date().toISOString();
    const existing = routines.find((r) => r.id === payload.id);
    const full: Routine = {
      ...payload,
      createdAtIso: existing?.createdAtIso ?? nowIso,
      updatedAtIso: nowIso,
    };

    setRoutines((prev) =>
      isNew ? [full, ...prev] : prev.map((r) => (r.id === full.id ? full : r)),
    );
    setRoutineModalState({ open: false, editing: null });
    showNotice(isNew ? `Saved routine "${full.name}".` : `Updated "${full.name}".`);

    if (user) {
      try {
        await saveRoutineToCloud(user.uid, full, isNew);
      } catch (err) {
        console.error(err);
        showNotice('Failed to save routine to cloud.');
      }
    }
  };

  const handleDuplicateRoutine = async (routine: Routine) => {
    const nowIso = new Date().toISOString();
    const copy: Routine = {
      ...routine,
      id: `routine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${routine.name.slice(0, 72)} (Copy)`,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    setRoutines((prev) => [copy, ...prev]);
    showNotice(`Duplicated "${routine.name}".`);
    if (user) {
      try {
        await saveRoutineToCloud(user.uid, copy, true);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteRoutine = async (routineId: string) => {
    setRoutines((prev) => prev.filter((r) => r.id !== routineId));
    showNotice('Routine deleted.');
    if (user) {
      try {
        await deleteRoutineFromCloud(user.uid, routineId);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const startEmptyWorkout = () => {
    setLastCompleted(null);
    setActiveWorkout({
      id: `workout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      routineId: '',
      name: 'Open Session',
      notes: '',
      startedAt: new Date().toISOString(),
      exercises: [],
    });
    setView('log');
  };

  const startWorkoutFromRoutine = (routine: Routine) => {
    setLastCompleted(null);
    const exercises = routine.exercises.map((re) => {
      const prevSets = getPreviousExerciseSets(workouts, re.exerciseId);
      const def = getExerciseById(re.exerciseId);
      const sets = Array.from({ length: re.targetSets }, (_, i) => {
        const ref = prevSets[i] ?? prevSets[0];
        const parsedRep = Number(String(re.targetReps).split('-')[0]) || ref?.reps || 8;
        return {
          id: `set-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          weightKg: ref?.weightKg ?? 0,
          reps: ref?.reps ?? parsedRep,
          completed: false,
          isWarmup: false,
          rpe: null,
        };
      });
      return {
        exerciseId: re.exerciseId,
        restSec: re.restSec || def?.defaultRestSec || settings.defaultRestSec,
        sets,
      };
    });

    setActiveWorkout({
      id: `workout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      routineId: routine.id,
      name: routine.name,
      notes: '',
      startedAt: new Date().toISOString(),
      exercises,
    });
    setView('log');
  };

  const handleFinishWorkout = async () => {
    if (!activeWorkout) return;
    const completedAt = new Date().toISOString();
    const durationSec = Math.max(
      1,
      Math.round((new Date(completedAt).getTime() - new Date(activeWorkout.startedAt).getTime()) / 1000),
    );
    const totals = calculateWorkoutTotals(activeWorkout, workouts, settings.formula);
    const filteredExercises = activeWorkout.exercises
      .map((ex) => ({
        ...ex,
        sets: ex.sets.filter((s) => s.completed),
      }))
      .filter((ex) => ex.sets.length > 0);

    const session: WorkoutSession = {
      id: activeWorkout.id,
      routineId: activeWorkout.routineId,
      name: activeWorkout.name.trim() || 'Workout',
      notes: activeWorkout.notes.trim(),
      startedAt: activeWorkout.startedAt,
      completedAt,
      durationSec,
      totalVolumeKg: totals.totalVolumeKg,
      totalSets: totals.totalSets,
      prCount: totals.prCount,
      exercises: filteredExercises,
    };

    setWorkouts((prev) => [session, ...prev]);
    setActiveWorkout(null);
    setTimer(null);
    setLastCompleted(session);

    if (user) {
      try {
        await saveWorkoutToCloud(user.uid, session);
      } catch (err) {
        console.error(err);
        showNotice('Workout saved locally, but cloud sync failed.');
      }
    }
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
    showNotice('Workout removed from history.');
    if (user) {
      try {
        await deleteWorkoutFromCloud(user.uid, workoutId);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSignIn = async () => {
    setCloudBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      showNotice('Sign-in was cancelled or blocked.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setSettingsOpen(false);
    showNotice('Signed out. Viewing local data.');
  };

  const handleLoadSampleToCloud = async () => {
    if (!user) return;
    setCloudBusy(true);
    try {
      const sampleRoutines = createSeedRoutines();
      const sampleWorkouts = createSeedWorkouts();
      await seedSampleBatchToCloud(user.uid, sampleRoutines, sampleWorkouts, settings);
      const [r, w] = await Promise.all([fetchUserRoutines(user.uid), fetchUserWorkouts(user.uid)]);
      setRoutines(r);
      setWorkouts(w);
      setHasSettingsDoc(true);
      setSettings((prev) => ({ ...prev, sampleSeeded: true }));
      showNotice('Sample routines and recent workouts added.');
    } catch (err) {
      console.error(err);
      showNotice('Failed to load sample data.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleResetLocalDemo = () => {
    const r = createSeedRoutines();
    const w = createSeedWorkouts();
    setRoutines(r);
    setWorkouts(w);
    setSettings(DEFAULT_SETTINGS);
    setActiveWorkout(null);
    setTimer(null);
    showNotice('Sample routines and training history restored.');
  };

  const handleExportJson = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      settings,
      routines,
      workouts,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iron-ledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInspectExercise = (exerciseId: string) => {
    setSelectedProgressExercise(exerciseId);
    setView('progress');
  };

  const activeNavHighlight = useMemo(() => view, [view]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F6F7F9] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#E4E7EC]">
        <div className="px-6 h-16 flex items-center border-b border-[#F2F4F7]">
          <button
            type="button"
            onClick={() => setView('overview')}
            className="text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Iron Ledger
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeNavHighlight === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#F2F4F7] text-[#111827]'
                    : 'text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#1D4ED8]' : 'text-[#667085]'}`} />
                <span>{label}</span>
                {id === 'log' && activeWorkout && (
                  <span className="ml-auto text-[11px] font-mono text-[#0F766E]">Live</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active rest timer compact indicator in sidebar */}
        {timer && view !== 'log' && (
          <div className="mx-3 mb-3 p-3 rounded-lg bg-[#111827] text-white">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#93C5FD]">
                <Timer className="w-3.5 h-3.5" />
                Rest
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {timer.isFinished ? 'Done' : formatCountdown(timer.remainingSec)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setView('log')}
              className="mt-2 w-full py-1 text-xs font-medium text-[#111827] bg-white rounded hover:bg-[#E5E7EB] transition-colors"
            >
              Return to session
            </button>
          </div>
        )}

        {/* Sidebar footer */}
        <div className="p-3 border-t border-[#EAECF0] space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center p-0.5 bg-[#F2F4F7] rounded-md">
              {(['lb', 'kg'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUpdateSettings({ unit: u })}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors ${
                    settings.unit === u
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="p-2 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {authReady && (
            user ? (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="w-full px-3 py-2 rounded-lg bg-[#F9FAFB] border border-[#EAECF0] text-left hover:bg-[#F2F4F7] transition-colors"
              >
                <div className="text-xs font-medium text-[#111827] truncate">
                  {user.displayName || 'Account'}
                </div>
                <div className="text-[11px] text-[#667085] truncate">Cloud synced</div>
              </button>
            ) : (
              <button
                type="button"
                disabled={cloudBusy}
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#111827] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in to sync
              </button>
            )
          )}
        </div>
      </aside>

      {/* Mobile Header (56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white border-b border-[#E4E7EC] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setView('overview')}
          className="text-base font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Iron Ledger
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="p-2 rounded-lg text-[#4B5563] hover:bg-[#F3F4F6]"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => (activeWorkout ? setView('log') : startEmptyWorkout())}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111827] rounded-lg whitespace-nowrap"
          >
            <Play className="w-3 h-3" />
            {activeWorkout ? 'Active' : 'Log'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-60 pb-20 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {notice && (
            <div
              role="status"
              className="mb-4 px-4 py-2.5 rounded-lg bg-[#111827] text-white text-xs font-medium flex items-center justify-between gap-4"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-[#9CA3AF] hover:text-white text-xs"
              >
                Dismiss
              </button>
            </div>
          )}

          {view === 'overview' && (
            <OverviewView
              routines={routines}
              workouts={workouts}
              activeWorkout={activeWorkout}
              unit={settings.unit}
              formula={settings.formula}
              onStartRoutine={startWorkoutFromRoutine}
              onStartEmpty={startEmptyWorkout}
              onResumeWorkout={() => setView('log')}
              onCreateRoutine={() => setRoutineModalState({ open: true, editing: null })}
              onNavigate={setView}
              onInspectExercise={handleInspectExercise}
            />
          )}

          {view === 'routines' && (
            <RoutinesView
              routines={routines}
              workouts={workouts}
              onStartRoutine={startWorkoutFromRoutine}
              onCreateRoutine={() => setRoutineModalState({ open: true, editing: null })}
              onEditRoutine={(r) => setRoutineModalState({ open: true, editing: r })}
              onDuplicateRoutine={handleDuplicateRoutine}
              onDeleteRoutine={handleDeleteRoutine}
            />
          )}

          {view === 'log' && (
            <WorkoutLoggerView
              activeWorkout={activeWorkout}
              routines={routines}
              workouts={workouts}
              lastCompleted={lastCompleted}
              unit={settings.unit}
              formula={settings.formula}
              defaultRestSec={settings.defaultRestSec}
              timer={timer}
              soundEnabled={settings.soundEnabled}
              onStartEmpty={startEmptyWorkout}
              onStartRoutine={startWorkoutFromRoutine}
              onUpdateActive={(updater) =>
                setActiveWorkout((prev) => (prev ? updater(prev) : prev))
              }
              onFinishWorkout={handleFinishWorkout}
              onDiscardWorkout={() => {
                setActiveWorkout(null);
                setTimer(null);
                showNotice('Workout discarded.');
              }}
              onClearLastCompleted={() => setLastCompleted(null)}
              onStartRestTimer={startRestTimer}
              onToggleSound={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              onToggleTimerPause={toggleTimerPause}
              onAdjustTimer={adjustTimer}
              onDismissTimer={() => setTimer(null)}
              onViewHistory={() => setView('history')}
              onViewProgress={() => setView('progress')}
            />
          )}

          {view === 'progress' && (
            <ProgressView
              workouts={workouts}
              unit={settings.unit}
              formula={settings.formula}
              selectedExerciseId={selectedProgressExercise}
              onSelectExercise={setSelectedProgressExercise}
              onChangeFormula={(f) => handleUpdateSettings({ formula: f })}
            />
          )}

          {view === 'history' && (
            <HistoryView
              workouts={workouts}
              unit={settings.unit}
              formula={settings.formula}
              onDeleteWorkout={handleDeleteWorkout}
              onInspectExercise={handleInspectExercise}
            />
          )}

          {/* Compact floating rest timer on non-log mobile views */}
          {timer && view !== 'log' && (
            <div className="lg:hidden fixed bottom-16 inset-x-3 z-20">
              <RestTimerBar
                timer={timer}
                soundEnabled={settings.soundEnabled}
                onToggleSound={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                onTogglePause={toggleTimerPause}
                onAdjust={adjustTimer}
                onStartPreset={(sec) => startRestTimer(sec, timer.exerciseName)}
                onDismiss={() => setTimer(null)}
                compact
              />
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav (56px -> 112px total sticky height = 13.2% of 844px viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#E4E7EC] grid grid-cols-5"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeNavHighlight === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-[#1D4ED8]' : 'text-[#667085]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[64px]">
                {id === 'log' ? 'Log' : label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {routineModalState.open && (
        <RoutineBuilderModal
          initialRoutine={routineModalState.editing}
          defaultRestSec={settings.defaultRestSec}
          onSave={handleSaveRoutine}
          onClose={() => setRoutineModalState({ open: false, editing: null })}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          user={user}
          cloudBusy={cloudBusy}
          onUpdateSettings={handleUpdateSettings}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onLoadSampleData={handleLoadSampleToCloud}
          onExportJson={handleExportJson}
          onResetLocalDemo={handleResetLocalDemo}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <IronLedgerApp />
    </ErrorBoundary>
  );
}

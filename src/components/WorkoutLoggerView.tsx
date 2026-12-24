import { useEffect, useMemo, useState } from 'react';
import { Check, Play, Plus, Timer, Trash2, Trophy } from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import type {
  ActiveWorkout,
  LoggedSet,
  OneRmFormula,
  RestTimerState,
  Routine,
  WeightUnit,
  WorkoutSession,
} from '../types/workout';
import {
  calculateWorkoutTotals,
  displayToKg,
  estimateOneRm,
  formatDuration,
  formatElapsedClock,
  formatVolume,
  formatWeight,
  getHistoricalBestE1rm,
  getPreviousExerciseSets,
  isSetNewPR,
  kgToDisplay,
} from '../utils/strength';
import { ExercisePickerModal } from './ExercisePickerModal';
import { RestTimerBar } from './RestTimerBar';

interface WorkoutLoggerViewProps {
  activeWorkout: ActiveWorkout | null;
  routines: Routine[];
  workouts: WorkoutSession[];
  lastCompleted: WorkoutSession | null;
  unit: WeightUnit;
  formula: OneRmFormula;
  defaultRestSec: number;
  timer: RestTimerState | null;
  soundEnabled: boolean;
  onStartEmpty: () => void;
  onStartRoutine: (routine: Routine) => void;
  onUpdateActive: (updater: (prev: ActiveWorkout) => ActiveWorkout) => void;
  onFinishWorkout: () => void;
  onDiscardWorkout: () => void;
  onClearLastCompleted: () => void;
  onStartRestTimer: (sec: number, exerciseName: string) => void;
  onToggleSound: () => void;
  onToggleTimerPause: () => void;
  onAdjustTimer: (deltaSec: number) => void;
  onDismissTimer: () => void;
  onViewHistory: () => void;
  onViewProgress: () => void;
}

export function WorkoutLoggerView({
  activeWorkout,
  routines,
  workouts,
  lastCompleted,
  unit,
  formula,
  defaultRestSec,
  timer,
  soundEnabled,
  onStartEmpty,
  onStartRoutine,
  onUpdateActive,
  onFinishWorkout,
  onDiscardWorkout,
  onClearLastCompleted,
  onStartRestTimer,
  onToggleSound,
  onToggleTimerPause,
  onAdjustTimer,
  onDismissTimer,
  onViewHistory,
  onViewProgress,
}: WorkoutLoggerViewProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSec(0);
      return;
    }
    const startMs = new Date(activeWorkout.startedAt).getTime();
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout]);

  const liveTotals = useMemo(() => {
    if (!activeWorkout) return { totalVolumeKg: 0, totalSets: 0, prCount: 0 };
    return calculateWorkoutTotals(activeWorkout, workouts, formula);
  }, [activeWorkout, workouts, formula]);

  // Post-workout completion summary
  if (!activeWorkout && lastCompleted) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#111827]">Workout Logged</h1>
          <p className="mt-1 text-sm text-[#667085]">{lastCompleted.name}</p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 border border-[#E4E7EC] rounded-xl divide-x divide-y sm:divide-y-0 divide-[#EAECF0]">
            <div className="p-3.5">
              <div className="text-xs text-[#667085]">Duration</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#111827] tabular-nums">
                {formatDuration(lastCompleted.durationSec)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-[#667085]">Volume</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#111827] tabular-nums">
                {formatVolume(lastCompleted.totalVolumeKg, unit, true)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-[#667085]">Sets</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#111827] tabular-nums">
                {lastCompleted.totalSets}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-[#667085]">New PRs</div>
              <div className="mt-1 font-mono text-base font-semibold text-[#0F766E] tabular-nums">
                {lastCompleted.prCount}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClearLastCompleted();
                onViewHistory();
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors"
            >
              View in History
            </button>
            <button
              type="button"
              onClick={() => {
                onClearLastCompleted();
                onViewProgress();
              }}
              className="px-4 py-2 text-sm font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors"
            >
              See PR Charts
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Empty launcher state
  if (!activeWorkout) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Log Workout</h1>
            <p className="mt-1 text-sm text-[#667085]">
              Start from a saved routine or log sets freely with the built-in rest countdown timer.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartEmpty}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Start Empty Workout
          </button>
        </div>

        {/* Standalone quick timer launcher */}
        {timer ? (
          <RestTimerBar
            timer={timer}
            soundEnabled={soundEnabled}
            onToggleSound={onToggleSound}
            onTogglePause={onToggleTimerPause}
            onAdjust={onAdjustTimer}
            onStartPreset={(sec) => onStartRestTimer(sec, 'Standalone rest')}
            onDismiss={onDismissTimer}
          />
        ) : (
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F2F4F7] text-[#111827] flex items-center justify-center shrink-0">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#111827]">Quick rest timer</div>
                <div className="text-xs text-[#667085]">
                  Countdown starts automatically whenever you complete a set.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[60, 90, 120, 180].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onStartRestTimer(sec, 'Rest timer')}
                  className="px-3 py-1.5 text-xs font-mono tabular-nums text-[#374151] bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg hover:bg-[#111827] hover:text-white hover:border-[#111827] transition-colors"
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="text-sm font-semibold text-[#111827] mb-3">Start from a routine</h2>
          {routines.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D0D5DD] bg-white p-10 text-center text-sm text-[#667085]">
              No routines created yet. Use &ldquo;Start Empty Workout&rdquo; above or create a routine first.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {routines.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#111827]">{r.name}</h3>
                    <p className="mt-1 text-xs text-[#667085]">
                      {r.exercises.length} exercises ·{' '}
                      {r.exercises.reduce((sum, e) => sum + e.targetSets, 0)} planned sets
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartRoutine(r)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Start {r.name}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const handleSetChange = (
    exIdx: number,
    setIdx: number,
    patch: Partial<LoggedSet>,
  ) => {
    setFinishError(null);
    onUpdateActive((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)),
            }
          : ex,
      ),
    }));
  };

  const handleToggleComplete = (exIdx: number, setIdx: number) => {
    const exercise = activeWorkout.exercises[exIdx];
    const targetSet = exercise.sets[setIdx];
    const willComplete = !targetSet.completed;
    handleSetChange(exIdx, setIdx, { completed: willComplete });

    if (willComplete) {
      const def = getExerciseById(exercise.exerciseId);
      onStartRestTimer(exercise.restSec || defaultRestSec, def?.name ?? 'Rest timer');
    }
  };

  const handleAddSet = (exIdx: number) => {
    onUpdateActive((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: LoggedSet = {
          id: `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          weightKg: last?.weightKg ?? 0,
          reps: last?.reps ?? 0,
          completed: false,
          isWarmup: false,
          rpe: null,
        };
        return { ...ex, sets: [...ex.sets, nextSet].slice(0, 30) };
      }),
    }));
  };

  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    onUpdateActive((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) =>
        i === exIdx ? { ...ex, sets: ex.sets.filter((_, j) => j !== setIdx) } : ex,
      ),
    }));
  };

  const handleAddExercises = (ids: string[]) => {
    onUpdateActive((prev) => {
      const newBlocks = ids.map((id) => {
        const def = getExerciseById(id);
        const prevSets = getPreviousExerciseSets(workouts, id);
        const initialSet: LoggedSet = {
          id: `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          weightKg: prevSets[0]?.weightKg ?? 0,
          reps: prevSets[0]?.reps ?? 8,
          completed: false,
          isWarmup: false,
          rpe: null,
        };
        return {
          exerciseId: id,
          restSec: def?.defaultRestSec ?? defaultRestSec,
          sets: [initialSet],
        };
      });
      return { ...prev, exercises: [...prev.exercises, ...newBlocks].slice(0, 25) };
    });
    setPickerOpen(false);
  };

  const handleRemoveExercise = (exIdx: number) => {
    onUpdateActive((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((_, i) => i !== exIdx),
    }));
  };

  const handleFinishClick = () => {
    if (liveTotals.totalSets === 0) {
      setFinishError('Complete at least one set before finishing this workout.');
      return;
    }
    setFinishError(null);
    onFinishWorkout();
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Live Session Header */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label htmlFor="active-workout-title" className="sr-only">
              Workout title
            </label>
            <input
              id="active-workout-title"
              type="text"
              maxLength={80}
              value={activeWorkout.name}
              onChange={(e) =>
                onUpdateActive((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full text-xl font-bold text-[#111827] bg-transparent border-b border-transparent focus:border-[#1D4ED8] outline-none pb-0.5"
            />
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#667085] font-mono tabular-nums">
              <span>{formatElapsedClock(elapsedSec)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatVolume(liveTotals.totalVolumeKg, unit)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {liveTotals.totalSets} {liveTotals.totalSets === 1 ? 'set' : 'sets'} done
              </span>
              {liveTotals.prCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0F766E] font-medium">
                    {liveTotals.prCount} new PR{liveTotals.prCount === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {confirmDiscard ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
                <span className="text-xs text-[#991B1B] font-medium">Discard?</span>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="px-2 py-0.5 text-xs bg-white border border-[#D0D5DD] rounded"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDiscard(false);
                    onDiscardWorkout();
                  }}
                  className="px-2 py-0.5 text-xs text-white bg-[#DC2626] rounded"
                >
                  Yes
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="px-3 py-2 text-xs font-medium text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap"
              >
                Discard
              </button>
            )}

            <button
              type="button"
              onClick={handleFinishClick}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap"
            >
              Finish Workout
            </button>
          </div>
        </div>

        {finishError && (
          <div
            role="alert"
            className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2 text-xs text-[#991B1B]"
          >
            {finishError}
          </div>
        )}
      </div>

      {/* Rest Countdown Timer */}
      {timer && (
        <RestTimerBar
          timer={timer}
          soundEnabled={soundEnabled}
          onToggleSound={onToggleSound}
          onTogglePause={onToggleTimerPause}
          onAdjust={onAdjustTimer}
          onStartPreset={(sec) => onStartRestTimer(sec, timer.exerciseName || 'Rest timer')}
          onDismiss={onDismissTimer}
        />
      )}

      {/* Exercise Logging Cards */}
      {activeWorkout.exercises.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D0D5DD] rounded-xl py-12 px-6 text-center">
          <p className="text-sm text-[#667085]">
            Add exercises to start logging sets, reps, and weights.
          </p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
          >
            <Plus className="w-4 h-4" />
            Add Exercise
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {activeWorkout.exercises.map((exercise, exIdx) => {
            const def = getExerciseById(exercise.exerciseId);
            const prevSets = getPreviousExerciseSets(workouts, exercise.exerciseId);
            const historicalBest = getHistoricalBestE1rm(workouts, exercise.exerciseId, formula);

            return (
              <section
                key={`${exercise.exerciseId}-${exIdx}`}
                className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-[#EAECF0] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#111827] truncate">
                      {def?.name ?? exercise.exerciseId}
                    </h2>
                    <div className="text-xs text-[#667085] mt-0.5 tabular-nums">
                      {def?.muscleGroup ?? 'General'}
                      {historicalBest > 0 && (
                        <>
                          {' '}
                          · Best e1RM:{' '}
                          <span className="font-mono text-[#111827]">
                            {formatWeight(historicalBest, unit)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onStartRestTimer(exercise.restSec || defaultRestSec, def?.name ?? 'Rest')
                      }
                      aria-label={`Start ${exercise.restSec}s rest timer for ${def?.name ?? exercise.exerciseId}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#374151] bg-[#F9FAFB] border border-[#E4E7EC] rounded-lg hover:bg-[#F2F4F7] transition-colors"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      {exercise.restSec}s
                    </button>

                    <select
                      value={exercise.restSec}
                      onChange={(e) => {
                        const sec = Number(e.target.value);
                        onUpdateActive((prev) => ({
                          ...prev,
                          exercises: prev.exercises.map((item, i) =>
                            i === exIdx ? { ...item, restSec: sec } : item,
                          ),
                        }));
                      }}
                      aria-label={`Set rest interval for ${def?.name ?? exercise.exerciseId}`}
                      className="sr-only sm:not-sr-only px-2 py-1.5 text-xs font-mono bg-white border border-[#D0D5DD] rounded-lg"
                    >
                      {[30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((sec) => (
                        <option key={sec} value={sec}>
                          Rest {sec}s
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(exIdx)}
                      aria-label={`Remove ${def?.name ?? exercise.exerciseId}`}
                      className="p-1.5 rounded-lg text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Set table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="text-[11px] font-medium text-[#667085] border-b border-[#F2F4F7]">
                        <th className="py-2 pl-5 pr-2 text-left w-14">Set</th>
                        <th className="py-2 px-2 text-left hidden sm:table-cell">Previous</th>
                        <th className="py-2 px-2 text-right w-28">Weight ({unit})</th>
                        <th className="py-2 px-2 text-right w-20">Reps</th>
                        <th className="py-2 px-2 text-right hidden md:table-cell w-28">Est. 1RM</th>
                        <th className="py-2 pl-2 pr-5 text-center w-24">Done</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F4F7]">
                      {exercise.sets.map((set, setIdx) => {
                        const prevSet = prevSets[setIdx];
                        const displayW = kgToDisplay(set.weightKg, unit);
                        const e1rmKg =
                          !set.isWarmup && set.weightKg > 0 && set.reps > 0
                            ? estimateOneRm(set.weightKg, set.reps, formula)
                            : 0;
                        const prHit = isSetNewPR(set, historicalBest, formula);

                        return (
                          <tr
                            key={set.id}
                            className={`transition-colors ${
                              set.completed ? 'bg-[#F0FDFA]/60' : 'hover:bg-[#F9FAFB]'
                            }`}
                          >
                            <td className="py-2.5 pl-5 pr-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetChange(exIdx, setIdx, { isWarmup: !set.isWarmup })
                                }
                                title="Click to toggle warmup set"
                                className={`w-7 h-7 rounded-md font-mono text-xs font-medium tabular-nums transition-colors ${
                                  set.isWarmup
                                    ? 'bg-[#FEF3C7] text-[#92400E]'
                                    : 'bg-[#F2F4F7] text-[#374151] hover:bg-[#E4E7EC]'
                                }`}
                              >
                                {set.isWarmup ? 'W' : setIdx + 1}
                              </button>
                            </td>

                            <td className="py-2.5 px-2 text-xs font-mono text-[#667085] tabular-nums hidden sm:table-cell whitespace-nowrap">
                              {prevSet
                                ? `${kgToDisplay(prevSet.weightKg, unit)} × ${prevSet.reps}`
                                : '—'}
                            </td>

                            <td className="py-2.5 px-2 text-right">
                              <input
                                type="number"
                                min={0}
                                max={2000}
                                step="any"
                                value={displayW === 0 ? '' : displayW}
                                placeholder={
                                  prevSet ? String(kgToDisplay(prevSet.weightKg, unit)) : '0'
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const num = raw === '' ? 0 : Math.max(0, Number(raw) || 0);
                                  handleSetChange(exIdx, setIdx, {
                                    weightKg: displayToKg(num, unit),
                                  });
                                }}
                                aria-label={`Set ${setIdx + 1} weight for ${def?.name ?? exercise.exerciseId}`}
                                className="w-20 sm:w-24 px-2 py-1.5 text-right font-mono text-sm tabular-nums bg-white border border-[#D0D5DD] rounded-md focus:border-[#1D4ED8] outline-none"
                              />
                            </td>

                            <td className="py-2.5 px-2 text-right">
                              <input
                                type="number"
                                min={0}
                                max={999}
                                value={set.reps === 0 ? '' : set.reps}
                                placeholder={prevSet ? String(prevSet.reps) : '0'}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const num = raw === '' ? 0 : Math.max(0, Math.round(Number(raw) || 0));
                                  handleSetChange(exIdx, setIdx, { reps: num });
                                }}
                                aria-label={`Set ${setIdx + 1} reps for ${def?.name ?? exercise.exerciseId}`}
                                className="w-16 px-2 py-1.5 text-right font-mono text-sm tabular-nums bg-white border border-[#D0D5DD] rounded-md focus:border-[#1D4ED8] outline-none"
                              />
                            </td>

                            <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums hidden md:table-cell whitespace-nowrap">
                              {e1rmKg > 0 ? (
                                <span className={prHit ? 'text-[#0F766E] font-semibold' : 'text-[#4B5563]'}>
                                  {formatWeight(e1rmKg, unit)}
                                  {prHit ? ' PR' : ''}
                                </span>
                              ) : (
                                <span className="text-[#9CA3AF]">—</span>
                              )}
                            </td>

                            <td className="py-2.5 pl-2 pr-5 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleComplete(exIdx, setIdx)}
                                  aria-label={
                                    set.completed
                                      ? `Mark set ${setIdx + 1} of ${def?.name ?? exercise.exerciseId} incomplete`
                                      : `Complete set ${setIdx + 1} of ${def?.name ?? exercise.exerciseId}`
                                  }
                                  className={`w-9 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
                                    set.completed
                                      ? 'bg-[#0F766E] text-white'
                                      : 'bg-[#F2F4F7] text-[#667085] hover:bg-[#E4E7EC] hover:text-[#111827]'
                                  }`}
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                {exercise.sets.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSet(exIdx, setIdx)}
                                    aria-label={`Remove set ${setIdx + 1} of ${def?.name ?? exercise.exerciseId}`}
                                    className="p-1.5 text-[#9CA3AF] hover:text-[#DC2626] rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-5 py-2.5 border-t border-[#F2F4F7] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleAddSet(exIdx)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] py-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Set
                  </button>
                  <span className="text-[11px] text-[#667085]">
                    Tap set number for warmup (W)
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Session notes & Add exercise footer */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#111827] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Exercise
        </button>

        <div className="flex-1 sm:max-w-md">
          <label htmlFor="session-notes" className="sr-only">
            Session notes
          </label>
          <input
            id="session-notes"
            type="text"
            maxLength={500}
            value={activeWorkout.notes}
            onChange={(e) =>
              onUpdateActive((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Session notes (sleep, energy, form cues...)"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E7EC] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] outline-none"
          />
        </div>
      </div>

      {pickerOpen && (
        <ExercisePickerModal
          title="Add Exercises to Workout"
          alreadySelectedIds={activeWorkout.exercises.map((e) => e.exerciseId)}
          multiSelect
          onSelect={handleAddExercises}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

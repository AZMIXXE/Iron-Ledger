import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, Trash2 } from 'lucide-react';
import { getExerciseName } from '../data/exercises';
import type { OneRmFormula, WeightUnit, WorkoutSession } from '../types/workout';
import {
  estimateOneRm,
  formatDuration,
  formatFullDate,
  formatVolume,
  formatWeight,
} from '../utils/strength';

interface HistoryViewProps {
  workouts: WorkoutSession[];
  unit: WeightUnit;
  formula: OneRmFormula;
  onDeleteWorkout: (workoutId: string) => void;
  onInspectExercise: (exerciseId: string) => void;
}

export function HistoryView({
  workouts,
  unit,
  formula,
  onDeleteWorkout,
  onInspectExercise,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(workouts[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workouts;
    return workouts.filter((w) => {
      if (w.name.toLowerCase().includes(q) || w.notes.toLowerCase().includes(q)) return true;
      return w.exercises.some((ex) =>
        getExerciseName(ex.exerciseId).toLowerCase().includes(q),
      );
    });
  }, [workouts, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Workout History</h1>
          <p className="mt-1 text-sm text-[#667085] tabular-nums">
            {workouts.length} completed {workouts.length === 1 ? 'session' : 'sessions'} logged.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="history-search" className="sr-only">
            Search workout history
          </label>
          <input
            id="history-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workouts or exercises..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:border-[#1D4ED8] outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D0D5DD] bg-white py-14 px-6 text-center">
          <p className="text-sm text-[#667085]">
            {workouts.length === 0
              ? 'No completed workouts yet. Start a routine to log your first session.'
              : `No workouts match "${search}".`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((w) => {
            const isExpanded = expandedId === w.id;
            const isConfirming = confirmDeleteId === w.id;

            return (
              <article
                key={w.id}
                className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
              >
                <div className="px-5 py-4 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : w.id)}
                    aria-expanded={isExpanded}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    <span className="mt-0.5 text-[#667085] shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-[#111827] truncate">{w.name}</h2>
                      <div className="mt-0.5 text-xs text-[#667085] tabular-nums">
                        {formatFullDate(w.completedAt)} · {formatDuration(w.durationSec)} ·{' '}
                        {w.totalSets} {w.totalSets === 1 ? 'set' : 'sets'} ·{' '}
                        {formatVolume(w.totalVolumeKg, unit)}
                        {w.prCount > 0 && (
                          <>
                            {' '}
                            · <span className="text-[#0F766E] font-medium">{w.prCount} PR</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="shrink-0">
                    {isConfirming ? (
                      <div className="flex items-center gap-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
                        <span className="text-xs font-medium text-[#991B1B]">Delete?</span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 text-xs bg-white border border-[#D0D5DD] rounded"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteWorkout(w.id);
                          }}
                          className="px-2 py-0.5 text-xs text-white bg-[#DC2626] rounded"
                        >
                          Yes
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(w.id)}
                        aria-label={`Delete workout ${w.name}`}
                        className="p-2 rounded-lg text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-1 border-t border-[#F2F4F7] space-y-4">
                    {w.notes && (
                      <p className="text-sm text-[#4B5563] italic pt-2">&ldquo;{w.notes}&rdquo;</p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 pt-1">
                      {w.exercises.map((ex, idx) => {
                        const completedSets = ex.sets.filter((s) => s.completed);
                        if (completedSets.length === 0) return null;
                        return (
                          <div key={`${ex.exerciseId}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => onInspectExercise(ex.exerciseId)}
                              className="text-sm font-semibold text-[#111827] hover:text-[#1D4ED8] transition-colors"
                            >
                              {getExerciseName(ex.exerciseId)}
                            </button>
                            <div className="mt-1.5 space-y-1">
                              {completedSets.map((s, sIdx) => {
                                const e1rm =
                                  !s.isWarmup && s.weightKg > 0 && s.reps > 0
                                    ? estimateOneRm(s.weightKg, s.reps, formula)
                                    : 0;
                                return (
                                  <div
                                    key={s.id}
                                    className="flex items-center justify-between text-xs font-mono tabular-nums text-[#4B5563]"
                                  >
                                    <span>
                                      {s.isWarmup ? 'W' : sIdx + 1}. {formatWeight(s.weightKg, unit)}{' '}
                                      × {s.reps}
                                    </span>
                                    <span className="text-[#667085]">
                                      {e1rm > 0 ? `e1RM ${formatWeight(e1rm, unit)}` : 'Warmup'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

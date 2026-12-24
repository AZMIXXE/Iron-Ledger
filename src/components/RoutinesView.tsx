import { useState } from 'react';
import { Copy, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import type { Routine, WorkoutSession } from '../types/workout';
import { formatShortDate } from '../utils/strength';

interface RoutinesViewProps {
  routines: Routine[];
  workouts: WorkoutSession[];
  onStartRoutine: (routine: Routine) => void;
  onCreateRoutine: () => void;
  onEditRoutine: (routine: Routine) => void;
  onDuplicateRoutine: (routine: Routine) => void;
  onDeleteRoutine: (routineId: string) => void;
}

export function RoutinesView({
  routines,
  workouts,
  onStartRoutine,
  onCreateRoutine,
  onEditRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
}: RoutinesViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const getLastPerformed = (routineId: string): string | null => {
    const match = workouts.find((w) => w.routineId === routineId);
    return match ? formatShortDate(match.completedAt) : null;
  };

  const getMuscleFocus = (routine: Routine): string => {
    const groups = new Set<string>();
    for (const item of routine.exercises) {
      const def = getExerciseById(item.exerciseId);
      if (def) groups.add(def.muscleGroup);
    }
    return Array.from(groups).slice(0, 3).join(', ') || 'General';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Routines</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Build reusable training templates with target sets, rep ranges, and rest intervals.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateRoutine}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Routine
        </button>
      </div>

      {routines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D0D5DD] bg-white py-14 px-6 text-center">
          <h2 className="text-base font-semibold text-[#111827]">No routines yet</h2>
          <p className="mt-1.5 text-sm text-[#667085] max-w-md mx-auto">
            Assemble your favorite compound lifts and accessories into templates so you can launch sessions in one tap.
          </p>
          <button
            type="button"
            onClick={onCreateRoutine}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create First Routine
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {routines.map((routine) => {
            const totalSets = routine.exercises.reduce((sum, e) => sum + e.targetSets, 0);
            const lastDate = getLastPerformed(routine.id);
            const estMinutes = Math.max(20, Math.round(totalSets * 3.2));
            const isConfirming = confirmDeleteId === routine.id;

            return (
              <article
                key={routine.id}
                className="flex flex-col bg-white border border-[#E4E7EC] rounded-xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#111827] truncate">
                      {routine.name}
                    </h2>
                    <div className="mt-1 text-xs text-[#667085] tabular-nums">
                      {getMuscleFocus(routine)} · {routine.exercises.length} exercises · ~{estMinutes}m
                    </div>
                  </div>
                </div>

                {routine.notes && (
                  <p className="mt-2.5 text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
                    {routine.notes}
                  </p>
                )}

                <ul className="mt-4 pt-3 border-t border-[#F2F4F7] space-y-2 flex-1">
                  {routine.exercises.slice(0, 5).map((item, idx) => {
                    const def = getExerciseById(item.exerciseId);
                    return (
                      <li
                        key={`${item.exerciseId}-${idx}`}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#374151] truncate">
                          {def?.name ?? item.exerciseId}
                        </span>
                        <span className="font-mono text-[#667085] tabular-nums whitespace-nowrap shrink-0">
                          {item.targetSets} × {item.targetReps}
                        </span>
                      </li>
                    );
                  })}
                  {routine.exercises.length > 5 && (
                    <li className="text-xs text-[#667085]">
                      +{routine.exercises.length - 5} more exercises
                    </li>
                  )}
                </ul>

                <div className="mt-5 pt-4 border-t border-[#F2F4F7] space-y-3">
                  {lastDate && (
                    <div className="text-xs text-[#667085]">Last performed {lastDate}</div>
                  )}

                  {isConfirming ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                      <span className="text-xs font-medium text-[#991B1B]">Delete routine?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteRoutine(routine.id);
                          }}
                          className="px-2 py-1 text-xs font-medium text-white bg-[#DC2626] rounded hover:bg-[#B91C1C]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onStartRoutine(routine)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Workout
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditRoutine(routine)}
                          aria-label={`Edit ${routine.name}`}
                          className="p-2 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateRoutine(routine)}
                          aria-label={`Duplicate ${routine.name}`}
                          className="p-2 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(routine.id)}
                          aria-label={`Delete ${routine.name}`}
                          className="p-2 rounded-lg text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

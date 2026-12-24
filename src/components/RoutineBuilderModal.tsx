import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import type { Routine, RoutineExercise } from '../types/workout';
import { ExercisePickerModal } from './ExercisePickerModal';

interface RoutineBuilderModalProps {
  initialRoutine: Routine | null;
  defaultRestSec: number;
  onSave: (routine: Omit<Routine, 'createdAtIso' | 'updatedAtIso'>, isNew: boolean) => void;
  onClose: () => void;
}

export function RoutineBuilderModal({
  initialRoutine,
  defaultRestSec,
  onSave,
  onClose,
}: RoutineBuilderModalProps) {
  const [name, setName] = useState(initialRoutine?.name ?? '');
  const [notes, setNotes] = useState(initialRoutine?.notes ?? '');
  const [exercises, setExercises] = useState<RoutineExercise[]>(
    initialRoutine?.exercises ?? [],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddExercises = (ids: string[]) => {
    setExercises((prev) => {
      const additions: RoutineExercise[] = [];
      for (const id of ids) {
        const def = getExerciseById(id);
        additions.push({
          exerciseId: id,
          targetSets: 3,
          targetReps: def?.category === 'Compound' ? '6-8' : '10-12',
          restSec: def?.defaultRestSec ?? defaultRestSec,
        });
      }
      return [...prev, ...additions].slice(0, 20);
    });
    setPickerOpen(false);
    setError(null);
  };

  const updateExercise = (index: number, patch: Partial<RoutineExercise>) => {
    setExercises((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    setExercises((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const removeExercise = (index: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a name for this routine.');
      return;
    }
    if (exercises.length === 0) {
      setError('Add at least one exercise to save this routine.');
      return;
    }
    setError(null);
    const id =
      initialRoutine?.id ??
      `routine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    onSave(
      {
        id,
        name: trimmedName,
        notes: notes.trim(),
        exercises,
      },
      !initialRoutine,
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-label={initialRoutine ? 'Edit Routine' : 'Create Routine'}
      >
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-white border border-[#E4E7EC] shadow-xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EAECF0]">
            <h2 className="text-lg font-semibold text-[#111827]">
              {initialRoutine ? 'Edit Routine' : 'New Routine'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close routine builder"
              className="p-1.5 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-sm text-[#991B1B]"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="routine-name-input"
                  className="block text-sm font-medium text-[#374151] mb-1.5"
                >
                  Routine name
                </label>
                <input
                  id="routine-name-input"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Upper Hypertrophy"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="routine-notes-input"
                  className="block text-sm font-medium text-[#374151] mb-1.5"
                >
                  Notes (optional)
                </label>
                <input
                  id="routine-notes-input"
                  type="text"
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Focus, tempo cues, or progression rule"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] outline-none"
                />
              </div>
            </div>

            {/* Exercises list */}
            <div>
              <div className="flex items-center justify-between gap-4 mb-3">
                <h3 className="text-sm font-semibold text-[#111827]">
                  Exercises ({exercises.length}/20)
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-[#DBEAFE] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Exercise
                </button>
              </div>

              {exercises.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] py-10 px-4 text-center">
                  <p className="text-sm text-[#667085]">
                    No exercises added yet. Build your session from the exercise library.
                  </p>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Browse Exercises
                  </button>
                </div>
              ) : (
                <div className="border border-[#E4E7EC] rounded-lg divide-y divide-[#EAECF0]">
                  {exercises.map((item, idx) => {
                    const def = getExerciseById(item.exerciseId);
                    return (
                      <div
                        key={`${item.exerciseId}-${idx}`}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[#111827] truncate">
                            {idx + 1}. {def?.name ?? item.exerciseId}
                          </div>
                          <div className="text-xs text-[#667085] mt-0.5">
                            {def?.muscleGroup ?? 'General'} · {def?.equipment ?? 'Equipment'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <label className="flex items-center gap-1 text-xs text-[#4B5563]">
                            <span>Sets</span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={item.targetSets}
                              onChange={(e) =>
                                updateExercise(idx, {
                                  targetSets: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                                })
                              }
                              aria-label={`Target sets for ${def?.name ?? item.exerciseId}`}
                              className="w-14 px-2 py-1 text-xs font-mono tabular-nums border border-[#D0D5DD] rounded-md text-right"
                            />
                          </label>

                          <label className="flex items-center gap-1 text-xs text-[#4B5563]">
                            <span>Reps</span>
                            <input
                              type="text"
                              maxLength={20}
                              value={item.targetReps}
                              onChange={(e) =>
                                updateExercise(idx, { targetReps: e.target.value })
                              }
                              aria-label={`Target reps for ${def?.name ?? item.exerciseId}`}
                              className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-[#D0D5DD] rounded-md text-center"
                            />
                          </label>

                          <label className="flex items-center gap-1 text-xs text-[#4B5563]">
                            <span>Rest</span>
                            <select
                              value={item.restSec}
                              onChange={(e) =>
                                updateExercise(idx, { restSec: Number(e.target.value) })
                              }
                              aria-label={`Rest seconds for ${def?.name ?? item.exerciseId}`}
                              className="px-2 py-1 text-xs font-mono tabular-nums border border-[#D0D5DD] rounded-md bg-white"
                            >
                              {[30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}s
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="flex items-center gap-0.5 pl-1">
                            <button
                              type="button"
                              onClick={() => moveExercise(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Move ${def?.name ?? item.exerciseId} up`}
                              className="p-1.5 rounded text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveExercise(idx, 1)}
                              disabled={idx === exercises.length - 1}
                              aria-label={`Move ${def?.name ?? item.exerciseId} down`}
                              className="p-1.5 rounded text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeExercise(idx)}
                              aria-label={`Remove ${def?.name ?? item.exerciseId}`}
                              className="p-1.5 rounded text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#EAECF0] bg-[#F9FAFB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
            >
              Save Routine
            </button>
          </div>
        </form>
      </div>

      {pickerOpen && (
        <ExercisePickerModal
          title="Add Exercises to Routine"
          alreadySelectedIds={exercises.map((e) => e.exerciseId)}
          multiSelect
          onSelect={handleAddExercises}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}

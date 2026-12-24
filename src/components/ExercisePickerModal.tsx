import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { EXERCISES, MUSCLE_GROUPS } from '../data/exercises';
import type { ExerciseDefinition, MuscleGroup } from '../types/workout';

interface ExercisePickerModalProps {
  title: string;
  alreadySelectedIds?: string[];
  multiSelect?: boolean;
  onSelect: (exerciseIds: string[]) => void;
  onClose: () => void;
}

export function ExercisePickerModal({
  title,
  alreadySelectedIds = [],
  multiSelect = true,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'All'>('All');
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (muscle !== 'All' && ex.muscleGroup !== muscle) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [query, muscle]);

  const toggleExercise = (ex: ExerciseDefinition) => {
    if (!multiSelect) {
      onSelect([ex.id]);
      return;
    }
    setPendingIds((prev) =>
      prev.includes(ex.id) ? prev.filter((id) => id !== ex.id) : [...prev, ex.id],
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-white border border-[#E4E7EC] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#EAECF0]">
          <h2 className="text-base font-semibold text-[#111827]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise picker"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="px-5 pt-4 pb-3 space-y-3 border-b border-[#EAECF0]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="exercise-search" className="sr-only">
              Search exercises
            </label>
            <input
              id="exercise-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, muscle group, or equipment..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#111827] placeholder:text-[#667085] focus:bg-white focus:border-[#1D4ED8] outline-none"
              autoFocus
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {(['All', ...MUSCLE_GROUPS] as const).map((group) => (
              <button
                key={group}
                type="button"
                onClick={() => setMuscle(group)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  muscle === group
                    ? 'bg-[#111827] text-white'
                    : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
                }`}
              >
                {group}
              </button>
            ))}
          </div>
        </div>

        {/* Exercise list */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F2F4F7]">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#667085]">
              No exercises match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((ex) => {
              const isSelected = pendingIds.includes(ex.id);
              const isAlreadyAdded = alreadySelectedIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleExercise(ex)}
                  className={`w-full flex items-center justify-between gap-4 px-5 py-3 text-left transition-colors ${
                    isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111827] truncate">{ex.name}</div>
                    <div className="mt-0.5 text-xs text-[#667085] flex items-center gap-1.5">
                      <span>{ex.muscleGroup}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.equipment}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.category}</span>
                      {isAlreadyAdded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F766E] font-medium">In list</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {multiSelect ? (
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded border transition-colors ${
                          isSelected
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'border-[#D0D5DD] bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#1D4ED8]">Add</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-t border-[#EAECF0] bg-[#F9FAFB]">
          <span className="text-xs text-[#667085] tabular-nums">
            {multiSelect
              ? `${pendingIds.length} selected`
              : `${filtered.length} exercises available`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            {multiSelect && (
              <button
                type="button"
                disabled={pendingIds.length === 0}
                onClick={() => onSelect(pendingIds)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                Add Selected ({pendingIds.length})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

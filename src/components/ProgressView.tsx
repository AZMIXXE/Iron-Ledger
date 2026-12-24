import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import type {
  ChartMetric,
  OneRmFormula,
  TimeRange,
  WeightUnit,
  WorkoutSession,
} from '../types/workout';
import {
  buildAllPRSummaries,
  buildExerciseProgression,
  calculateRepMaxTable,
  filterByTimeRange,
  formatShortDate,
  formatVolume,
  formatWeight,
} from '../utils/strength';
import { ProgressionChart } from './ProgressionChart';

interface ProgressViewProps {
  workouts: WorkoutSession[];
  unit: WeightUnit;
  formula: OneRmFormula;
  selectedExerciseId: string;
  onSelectExercise: (id: string) => void;
  onChangeFormula: (formula: OneRmFormula) => void;
}

const TIME_RANGES: { id: TimeRange; label: string }[] = [
  { id: '1m', label: '1M' },
  { id: '3m', label: '3M' },
  { id: '6m', label: '6M' },
  { id: 'all', label: 'All' },
];

const METRICS: { id: ChartMetric; label: string }[] = [
  { id: 'e1rm', label: 'Est. 1RM' },
  { id: 'weight', label: 'Top Weight' },
  { id: 'volume', label: 'Volume' },
];

const FORMULAS: { id: OneRmFormula; label: string }[] = [
  { id: 'epley', label: 'Epley' },
  { id: 'brzycki', label: 'Brzycki' },
  { id: 'lombardi', label: 'Lombardi' },
];

export function ProgressView({
  workouts,
  unit,
  formula,
  selectedExerciseId,
  onSelectExercise,
  onChangeFormula,
}: ProgressViewProps) {
  const [range, setRange] = useState<TimeRange>('all');
  const [metric, setMetric] = useState<ChartMetric>('e1rm');
  const [search, setSearch] = useState('');

  const summaries = useMemo(() => buildAllPRSummaries(workouts, formula), [workouts, formula]);

  const activeId = summaries.some((s) => s.exerciseId === selectedExerciseId)
    ? selectedExerciseId
    : summaries[0]?.exerciseId ?? '';

  const activeSummary = summaries.find((s) => s.exerciseId === activeId) ?? null;

  const filteredPoints = useMemo(() => {
    if (!activeId) return [];
    const all = buildExerciseProgression(workouts, activeId, formula);
    return filterByTimeRange(all, range);
  }, [workouts, activeId, formula, range]);

  const repMaxRows = useMemo(() => {
    if (!activeSummary) return [];
    return calculateRepMaxTable(activeSummary.bestE1rmKg, formula);
  }, [activeSummary, formula]);

  const filteredLeaderboard = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter(
      (s) =>
        s.exerciseName.toLowerCase().includes(q) ||
        s.muscleGroup.toLowerCase().includes(q),
    );
  }, [summaries, search]);

  if (summaries.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Progress &amp; Records</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Track personal-record progressions and estimated 1-rep maxes across every lift.
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-[#D0D5DD] bg-white py-16 px-6 text-center">
          <h2 className="text-base font-semibold text-[#111827]">No workout data yet</h2>
          <p className="mt-1.5 text-sm text-[#667085] max-w-md mx-auto">
            Complete a workout with working sets to unlock progression charts, estimated 1RMs, and rep-max load tables.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Progress &amp; Records</h1>
          <p className="mt-1 text-sm text-[#667085]">
            Personal-record progression curves and estimated 1-rep max calculations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="progress-exercise-select" className="sr-only">
            Select exercise
          </label>
          <select
            id="progress-exercise-select"
            value={activeId}
            onChange={(e) => onSelectExercise(e.target.value)}
            className="px-3 py-2 text-sm font-medium bg-white border border-[#D0D5DD] rounded-lg text-[#111827] max-w-[260px]"
          >
            {summaries.map((s) => (
              <option key={s.exerciseId} value={s.exerciseId}>
                {s.exerciseName}
              </option>
            ))}
          </select>

          <label htmlFor="formula-select" className="sr-only">
            1RM formula
          </label>
          <select
            id="formula-select"
            value={formula}
            onChange={(e) => onChangeFormula(e.target.value as OneRmFormula)}
            className="px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#374151]"
          >
            {FORMULAS.map((f) => (
              <option key={f.id} value={f.id}>
                Formula: {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Exercise Record Summary */}
      {activeSummary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#EAECF0]">
          <div className="p-5">
            <div className="text-xs font-medium text-[#667085]">Estimated 1RM</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
              {formatWeight(activeSummary.bestE1rmKg, unit)}
            </div>
            <div className="mt-1 text-xs text-[#667085] capitalize">{formula} estimate</div>
          </div>

          <div className="p-5 border-l lg:border-l-0 border-[#EAECF0]">
            <div className="text-xs font-medium text-[#667085]">All-Time Best Set</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
              {formatWeight(activeSummary.bestSetWeightKg, unit, false)} × {activeSummary.bestSetReps}
            </div>
            <div className="mt-1 text-xs text-[#667085]">Unit: {unit}</div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-[#667085]">Heaviest Weight</div>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
              {formatWeight(activeSummary.bestWeightKg, unit)}
            </div>
            <div className="mt-1 text-xs text-[#667085]">
              Best volume: {formatVolume(activeSummary.bestVolumeKg, unit)}
            </div>
          </div>

          <div className="p-5 border-l lg:border-l-0 border-[#EAECF0]">
            <div className="text-xs font-medium text-[#667085]">Overall Trend</div>
            <div
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                activeSummary.deltaPercent > 0 ? 'text-[#0F766E]' : 'text-[#111827]'
              }`}
            >
              {activeSummary.deltaPercent > 0 ? '+' : ''}
              {activeSummary.deltaPercent}%
            </div>
            <div className="mt-1 text-xs text-[#667085] tabular-nums">
              Across {activeSummary.sessionsCount} sessions
            </div>
          </div>
        </div>
      )}

      {/* Chart + Rep Max Table */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg w-fit">
              {METRICS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    metric === m.id
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg w-fit">
              {TIME_RANGES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRange(t.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    range === t.id
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <ProgressionChart
            points={filteredPoints}
            metric={metric}
            unit={unit}
            height={280}
            emptyLabel="No sessions in this time window. Switch to a wider range to view history."
          />

          {metric === 'e1rm' && (
            <div className="mt-3 text-xs text-[#667085]">
              Outlined green markers indicate sessions where a new estimated 1RM personal record was set.
            </div>
          )}
        </section>

        {/* Estimated Rep Max Load Table */}
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EAECF0]">
            <h2 className="text-base font-semibold text-[#111827]">Estimated Rep Maxes</h2>
            <p className="text-xs text-[#667085] mt-0.5 truncate">
              {activeSummary?.exerciseName}
            </p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] font-medium text-[#667085] border-b border-[#F2F4F7]">
                <th className="py-2.5 px-5 text-left">Reps</th>
                <th className="py-2.5 px-3 text-right">% of 1RM</th>
                <th className="py-2.5 px-5 text-right">Est. Load</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7] font-mono tabular-nums">
              {repMaxRows.map((row) => (
                <tr key={row.reps} className={row.reps === 1 ? 'bg-[#F9FAFB] font-semibold' : ''}>
                  <td className="py-2 px-5 text-xs text-[#111827]">{row.reps}RM</td>
                  <td className="py-2 px-3 text-xs text-right text-[#667085]">
                    {row.percentOf1RM}%
                  </td>
                  <td className="py-2 px-5 text-xs text-right text-[#111827]">
                    {formatWeight(row.estimatedKg, unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* Personal Records Leaderboard */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAECF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Personal Records Directory</h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Select any lift to inspect its progression chart and rep-max estimates.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="pr-search" className="sr-only">
              Filter exercises
            </label>
            <input
              id="pr-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter exercises..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg focus:bg-white focus:border-[#1D4ED8] outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] font-medium text-[#667085] border-b border-[#EAECF0] bg-[#F9FAFB]">
                <th className="py-2.5 px-5 text-left">Exercise</th>
                <th className="py-2.5 px-3 text-left hidden sm:table-cell">Muscle</th>
                <th className="py-2.5 px-3 text-right">Best Set</th>
                <th className="py-2.5 px-3 text-right">Est. 1RM</th>
                <th className="py-2.5 px-3 text-right hidden md:table-cell">Trend</th>
                <th className="py-2.5 px-5 text-right hidden lg:table-cell">Last Logged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {filteredLeaderboard.map((row) => {
                const isSelected = row.exerciseId === activeId;
                return (
                  <tr
                    key={row.exerciseId}
                    onClick={() => onSelectExercise(row.exerciseId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <td className="py-3 px-5 font-medium text-[#111827]">
                      <div className="flex items-center gap-1.5">
                        <span>{row.exerciseName}</span>
                        {isSelected && <ArrowUpRight className="w-3.5 h-3.5 text-[#1D4ED8]" />}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#667085] hidden sm:table-cell">
                      {row.muscleGroup}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#374151] tabular-nums whitespace-nowrap">
                      {formatWeight(row.bestSetWeightKg, unit)} × {row.bestSetReps}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                      {formatWeight(row.bestE1rmKg, unit)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-xs tabular-nums hidden md:table-cell ${
                        row.deltaPercent > 0 ? 'text-[#0F766E]' : 'text-[#667085]'
                      }`}
                    >
                      {row.deltaPercent > 0 ? `+${row.deltaPercent}%` : `${row.deltaPercent}%`}
                    </td>
                    <td className="py-3 px-5 text-right text-xs text-[#667085] tabular-nums hidden lg:table-cell whitespace-nowrap">
                      {formatShortDate(row.lastDateIso)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

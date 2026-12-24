import { useMemo, useState } from 'react';
import { ArrowRight, Play, Plus, Timer } from 'lucide-react';
import { getExerciseName } from '../data/exercises';
import type {
  ActiveWorkout,
  AppView,
  OneRmFormula,
  Routine,
  WeightUnit,
  WorkoutSession,
} from '../types/workout';
import {
  buildAllPRSummaries,
  buildExerciseProgression,
  computeDashboardKPIs,
  formatDuration,
  formatShortDate,
  formatVolume,
  formatWeight,
} from '../utils/strength';
import { ProgressionChart } from './ProgressionChart';

interface OverviewViewProps {
  routines: Routine[];
  workouts: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  unit: WeightUnit;
  formula: OneRmFormula;
  onStartRoutine: (routine: Routine) => void;
  onStartEmpty: () => void;
  onResumeWorkout: () => void;
  onCreateRoutine: () => void;
  onNavigate: (view: AppView) => void;
  onInspectExercise: (exerciseId: string) => void;
}

export function OverviewView({
  routines,
  workouts,
  activeWorkout,
  unit,
  formula,
  onStartRoutine,
  onStartEmpty,
  onResumeWorkout,
  onCreateRoutine,
  onNavigate,
  onInspectExercise,
}: OverviewViewProps) {
  const kpis = useMemo(() => computeDashboardKPIs(workouts, formula), [workouts, formula]);
  const prSummaries = useMemo(() => buildAllPRSummaries(workouts, formula), [workouts, formula]);

  const defaultExerciseId = useMemo(() => {
    const preferred = ['barbell-bench-press', 'barbell-back-squat', 'barbell-deadlift', 'overhead-barbell-press'];
    for (const id of preferred) {
      if (prSummaries.some((s) => s.exerciseId === id)) return id;
    }
    return prSummaries[0]?.exerciseId ?? 'barbell-bench-press';
  }, [prSummaries]);

  const [chartExerciseId, setChartExerciseId] = useState<string>(defaultExerciseId);
  const activeExerciseId = prSummaries.some((p) => p.exerciseId === chartExerciseId)
    ? chartExerciseId
    : defaultExerciseId;

  const chartPoints = useMemo(
    () => buildExerciseProgression(workouts, activeExerciseId, formula),
    [workouts, activeExerciseId, formula],
  );

  const chartSummary = prSummaries.find((s) => s.exerciseId === activeExerciseId);
  const quickExercises = useMemo(() => {
    const preferredOrder = [
      'barbell-bench-press',
      'barbell-back-squat',
      'barbell-deadlift',
      'overhead-barbell-press',
    ];
    const picked: typeof prSummaries = [];
    for (const id of preferredOrder) {
      const match = prSummaries.find((s) => s.exerciseId === id);
      if (match) picked.push(match);
    }
    for (const s of prSummaries) {
      if (picked.length >= 4) break;
      if (!picked.some((p) => p.exerciseId === s.exerciseId)) picked.push(s);
    }
    return picked;
  }, [prSummaries]);
  const recentWorkouts = workouts.slice(0, 5);
  const topPRs = prSummaries.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">Training Overview</h1>
          <p className="mt-1 text-sm text-[#667085]">
            {activeWorkout
              ? `Session in progress: ${activeWorkout.name}`
              : routines.length > 0
                ? 'Pick a routine below to start logging, or review your recent lifts.'
                : 'Create your first routine or start an empty workout session.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeWorkout ? (
            <button
              type="button"
              onClick={onResumeWorkout}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              <Timer className="w-4 h-4" />
              Resume Workout
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartEmpty}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Start Empty Workout
            </button>
          )}
        </div>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E7EC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#EAECF0]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#667085]">Workouts (30d)</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {kpis.workoutsLast30Days}
          </div>
          <div className="mt-1 text-xs text-[#667085] tabular-nums">
            {kpis.totalWorkouts} total logged
          </div>
        </div>

        <div className="p-5 border-l lg:border-l-0 border-[#EAECF0]">
          <div className="text-xs font-medium text-[#667085]">Weekly Volume</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {formatVolume(kpis.volumeLast7DaysKg, unit, true)}
          </div>
          <div
            className={`mt-1 text-xs tabular-nums ${
              kpis.volumeDeltaPercent !== null && kpis.volumeDeltaPercent >= 0
                ? 'text-[#0F766E]'
                : 'text-[#667085]'
            }`}
          >
            {kpis.volumeDeltaPercent === null
              ? 'Last 7 days'
              : `${kpis.volumeDeltaPercent >= 0 ? '+' : ''}${kpis.volumeDeltaPercent}% vs prior week`}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#667085]">Tracked Exercises</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {kpis.trackedPRCount}
          </div>
          <div className="mt-1 text-xs text-[#667085]">With estimated 1RM</div>
        </div>

        <div className="p-5 border-l lg:border-l-0 border-[#EAECF0]">
          <div className="text-xs font-medium text-[#667085]">Consistency Streak</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#111827] tabular-nums">
            {kpis.streakWeeks} {kpis.streakWeeks === 1 ? 'wk' : 'wks'}
          </div>
          <div className="mt-1 text-xs text-[#667085]">Consecutive active weeks</div>
        </div>
      </div>

      {/* Main 2-column grid: Chart + Quick Launch Routines */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        {/* Strength Progression Card */}
        <section className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Estimated 1RM Progression
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                {chartSummary ? (
                  <>
                    Current best:{' '}
                    <span className="font-mono font-medium text-[#111827] tabular-nums">
                      {formatWeight(chartSummary.bestE1rmKg, unit)}
                    </span>{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span
                      className={
                        chartSummary.deltaPercent >= 0 ? 'text-[#0F766E] font-medium' : ''
                      }
                    >
                      {chartSummary.deltaPercent >= 0 ? '+' : ''}
                      {chartSummary.deltaPercent}%
                    </span>{' '}
                    over {chartSummary.sessionsCount} sessions
                  </>
                ) : (
                  'Select a lift to inspect progress over time.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectExercise(activeExerciseId)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
            >
              Full analytics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {quickExercises.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg mb-4 overflow-x-auto">
              {quickExercises.map((ex) => (
                <button
                  key={ex.exerciseId}
                  type="button"
                  onClick={() => setChartExerciseId(ex.exerciseId)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    activeExerciseId === ex.exerciseId
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {ex.exerciseName.replace('Barbell ', '')}
                </button>
              ))}
            </div>
          )}

          <ProgressionChart
            points={chartPoints}
            metric="e1rm"
            unit={unit}
            height={240}
            emptyLabel="Complete a workout with working sets to see your 1RM trend line here."
          />
        </section>

        {/* Quick Start Routines */}
        <section className="flex flex-col bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAECF0]">
            <h2 className="text-base font-semibold text-[#111827]">Quick Start</h2>
            <button
              type="button"
              onClick={() => onNavigate('routines')}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          {routines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <p className="text-sm text-[#667085]">No routines saved yet.</p>
              <button
                type="button"
                onClick={onCreateRoutine}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937]"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Routine
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 divide-y divide-[#EAECF0]">
                {routines.slice(0, 4).map((routine) => {
                  const preview = routine.exercises
                    .slice(0, 2)
                    .map((e) => getExerciseName(e.exerciseId))
                    .join(', ');
                  return (
                    <div
                      key={routine.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F9FAFB] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111827] truncate">
                          {routine.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#667085] truncate">
                          {routine.exercises.length} exercises · {preview || 'Empty'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartRoutine(routine)}
                        aria-label={`Start ${routine.name}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#111827] hover:text-white hover:border-[#111827] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        Start
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="px-5 py-3 border-t border-[#EAECF0] bg-[#F9FAFB]">
                <button
                  type="button"
                  onClick={onCreateRoutine}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#374151] hover:text-[#111827] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create new routine
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Bottom 2-column grid: Recent Workouts + Top Personal Records */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Recent Sessions */}
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAECF0]">
            <h2 className="text-base font-semibold text-[#111827]">Recent Workouts</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              View history
            </button>
          </div>
          {recentWorkouts.length === 0 ? (
            <div className="p-6 text-sm text-[#667085] text-center">
              Completed workouts will appear here.
            </div>
          ) : (
            <div className="divide-y divide-[#EAECF0]">
              {recentWorkouts.map((w) => (
                <div
                  key={w.id}
                  className="px-5 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111827] truncate">{w.name}</div>
                    <div className="mt-0.5 text-xs text-[#667085] tabular-nums">
                      {formatShortDate(w.completedAt)} · {formatDuration(w.durationSec)} ·{' '}
                      {w.totalSets} {w.totalSets === 1 ? 'set' : 'sets'}
                      {w.prCount > 0 && (
                        <>
                          {' '}
                          · <span className="text-[#0F766E] font-medium">{w.prCount} PR</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-medium text-[#111827] tabular-nums shrink-0">
                    {formatVolume(w.totalVolumeKg, unit)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top PRs */}
        <section className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAECF0]">
            <h2 className="text-base font-semibold text-[#111827]">Top Estimated 1RMs</h2>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              All records
            </button>
          </div>
          {topPRs.length === 0 ? (
            <div className="p-6 text-sm text-[#667085] text-center">
              Personal records calculate automatically once you log working sets.
            </div>
          ) : (
            <div className="divide-y divide-[#EAECF0]">
              {topPRs.map((pr) => (
                <button
                  key={pr.exerciseId}
                  type="button"
                  onClick={() => onInspectExercise(pr.exerciseId)}
                  className="w-full px-5 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F9FAFB] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111827] truncate">
                      {pr.exerciseName}
                    </div>
                    <div className="mt-0.5 text-xs text-[#667085] tabular-nums">
                      Best set: {formatWeight(pr.bestSetWeightKg, unit)} × {pr.bestSetReps}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                      {formatWeight(pr.bestE1rmKg, unit)}
                    </div>
                    <div
                      className={`text-xs font-mono tabular-nums ${
                        pr.deltaPercent > 0 ? 'text-[#0F766E]' : 'text-[#667085]'
                      }`}
                    >
                      {pr.deltaPercent > 0 ? `+${pr.deltaPercent}%` : `${pr.deltaPercent}%`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

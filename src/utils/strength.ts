import { getExerciseById } from '../data/exercises';
import type {
  ActiveWorkout,
  DashboardKPIs,
  ExercisePRSummary,
  LoggedSet,
  OneRmFormula,
  ProgressionPoint,
  Routine,
  TimeRange,
  UserSettings,
  WeightUnit,
  WorkoutSession,
} from '../types/workout';

const LB_PER_KG = 2.2046226218;

export function kgToDisplay(weightKg: number, unit: WeightUnit): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  if (unit === 'kg') {
    return Math.round(weightKg * 10) / 10;
  }
  const lb = weightKg * LB_PER_KG;
  // Snap values within 0.08 lb of a 0.5 lb increment so round-trips (e.g., 135 -> kg -> 135) stay crisp
  const snappedHalf = Math.round(lb * 2) / 2;
  if (Math.abs(lb - snappedHalf) <= 0.08) {
    return snappedHalf;
  }
  return Math.round(lb * 10) / 10;
}

export function displayToKg(weight: number, unit: WeightUnit): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  if (unit === 'kg') {
    return Math.round(weight * 1000) / 1000;
  }
  return Math.round((weight / LB_PER_KG) * 1000) / 1000;
}

export function formatWeight(weightKg: number, unit: WeightUnit, includeUnit = true): string {
  const val = kgToDisplay(weightKg, unit);
  const formatted = Number.isInteger(val) ? val.toString() : val.toFixed(1).replace(/\.0$/, '');
  return includeUnit ? `${formatted} ${unit}` : formatted;
}

export function formatVolume(volumeKg: number, unit: WeightUnit, compact = false): string {
  const converted = unit === 'kg' ? volumeKg : volumeKg * LB_PER_KG;
  const rounded = Math.round(converted);
  if (compact && rounded >= 10000) {
    return `${(rounded / 1000).toFixed(1).replace(/\.0$/, '')}k ${unit}`;
  }
  return `${rounded.toLocaleString('en-US')} ${unit}`;
}

export function estimateOneRm(
  weightKg: number,
  reps: number,
  formula: OneRmFormula = 'epley',
): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return 0;
  }
  const cleanReps = Math.floor(reps);
  if (cleanReps === 1) {
    return Math.round(weightKg * 100) / 100;
  }

  let result = weightKg;
  if (formula === 'epley') {
    result = weightKg * (1 + cleanReps / 30);
  } else if (formula === 'brzycki') {
    const cappedReps = Math.min(cleanReps, 36);
    result = weightKg * (36 / (37 - cappedReps));
  } else if (formula === 'lombardi') {
    result = weightKg * Math.pow(cleanReps, 0.1);
  }
  return Math.round(result * 100) / 100;
}

export interface RepMaxRow {
  reps: number;
  percentOf1RM: number;
  estimatedKg: number;
}

export function calculateRepMaxTable(
  oneRmKg: number,
  formula: OneRmFormula = 'epley',
): RepMaxRow[] {
  const repTargets = [1, 2, 3, 5, 6, 8, 10, 12, 15];
  if (oneRmKg <= 0) {
    return repTargets.map((reps) => ({ reps, percentOf1RM: 0, estimatedKg: 0 }));
  }

  return repTargets.map((reps) => {
    let ratio = 1;
    if (reps === 1) {
      ratio = 1;
    } else if (formula === 'epley') {
      ratio = 1 / (1 + reps / 30);
    } else if (formula === 'brzycki') {
      ratio = (37 - reps) / 36;
    } else {
      ratio = 1 / Math.pow(reps, 0.1);
    }
    return {
      reps,
      percentOf1RM: Math.round(ratio * 100),
      estimatedKg: Math.round(oneRmKg * ratio * 10) / 10,
    };
  });
}

export function getBestWorkingSet(
  sets: LoggedSet[],
  formula: OneRmFormula,
): { set: LoggedSet; e1rmKg: number } | null {
  let best: { set: LoggedSet; e1rmKg: number } | null = null;
  for (const s of sets) {
    if (!s.completed || s.isWarmup || s.weightKg <= 0 || s.reps <= 0) continue;
    const e1rmKg = estimateOneRm(s.weightKg, s.reps, formula);
    if (!best || e1rmKg > best.e1rmKg) {
      best = { set: s, e1rmKg };
    }
  }
  return best;
}

export function getHistoricalBestE1rm(
  workouts: WorkoutSession[],
  exerciseId: string,
  formula: OneRmFormula,
  excludeWorkoutId?: string,
): number {
  let best = 0;
  for (const w of workouts) {
    if (excludeWorkoutId && w.id === excludeWorkoutId) continue;
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets) {
        if (!s.completed || s.isWarmup || s.weightKg <= 0 || s.reps <= 0) continue;
        const val = estimateOneRm(s.weightKg, s.reps, formula);
        if (val > best) best = val;
      }
    }
  }
  return best;
}

export function getPreviousExerciseSets(
  workouts: WorkoutSession[],
  exerciseId: string,
): LoggedSet[] {
  const sorted = [...workouts].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );
  for (const w of sorted) {
    const match = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (match && match.sets.some((s) => s.completed)) {
      return match.sets.filter((s) => s.completed);
    }
  }
  return [];
}

export function isSetNewPR(
  set: LoggedSet,
  historicalBestE1rmKg: number,
  formula: OneRmFormula,
): boolean {
  if (!set.completed || set.isWarmup || set.weightKg <= 0 || set.reps <= 0) return false;
  if (historicalBestE1rmKg <= 0) return false;
  const e1rm = estimateOneRm(set.weightKg, set.reps, formula);
  return e1rm > historicalBestE1rmKg + 0.05;
}

export function calculateWorkoutTotals(
  active: ActiveWorkout,
  previousWorkouts: WorkoutSession[],
  formula: OneRmFormula,
): { totalVolumeKg: number; totalSets: number; prCount: number } {
  let totalVolumeKg = 0;
  let totalSets = 0;
  let prCount = 0;

  for (const ex of active.exercises) {
    const prevBest = getHistoricalBestE1rm(previousWorkouts, ex.exerciseId, formula);
    let sessionBest = 0;
    for (const s of ex.sets) {
      if (!s.completed) continue;
      totalSets += 1;
      if (s.weightKg > 0 && s.reps > 0) {
        totalVolumeKg += s.weightKg * s.reps;
        if (!s.isWarmup) {
          const e1rm = estimateOneRm(s.weightKg, s.reps, formula);
          if (e1rm > sessionBest) sessionBest = e1rm;
        }
      }
    }
    if (prevBest > 0 && sessionBest > prevBest + 0.05) {
      prCount += 1;
    }
  }

  return {
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    totalSets,
    prCount,
  };
}

export function filterByTimeRange<T extends { dateIso: string }>(
  points: T[],
  range: TimeRange,
  nowMs: number = Date.now(),
): T[] {
  if (range === 'all') return points;
  const days = range === '1m' ? 30 : range === '3m' ? 90 : 180;
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  return points.filter((p) => new Date(p.dateIso).getTime() >= cutoff);
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildExerciseProgression(
  workouts: WorkoutSession[],
  exerciseId: string,
  formula: OneRmFormula,
): ProgressionPoint[] {
  const sorted = [...workouts].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  );

  const points: ProgressionPoint[] = [];
  let runningBestE1rm = 0;

  for (const w of sorted) {
    const match = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!match) continue;
    const workingSets = match.sets.filter(
      (s) => s.completed && !s.isWarmup && s.weightKg > 0 && s.reps > 0,
    );
    if (workingSets.length === 0) continue;

    let bestE1rmKg = 0;
    let topWeightKg = 0;
    let topSetReps = 0;
    let sessionVolumeKg = 0;

    for (const s of workingSets) {
      const e1rm = estimateOneRm(s.weightKg, s.reps, formula);
      if (e1rm > bestE1rmKg) {
        bestE1rmKg = e1rm;
      }
      if (s.weightKg > topWeightKg || (s.weightKg === topWeightKg && s.reps > topSetReps)) {
        topWeightKg = s.weightKg;
        topSetReps = s.reps;
      }
      sessionVolumeKg += s.weightKg * s.reps;
    }

    const isPR = runningBestE1rm > 0 && bestE1rmKg > runningBestE1rm + 0.05;
    if (bestE1rmKg > runningBestE1rm) {
      runningBestE1rm = bestE1rmKg;
    }

    points.push({
      workoutId: w.id,
      dateIso: w.completedAt,
      label: formatShortDate(w.completedAt),
      bestE1rmKg: Math.round(bestE1rmKg * 1000) / 1000,
      topWeightKg: Math.round(topWeightKg * 1000) / 1000,
      topSetReps,
      sessionVolumeKg: Math.round(sessionVolumeKg * 10) / 10,
      isPR,
    });
  }

  return points;
}

export function buildAllPRSummaries(
  workouts: WorkoutSession[],
  formula: OneRmFormula,
): ExercisePRSummary[] {
  const exerciseIds = new Set<string>();
  for (const w of workouts) {
    for (const ex of w.exercises) {
      if (ex.sets.some((s) => s.completed && !s.isWarmup && s.weightKg > 0 && s.reps > 0)) {
        exerciseIds.add(ex.exerciseId);
      }
    }
  }

  const summaries: ExercisePRSummary[] = [];

  for (const exerciseId of exerciseIds) {
    const def = getExerciseById(exerciseId);
    const progression = buildExerciseProgression(workouts, exerciseId, formula);
    if (progression.length === 0) continue;

    let bestE1rmKg = 0;
    let bestWeightKg = 0;
    let bestSetWeightKg = 0;
    let bestSetReps = 0;
    let bestVolumeKg = 0;

    for (const w of workouts) {
      const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
      if (!ex) continue;
      let vol = 0;
      for (const s of ex.sets) {
        if (!s.completed || s.isWarmup || s.weightKg <= 0 || s.reps <= 0) continue;
        vol += s.weightKg * s.reps;
        if (s.weightKg > bestWeightKg) bestWeightKg = s.weightKg;
        const e1rm = estimateOneRm(s.weightKg, s.reps, formula);
        if (e1rm > bestE1rmKg) {
          bestE1rmKg = e1rm;
          bestSetWeightKg = s.weightKg;
          bestSetReps = s.reps;
        }
      }
      if (vol > bestVolumeKg) bestVolumeKg = vol;
    }

    const firstE1rmKg = progression[0].bestE1rmKg;
    const latestPoint = progression[progression.length - 1];
    const deltaPercent =
      firstE1rmKg > 0
        ? Math.round(((latestPoint.bestE1rmKg - firstE1rmKg) / firstE1rmKg) * 1000) / 10
        : 0;

    summaries.push({
      exerciseId,
      exerciseName: def?.name ?? exerciseId,
      muscleGroup: def?.muscleGroup ?? 'Chest',
      equipment: def?.equipment ?? 'Barbell',
      bestE1rmKg: Math.round(bestE1rmKg * 1000) / 1000,
      bestWeightKg: Math.round(bestWeightKg * 1000) / 1000,
      bestSetWeightKg: Math.round(bestSetWeightKg * 1000) / 1000,
      bestSetReps,
      bestVolumeKg: Math.round(bestVolumeKg * 10) / 10,
      lastDateIso: latestPoint.dateIso,
      firstE1rmKg,
      deltaPercent,
      sessionsCount: progression.length,
    });
  }

  return summaries.sort((a, b) => b.bestE1rmKg - a.bestE1rmKg);
}

function getIsoWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeDashboardKPIs(
  workouts: WorkoutSession[],
  formula: OneRmFormula,
  nowMs: number = Date.now(),
): DashboardKPIs {
  const dayMs = 24 * 60 * 60 * 1000;
  const cutoff30 = nowMs - 30 * dayMs;
  const cutoff7 = nowMs - 7 * dayMs;
  const cutoff14 = nowMs - 14 * dayMs;

  let workoutsLast30Days = 0;
  let volumeLast7DaysKg = 0;
  let volumePrev7DaysKg = 0;

  const weekKeys = new Set<string>();

  for (const w of workouts) {
    const t = new Date(w.completedAt).getTime();
    if (Number.isNaN(t)) continue;
    weekKeys.add(getIsoWeekKey(new Date(t)));
    if (t >= cutoff30) workoutsLast30Days += 1;
    if (t >= cutoff7 && t <= nowMs + dayMs) {
      volumeLast7DaysKg += w.totalVolumeKg;
    } else if (t >= cutoff14 && t < cutoff7) {
      volumePrev7DaysKg += w.totalVolumeKg;
    }
  }

  let streakWeeks = 0;
  const cursor = new Date(nowMs);
  // Allow current week or immediately preceding week to keep streak active
  if (!weekKeys.has(getIsoWeekKey(cursor))) {
    cursor.setDate(cursor.getDate() - 7);
  }
  while (weekKeys.has(getIsoWeekKey(cursor))) {
    streakWeeks += 1;
    cursor.setDate(cursor.getDate() - 7);
  }

  const volumeDeltaPercent =
    volumePrev7DaysKg > 0
      ? Math.round(((volumeLast7DaysKg - volumePrev7DaysKg) / volumePrev7DaysKg) * 100)
      : null;

  const summaries = buildAllPRSummaries(workouts, formula);

  return {
    workoutsLast30Days,
    volumeLast7DaysKg: Math.round(volumeLast7DaysKg),
    volumePrev7DaysKg: Math.round(volumePrev7DaysKg),
    volumeDeltaPercent,
    trackedPRCount: summaries.length,
    streakWeeks,
    totalWorkouts: workouts.length,
  };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}m`;
}

export function formatElapsedClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeRoutineForStorage(routine: Routine): Omit<Routine, 'id' | 'createdAtIso' | 'updatedAtIso'> {
  return {
    name: routine.name.trim().slice(0, 80) || 'Untitled Routine',
    notes: routine.notes.trim().slice(0, 400),
    exercises: routine.exercises.slice(0, 20).map((ex) => ({
      exerciseId: String(ex.exerciseId).slice(0, 80),
      targetSets: Math.min(20, Math.max(1, Math.round(ex.targetSets))),
      targetReps: String(ex.targetReps).trim().slice(0, 20) || '8-10',
      restSec: Math.min(600, Math.max(15, Math.round(ex.restSec))),
    })),
  };
}

export function sanitizeWorkoutForStorage(
  workout: WorkoutSession,
): Omit<WorkoutSession, 'id'> {
  const cleanRoutineId = workout.routineId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return {
    routineId: cleanRoutineId,
    name: workout.name.trim().slice(0, 80) || 'Workout',
    notes: workout.notes.trim().slice(0, 500),
    startedAt: workout.startedAt.slice(0, 40),
    completedAt: workout.completedAt.slice(0, 40),
    durationSec: Math.min(86400, Math.max(0, Math.round(workout.durationSec))),
    totalVolumeKg: Math.min(500000, Math.max(0, Math.round(workout.totalVolumeKg * 10) / 10)),
    totalSets: Math.min(500, Math.max(0, Math.round(workout.totalSets))),
    prCount: Math.min(100, Math.max(0, Math.round(workout.prCount))),
    exercises: workout.exercises.slice(0, 25).map((ex) => ({
      exerciseId: String(ex.exerciseId).slice(0, 80),
      restSec: Math.min(600, Math.max(15, Math.round(ex.restSec))),
      sets: ex.sets.slice(0, 30).map((s) => ({
        id: String(s.id).slice(0, 64),
        weightKg: Math.max(0, Math.round(s.weightKg * 1000) / 1000),
        reps: Math.min(999, Math.max(0, Math.round(s.reps))),
        completed: Boolean(s.completed),
        isWarmup: Boolean(s.isWarmup),
        rpe: typeof s.rpe === 'number' && s.rpe >= 1 && s.rpe <= 10 ? s.rpe : null,
      })),
    })),
  };
}

export function sanitizeSettingsForStorage(settings: UserSettings): UserSettings {
  return {
    unit: settings.unit === 'kg' ? 'kg' : 'lb',
    defaultRestSec: Math.min(600, Math.max(15, Math.round(settings.defaultRestSec))),
    formula:
      settings.formula === 'brzycki' || settings.formula === 'lombardi'
        ? settings.formula
        : 'epley',
    soundEnabled: Boolean(settings.soundEnabled),
    sampleSeeded: Boolean(settings.sampleSeeded),
  };
}

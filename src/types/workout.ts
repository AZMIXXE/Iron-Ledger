export type WeightUnit = 'lb' | 'kg';

export type OneRmFormula = 'epley' | 'brzycki' | 'lombardi';

export type MuscleGroup = 'Chest' | 'Back' | 'Legs' | 'Shoulders' | 'Arms' | 'Core';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'Kettlebell';

export interface ExerciseDefinition {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: EquipmentType;
  category: 'Compound' | 'Isolation';
  defaultRestSec: number;
  secondaryMuscles?: string[];
}

export interface RoutineExercise {
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restSec: number;
}

export interface Routine {
  id: string;
  name: string;
  notes: string;
  exercises: RoutineExercise[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface LoggedSet {
  id: string;
  weightKg: number;
  reps: number;
  completed: boolean;
  isWarmup?: boolean;
  rpe?: number | null;
}

export interface LoggedExercise {
  exerciseId: string;
  restSec: number;
  sets: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  routineId: string;
  name: string;
  notes: string;
  startedAt: string;
  completedAt: string;
  durationSec: number;
  totalVolumeKg: number;
  totalSets: number;
  prCount: number;
  exercises: LoggedExercise[];
}

export interface ActiveWorkout {
  id: string;
  routineId: string;
  name: string;
  notes: string;
  startedAt: string;
  exercises: LoggedExercise[];
}

export interface UserSettings {
  unit: WeightUnit;
  defaultRestSec: number;
  formula: OneRmFormula;
  soundEnabled: boolean;
  sampleSeeded: boolean;
}

export interface RestTimerState {
  remainingSec: number;
  totalSec: number;
  isRunning: boolean;
  isFinished: boolean;
  exerciseName: string;
  endTimestampMs: number | null;
}

export interface ProgressionPoint {
  workoutId: string;
  dateIso: string;
  label: string;
  bestE1rmKg: number;
  topWeightKg: number;
  topSetReps: number;
  sessionVolumeKg: number;
  isPR: boolean;
}

export interface ExercisePRSummary {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  equipment: EquipmentType;
  bestE1rmKg: number;
  bestWeightKg: number;
  bestSetWeightKg: number;
  bestSetReps: number;
  bestVolumeKg: number;
  lastDateIso: string;
  firstE1rmKg: number;
  deltaPercent: number;
  sessionsCount: number;
}

export interface DashboardKPIs {
  workoutsLast30Days: number;
  volumeLast7DaysKg: number;
  volumePrev7DaysKg: number;
  volumeDeltaPercent: number | null;
  trackedPRCount: number;
  streakWeeks: number;
  totalWorkouts: number;
}

export type AppView = 'overview' | 'routines' | 'log' | 'progress' | 'history';
export type TimeRange = '1m' | '3m' | '6m' | 'all';
export type ChartMetric = 'e1rm' | 'weight' | 'volume';

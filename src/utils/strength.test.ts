import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAllPRSummaries,
  buildExerciseProgression,
  calculateRepMaxTable,
  calculateWorkoutTotals,
  computeDashboardKPIs,
  displayToKg,
  estimateOneRm,
  formatCountdown,
  formatVolume,
  isSetNewPR,
  kgToDisplay,
  sanitizeRoutineForStorage,
} from './strength';
import type { ActiveWorkout, WorkoutSession } from '../types/workout';

test('weight unit conversion round-trips cleanly for lb and kg', () => {
  const weights = [45, 95, 135, 185, 225, 315, 27.5];
  for (const lb of weights) {
    const kg = displayToKg(lb, 'lb');
    const back = kgToDisplay(kg, 'lb');
    assert.equal(back, lb);
  }
  assert.equal(kgToDisplay(displayToKg(100, 'kg'), 'kg'), 100);
  assert.equal(displayToKg(0, 'lb'), 0);
  assert.equal(kgToDisplay(-5, 'kg'), 0);
});

test('estimateOneRm calculates Epley, Brzycki, and Lombardi accurately', () => {
  assert.equal(estimateOneRm(100, 1, 'epley'), 100);
  assert.equal(estimateOneRm(100, 1, 'brzycki'), 100);
  assert.equal(estimateOneRm(100, 1, 'lombardi'), 100);
  assert.equal(estimateOneRm(100, 0, 'epley'), 0);
  assert.equal(estimateOneRm(0, 5, 'epley'), 0);

  // Epley: 100 * (1 + 5/30) = 116.67
  assert.equal(estimateOneRm(100, 5, 'epley'), 116.67);
  // Brzycki: 100 * (36 / 32) = 112.5
  assert.equal(estimateOneRm(100, 5, 'brzycki'), 112.5);
  // Lombardi: 100 * 5^0.1 = 117.46
  assert.equal(estimateOneRm(100, 5, 'lombardi'), 117.46);
});

test('calculateRepMaxTable produces decreasing loads as reps increase', () => {
  const table = calculateRepMaxTable(100, 'epley');
  assert.equal(table.length, 9);
  assert.equal(table[0].reps, 1);
  assert.equal(table[0].estimatedKg, 100);
  assert.ok(table[table.length - 1].estimatedKg < table[3].estimatedKg);
});

const sampleHistory: WorkoutSession[] = [
  {
    id: 'w-1',
    routineId: 'r-push',
    name: 'Push Day',
    notes: '',
    startedAt: '2026-12-01T10:00:00.000Z',
    completedAt: '2026-12-01T11:00:00.000Z',
    durationSec: 3600,
    totalVolumeKg: 1500,
    totalSets: 3,
    prCount: 0,
    exercises: [
      {
        exerciseId: 'barbell-bench-press',
        restSec: 150,
        sets: [
          { id: 's1', weightKg: 60, reps: 10, completed: true, isWarmup: true },
          { id: 's2', weightKg: 80, reps: 5, completed: true },
          { id: 's3', weightKg: 80, reps: 5, completed: true },
        ],
      },
    ],
  },
  {
    id: 'w-2',
    routineId: 'r-push',
    name: 'Push Day',
    notes: '',
    startedAt: '2026-12-15T10:00:00.000Z',
    completedAt: '2026-12-15T11:00:00.000Z',
    durationSec: 3600,
    totalVolumeKg: 1800,
    totalSets: 2,
    prCount: 1,
    exercises: [
      {
        exerciseId: 'barbell-bench-press',
        restSec: 150,
        sets: [
          { id: 's4', weightKg: 85, reps: 5, completed: true },
          { id: 's5', weightKg: 85, reps: 6, completed: true },
        ],
      },
    ],
  },
];

test('progression ignores warmup sets and flags PR breakthroughs', () => {
  const prog = buildExerciseProgression(sampleHistory, 'barbell-bench-press', 'epley');
  assert.equal(prog.length, 2);
  assert.equal(prog[0].isPR, false);
  assert.equal(prog[1].isPR, true);
  assert.ok(prog[1].bestE1rmKg > prog[0].bestE1rmKg);

  const prs = buildAllPRSummaries(sampleHistory, 'epley');
  assert.equal(prs.length, 1);
  assert.equal(prs[0].bestSetWeightKg, 85);
  assert.equal(prs[0].bestSetReps, 6);
  assert.ok(prs[0].deltaPercent > 0);
});

test('isSetNewPR and calculateWorkoutTotals match live workout expectations', () => {
  const active: ActiveWorkout = {
    id: 'w-3',
    routineId: 'r-push',
    name: 'Push Day',
    notes: '',
    startedAt: '2026-12-22T10:00:00.000Z',
    exercises: [
      {
        exerciseId: 'barbell-bench-press',
        restSec: 150,
        sets: [
          { id: 'a1', weightKg: 90, reps: 5, completed: true },
          { id: 'a2', weightKg: 90, reps: 5, completed: false },
        ],
      },
    ],
  };

  assert.equal(isSetNewPR(active.exercises[0].sets[0], 102, 'epley'), true);
  assert.equal(isSetNewPR(active.exercises[0].sets[1], 102, 'epley'), false);

  const totals = calculateWorkoutTotals(active, sampleHistory, 'epley');
  assert.equal(totals.totalSets, 1);
  assert.equal(totals.totalVolumeKg, 450);
  assert.equal(totals.prCount, 1);
});

test('computeDashboardKPIs computes weekly volume delta and streak', () => {
  const now = new Date('2026-12-22T12:00:00.000Z').getTime();
  const kpis = computeDashboardKPIs(sampleHistory, 'epley', now);
  assert.equal(kpis.workoutsLast30Days, 2);
  assert.equal(kpis.trackedPRCount, 1);
  assert.ok(kpis.streakWeeks >= 1);
});

test('formatCountdown and formatVolume format cleanly', () => {
  assert.equal(formatCountdown(90), '01:30');
  assert.equal(formatCountdown(5), '00:05');
  assert.equal(formatCountdown(-4), '00:00');
  assert.equal(formatVolume(1000, 'kg'), '1,000 kg');
});

test('sanitizeRoutineForStorage enforces schema bounds', () => {
  const sanitized = sanitizeRoutineForStorage({
    id: 'r1',
    name: 'A'.repeat(120),
    notes: 'N'.repeat(600),
    createdAtIso: '',
    updatedAtIso: '',
    exercises: Array.from({ length: 25 }, (_, i) => ({
      exerciseId: `ex-${i}`,
      targetSets: 0,
      targetReps: '',
      restSec: 5,
    })),
  });
  assert.equal(sanitized.name.length, 80);
  assert.equal(sanitized.notes.length, 400);
  assert.equal(sanitized.exercises.length, 20);
  assert.equal(sanitized.exercises[0].targetSets, 1);
  assert.equal(sanitized.exercises[0].restSec, 15);
  assert.equal(sanitized.exercises[0].targetReps, '8-10');
});

test('PR summary preserves exact lb precision without 0.1 lb drift', () => {
  const workouts: WorkoutSession[] = [
    {
      id: 'w-exact',
      routineId: '',
      name: 'Test',
      notes: '',
      startedAt: '2026-12-20T10:00:00.000Z',
      completedAt: '2026-12-20T11:00:00.000Z',
      durationSec: 3600,
      totalVolumeKg: 0,
      totalSets: 1,
      prCount: 0,
      exercises: [
        {
          exerciseId: 'barbell-bench-press',
          restSec: 150,
          sets: [{ id: 's1', weightKg: displayToKg(210, 'lb'), reps: 5, completed: true }],
        },
        {
          exerciseId: 'barbell-back-squat',
          restSec: 180,
          sets: [{ id: 's2', weightKg: displayToKg(275, 'lb'), reps: 5, completed: true }],
        },
      ],
    },
  ];
  const prs = buildAllPRSummaries(workouts, 'epley');
  const bench = prs.find((p) => p.exerciseId === 'barbell-bench-press')!;
  const squat = prs.find((p) => p.exerciseId === 'barbell-back-squat')!;
  assert.equal(kgToDisplay(bench.bestSetWeightKg, 'lb'), 210);
  assert.equal(kgToDisplay(squat.bestSetWeightKg, 'lb'), 275);
});

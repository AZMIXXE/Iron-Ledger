import type { Routine, UserSettings, WorkoutSession } from '../types/workout';
import { displayToKg, estimateOneRm } from '../utils/strength';

export const DEFAULT_SETTINGS: UserSettings = {
  unit: 'lb',
  defaultRestSec: 90,
  formula: 'epley',
  soundEnabled: true,
  sampleSeeded: true,
};

function daysAgoIso(daysAgo: number, hour = 17, minute = 30): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function createSeedRoutines(): Routine[] {
  const created = daysAgoIso(68, 9, 0);
  return [
    {
      id: 'routine-push-a',
      name: 'Push Day — Strength',
      notes: 'Flat barbell press focus with controlled eccentrics and full lockouts.',
      createdAtIso: created,
      updatedAtIso: created,
      exercises: [
        { exerciseId: 'barbell-bench-press', targetSets: 4, targetReps: '5-6', restSec: 150 },
        { exerciseId: 'overhead-barbell-press', targetSets: 3, targetReps: '6-8', restSec: 120 },
        { exerciseId: 'incline-dumbbell-press', targetSets: 3, targetReps: '8-10', restSec: 90 },
        { exerciseId: 'lateral-raise', targetSets: 3, targetReps: '12-15', restSec: 60 },
        { exerciseId: 'tricep-rope-pushdown', targetSets: 3, targetReps: '10-12', restSec: 60 },
      ],
    },
    {
      id: 'routine-pull-a',
      name: 'Pull Day — Back & Biceps',
      notes: 'Heavy hinge opener followed by vertical and horizontal pulling balance.',
      createdAtIso: created,
      updatedAtIso: created,
      exercises: [
        { exerciseId: 'barbell-deadlift', targetSets: 3, targetReps: '5', restSec: 180 },
        { exerciseId: 'barbell-bent-over-row', targetSets: 4, targetReps: '6-8', restSec: 120 },
        { exerciseId: 'lat-pulldown', targetSets: 3, targetReps: '10-12', restSec: 90 },
        { exerciseId: 'face-pull', targetSets: 3, targetReps: '15', restSec: 60 },
        { exerciseId: 'barbell-bicep-curl', targetSets: 3, targetReps: '8-10', restSec: 75 },
      ],
    },
    {
      id: 'routine-legs-a',
      name: 'Leg Day — Squat Focus',
      notes: 'Deep back squats paired with posterior chain volume and unilateral control.',
      createdAtIso: created,
      updatedAtIso: created,
      exercises: [
        { exerciseId: 'barbell-back-squat', targetSets: 4, targetReps: '5-6', restSec: 180 },
        { exerciseId: 'romanian-deadlift', targetSets: 3, targetReps: '8-10', restSec: 120 },
        { exerciseId: 'leg-press', targetSets: 3, targetReps: '10-12', restSec: 90 },
        { exerciseId: 'seated-leg-curl', targetSets: 3, targetReps: '12', restSec: 75 },
        { exerciseId: 'standing-calf-raise', targetSets: 3, targetReps: '12-15', restSec: 60 },
      ],
    },
  ];
}

function makeSet(id: string, lb: number, reps: number, isWarmup = false) {
  return {
    id,
    weightKg: displayToKg(lb, 'lb'),
    reps,
    completed: true,
    isWarmup,
    rpe: isWarmup ? null : 8,
  };
}

function buildSession(
  id: string,
  routineId: string,
  name: string,
  daysAgo: number,
  durationMin: number,
  notes: string,
  exercises: WorkoutSession['exercises'],
  runningBest: Map<string, number>,
): WorkoutSession {
  let totalVolumeKg = 0;
  let totalSets = 0;
  let prCount = 0;

  for (const ex of exercises) {
    const prev = runningBest.get(ex.exerciseId) ?? 0;
    let sessionBest = 0;
    for (const s of ex.sets) {
      if (!s.completed) continue;
      totalSets += 1;
      totalVolumeKg += s.weightKg * s.reps;
      if (!s.isWarmup) {
        const e1rm = estimateOneRm(s.weightKg, s.reps, 'epley');
        if (e1rm > sessionBest) sessionBest = e1rm;
      }
    }
    if (prev > 0 && sessionBest > prev + 0.05) {
      prCount += 1;
    }
    if (sessionBest > prev) {
      runningBest.set(ex.exerciseId, sessionBest);
    }
  }

  const end = new Date(daysAgoIso(daysAgo, 18, 15));
  const start = new Date(end.getTime() - durationMin * 60 * 1000);

  return {
    id,
    routineId,
    name,
    notes,
    startedAt: start.toISOString(),
    completedAt: end.toISOString(),
    durationSec: durationMin * 60,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    totalSets,
    prCount,
    exercises,
  };
}

export function createSeedWorkouts(): WorkoutSession[] {
  const best = new Map<string, number>();

  const pushPlan = [
    { days: 62, bench: 175, br: 5, ohp: 105, inc: 60, lat: 20, tri: 50, dur: 54, note: 'First block baseline. Bar speed crisp.' },
    { days: 52, bench: 180, br: 5, ohp: 107.5, inc: 65, lat: 20, tri: 52.5, dur: 56, note: 'Added 5 lb on flat bench with clean pauses.' },
    { days: 41, bench: 185, br: 5, ohp: 110, inc: 65, lat: 22.5, tri: 55, dur: 58, note: 'Shoulders felt rock solid on lockout.' },
    { days: 30, bench: 185, br: 6, ohp: 115, inc: 70, lat: 22.5, tri: 57.5, dur: 55, note: 'Hit extra rep on top bench set.' },
    { days: 19, bench: 195, br: 5, ohp: 117.5, inc: 70, lat: 25, tri: 60, dur: 61, note: 'Strong drive off the chest. New PR on press.' },
    { days: 8, bench: 200, br: 5, ohp: 120, inc: 75, lat: 25, tri: 62.5, dur: 62, note: 'Double bodyweight feeling closer. Controlled tempo.' },
    { days: 2, bench: 205, br: 5, ohp: 125, inc: 75, lat: 27.5, tri: 65, dur: 59, note: 'Clean 5 reps at 205 lb with one rep in reserve.' },
  ];

  const pullPlan = [
    { days: 59, dl: 265, row: 145, lpd: 125, fp: 40, curl: 65, dur: 58, note: 'Smooth conventional pulls, focus on bracing.' },
    { days: 48, dl: 275, row: 150, lpd: 130, fp: 42.5, curl: 65, dur: 60, note: 'No grip drift on top set.' },
    { days: 37, dl: 285, row: 155, lpd: 135, fp: 45, curl: 70, dur: 62, note: 'Back felt thick and snappy.' },
    { days: 24, dl: 295, row: 160, lpd: 140, fp: 45, curl: 70, dur: 57, note: 'Fast off the floor; switched to hook grip.' },
    { days: 13, dl: 305, row: 165, lpd: 145, fp: 47.5, curl: 75, dur: 64, note: 'First triple-plate approach felt controlled.' },
    { days: 5, dl: 315, row: 170, lpd: 150, fp: 50, curl: 75, dur: 63, note: 'Three plates for a clean set of 5.' },
  ];

  const legPlan = [
    { days: 55, sq: 225, rdl: 185, lp: 360, lc: 100, calf: 140, dur: 61, note: 'Depth checked on every working rep.' },
    { days: 44, sq: 235, rdl: 195, lp: 380, lc: 105, calf: 145, dur: 60, note: 'Solid torso angle out of the hole.' },
    { days: 33, sq: 245, rdl: 205, lp: 400, lc: 110, calf: 150, dur: 65, note: 'Strong stretch on RDLs.' },
    { days: 21, sq: 255, rdl: 215, lp: 420, lc: 115, calf: 155, dur: 64, note: 'High energy session, kept rest strict.' },
    { days: 10, sq: 265, rdl: 225, lp: 440, lc: 120, calf: 160, dur: 66, note: 'Best squat bar speed of the cycle.' },
    { days: 3, sq: 275, rdl: 230, lp: 460, lc: 125, calf: 165, dur: 68, note: 'New squat PR. Quads fatigued nicely.' },
  ];

  const rawEvents = [
    ...pushPlan.map((p, i) => ({ type: 'push' as const, idx: i, days: p.days, data: p })),
    ...pullPlan.map((p, i) => ({ type: 'pull' as const, idx: i, days: p.days, data: p })),
    ...legPlan.map((p, i) => ({ type: 'legs' as const, idx: i, days: p.days, data: p })),
  ].sort((a, b) => b.days - a.days);

  const sessions: WorkoutSession[] = [];

  for (const ev of rawEvents) {
    if (ev.type === 'push') {
      const p = ev.data;
      const wid = `seed-push-${ev.idx + 1}`;
      sessions.push(
        buildSession(
          wid,
          'routine-push-a',
          'Push Day — Strength',
          p.days,
          p.dur,
          p.note,
          [
            {
              exerciseId: 'barbell-bench-press',
              restSec: 150,
              sets: [
                makeSet(`${wid}-b0`, 135, 8, true),
                makeSet(`${wid}-b1`, p.bench, p.br),
                makeSet(`${wid}-b2`, p.bench, p.br),
                makeSet(`${wid}-b3`, p.bench - 10, p.br + 1),
              ],
            },
            {
              exerciseId: 'overhead-barbell-press',
              restSec: 120,
              sets: [
                makeSet(`${wid}-o1`, p.ohp, 6),
                makeSet(`${wid}-o2`, p.ohp, 6),
                makeSet(`${wid}-o3`, p.ohp - 5, 8),
              ],
            },
            {
              exerciseId: 'incline-dumbbell-press',
              restSec: 90,
              sets: [
                makeSet(`${wid}-i1`, p.inc, 10),
                makeSet(`${wid}-i2`, p.inc, 9),
                makeSet(`${wid}-i3`, p.inc, 8),
              ],
            },
            {
              exerciseId: 'lateral-raise',
              restSec: 60,
              sets: [
                makeSet(`${wid}-l1`, p.lat, 14),
                makeSet(`${wid}-l2`, p.lat, 13),
                makeSet(`${wid}-l3`, p.lat, 12),
              ],
            },
            {
              exerciseId: 'tricep-rope-pushdown',
              restSec: 60,
              sets: [
                makeSet(`${wid}-t1`, p.tri, 12),
                makeSet(`${wid}-t2`, p.tri, 11),
                makeSet(`${wid}-t3`, p.tri, 10),
              ],
            },
          ],
          best,
        ),
      );
    } else if (ev.type === 'pull') {
      const p = ev.data;
      const wid = `seed-pull-${ev.idx + 1}`;
      sessions.push(
        buildSession(
          wid,
          'routine-pull-a',
          'Pull Day — Back & Biceps',
          p.days,
          p.dur,
          p.note,
          [
            {
              exerciseId: 'barbell-deadlift',
              restSec: 180,
              sets: [
                makeSet(`${wid}-d0`, 185, 5, true),
                makeSet(`${wid}-d1`, p.dl, 5),
                makeSet(`${wid}-d2`, p.dl, 5),
                makeSet(`${wid}-d3`, p.dl - 20, 5),
              ],
            },
            {
              exerciseId: 'barbell-bent-over-row',
              restSec: 120,
              sets: [
                makeSet(`${wid}-r1`, p.row, 8),
                makeSet(`${wid}-r2`, p.row, 8),
                makeSet(`${wid}-r3`, p.row, 7),
              ],
            },
            {
              exerciseId: 'lat-pulldown',
              restSec: 90,
              sets: [
                makeSet(`${wid}-lp1`, p.lpd, 10),
                makeSet(`${wid}-lp2`, p.lpd, 10),
                makeSet(`${wid}-lp3`, p.lpd, 9),
              ],
            },
            {
              exerciseId: 'face-pull',
              restSec: 60,
              sets: [
                makeSet(`${wid}-fp1`, p.fp, 15),
                makeSet(`${wid}-fp2`, p.fp, 15),
              ],
            },
            {
              exerciseId: 'barbell-bicep-curl',
              restSec: 75,
              sets: [
                makeSet(`${wid}-c1`, p.curl, 10),
                makeSet(`${wid}-c2`, p.curl, 9),
                makeSet(`${wid}-c3`, p.curl, 8),
              ],
            },
          ],
          best,
        ),
      );
    } else {
      const p = ev.data;
      const wid = `seed-legs-${ev.idx + 1}`;
      sessions.push(
        buildSession(
          wid,
          'routine-legs-a',
          'Leg Day — Squat Focus',
          p.days,
          p.dur,
          p.note,
          [
            {
              exerciseId: 'barbell-back-squat',
              restSec: 180,
              sets: [
                makeSet(`${wid}-s0`, 135, 8, true),
                makeSet(`${wid}-s1`, p.sq, 5),
                makeSet(`${wid}-s2`, p.sq, 5),
                makeSet(`${wid}-s3`, p.sq - 15, 6),
              ],
            },
            {
              exerciseId: 'romanian-deadlift',
              restSec: 120,
              sets: [
                makeSet(`${wid}-rd1`, p.rdl, 8),
                makeSet(`${wid}-rd2`, p.rdl, 8),
                makeSet(`${wid}-rd3`, p.rdl, 8),
              ],
            },
            {
              exerciseId: 'leg-press',
              restSec: 90,
              sets: [
                makeSet(`${wid}-lp1`, p.lp, 12),
                makeSet(`${wid}-lp2`, p.lp, 10),
                makeSet(`${wid}-lp3`, p.lp, 10),
              ],
            },
            {
              exerciseId: 'seated-leg-curl',
              restSec: 75,
              sets: [
                makeSet(`${wid}-lc1`, p.lc, 12),
                makeSet(`${wid}-lc2`, p.lc, 12),
              ],
            },
            {
              exerciseId: 'standing-calf-raise',
              restSec: 60,
              sets: [
                makeSet(`${wid}-cf1`, p.calf, 15),
                makeSet(`${wid}-cf2`, p.calf, 14),
              ],
            },
          ],
          best,
        ),
      );
    }
  }

  return sessions.sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  );
}

import { FINGER_COUNT } from '../core/config.js';
import { average, clamp } from '../core/util.js';

/**
 * Turns a finished ExerciseSession into the summary that is saved and charted.
 *
 *   activeRange[i]  best own-effort peak for finger i across its reps (% of range)
 *   assistPct[i]    average share of each rep the glove finished (0 when the glove never helps)
 *   independence    finger-by-finger only: 100 - (other fingers' bend / target finger's bend x 100)
 *
 * Fingers the exercise does not target are null. Returns null if no rep was completed.
 */
export function summarizeSession(session) {
  const { exercise, mode, records } = session;
  if (!records.length) return null;

  const activeRange = [];
  const assistPct = [];
  for (let i = 0; i < FINGER_COUNT; i++) {
    const reps = records.filter((rec) => exercise.isTargeted(i, rec.focus));
    if (!reps.length) {
      activeRange.push(null);
      assistPct.push(null);
      continue;
    }
    activeRange.push(Math.round(Math.max(...reps.map((r) => r.peakOwn[i]))));
    assistPct.push(mode.gloveHelps
      ? Math.round(average(reps.map((r) => (r.peakBend[i] - r.peakOwn[i]) / Math.max(r.peakBend[i], 1))) * 100)
      : 0);
  }

  return {
    date: session.startedAt.toISOString(),
    exercise: exercise.id,
    mode: mode.id,
    reps: records.length,
    durationSec: Math.round(session.elapsed),
    activeRange,
    assistPct,
    independence: exercise.setsPerFinger ? fingerIndependence(records) : null,
    stoppedEarly: session.stoppedEarly,
  };
}

/** 100 = the other fingers stayed still while the target finger moved. */
export function fingerIndependence(records) {
  const scores = records.map(({ focus, peakBend }) => {
    const others = peakBend.filter((_, j) => j !== focus);
    return 100 - (average(others) / Math.max(peakBend[focus], 1)) * 100;
  });
  return Math.round(clamp(average(scores), 0, 100));
}

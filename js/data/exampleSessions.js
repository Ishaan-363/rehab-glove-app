import { clamp, DAY_MS, seededRandom } from '../core/util.js';

/**
 * Simulated history for the demo: 18 sessions over the 5-6 weeks before today whose active
 * range follows the same levelling-off curve the recovery model fits.
 * Every record is marked `example: true` so the UI can label and hide it.
 */
export function generateExampleSessions({ end = new Date(), seed = 7 } = {}) {
  const rand = seededRandom(seed);
  // History ends two days before `end`, so sessions saved today continue the trend.
  const start = new Date(end.getTime() - 40 * DAY_MS);
  start.setHours(16, 0, 0, 0);
  const startRange = [30, 36, 33, 25, 20];
  const plateau = [86, 93, 90, 77, 70];
  const k = 0.045;
  const days = [0, 2, 4, 6, 8, 10, 13, 15, 17, 20, 22, 24, 27, 29, 31, 34, 36, 38];
  const rotation = ['range', 'fist', 'finger', 'fist', 'range', 'pinch'];

  return days.map((day, j) => {
    const date = new Date(start.getTime() + day * DAY_MS);
    const range = startRange.map((s, i) =>
      Math.round(clamp(plateau[i] - (plateau[i] - s) * Math.exp(-k * day) + (rand() - 0.5) * 7, 0, 100)));
    const assist = startRange.map(() => Math.round(clamp(22 + 48 * Math.exp(-0.05 * day) + (rand() - 0.5) * 8, 0, 100)));
    const exercise = rotation[j % rotation.length];
    const pinchOnly = (values) => [values[0], values[1], null, null, null];

    return {
      date: date.toISOString(),
      exercise,
      mode: exercise === 'range' ? 'active' : 'assist',
      reps: 10,
      durationSec: 300 + Math.round(rand() * 200),
      activeRange: exercise === 'pinch' ? pinchOnly(range) : range,
      assistPct: exercise === 'range' ? [0, 0, 0, 0, 0] : exercise === 'pinch' ? pinchOnly(assist) : assist,
      independence: exercise === 'finger' ? Math.round(40 + day * 0.9 + (rand() - 0.5) * 6) : null,
      example: true,
    };
  });
}

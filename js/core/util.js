// Small pure helpers shared across modules.

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const zeros = (n = 5) => new Array(n).fill(0);

/** Average of the non-null values, or null if there are none. */
export function average(values) {
  const present = values.filter((v) => v != null);
  return present.length ? present.reduce((sum, v) => sum + v, 0) / present.length : null;
}

/** 75 -> "1:15" */
export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** ISO date -> "Oct 18" in the viewer's locale. */
export function formatShortDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const DAY_MS = 864e5;

/** Deterministic pseudo-random generator (linear congruential), for repeatable example data. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

/** "1 week" / "3 weeks" */
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

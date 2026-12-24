import { DEFAULT_PROFILE, PROJECTION, STORAGE_KEYS } from '../core/config.js';
import { clamp } from '../core/util.js';

/** Saved session summaries (newest last). */
export class SessionRepository {
  #storage;
  #sessions;

  constructor(storage) {
    this.#storage = storage;
    const stored = storage.get(STORAGE_KEYS.sessions, []);
    this.#sessions = Array.isArray(stored) ? stored : [];
  }

  list() {
    return this.#sessions.slice();
  }

  add(summary) {
    this.#sessions.push({ ...summary, example: false });
    this.#storage.set(STORAGE_KEYS.sessions, this.#sessions);
  }

  clear() {
    this.#sessions = [];
    this.#storage.set(STORAGE_KEYS.sessions, this.#sessions);
  }
}

/** Patient profile: name, hand wearing the glove, range-of-motion goal. */
export class ProfileRepository {
  #storage;
  #profile;

  constructor(storage) {
    this.#storage = storage;
    this.#profile = ProfileRepository.normalize({ ...DEFAULT_PROFILE, ...storage.get(STORAGE_KEYS.profile, {}) });
  }

  static normalize(p) {
    return {
      name: typeof p.name === 'string' ? p.name : DEFAULT_PROFILE.name,
      hand: p.hand === 'left' ? 'left' : 'right',
      goal: clamp(Math.round(Number(p.goal) || DEFAULT_PROFILE.goal), PROJECTION.minGoal, PROJECTION.maxGoal),
    };
  }

  get() {
    return { ...this.#profile };
  }

  update(patch) {
    this.#profile = ProfileRepository.normalize({ ...this.#profile, ...patch });
    this.#storage.set(STORAGE_KEYS.profile, this.#profile);
    return this.get();
  }
}

/** Small per-viewer preferences. */
export class SettingsRepository {
  #storage;
  constructor(storage) { this.#storage = storage; }
  get showExamples() { return this.#storage.get(STORAGE_KEYS.showExamples, true) !== false; }
  set showExamples(value) { this.#storage.set(STORAGE_KEYS.showExamples, !!value); }
}

/**
 * JSON wrapper around localStorage that never throws.
 * Storage can be missing or blocked (private windows, previews), so every
 * read falls back to a default and every write fails silently.
 */
export class SafeStorage {
  #backend;

  constructor(backend) {
    try {
      this.#backend = backend ?? globalThis.localStorage ?? null;
    } catch {
      this.#backend = null;
    }
  }

  get(key, fallback) {
    try {
      const raw = this.#backend?.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  set(key, value) {
    try {
      this.#backend?.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }
}

/** In-memory stand-in with the same interface as localStorage, for tests. */
export class MemoryBackend {
  #items = new Map();
  getItem(key) { return this.#items.has(key) ? this.#items.get(key) : null; }
  setItem(key, value) { this.#items.set(key, String(value)); }
  removeItem(key) { this.#items.delete(key); }
}

import { byId } from './dom.js';

/** Short status message at the bottom of the screen. */
export class Toast {
  #el;
  #timer = null;

  constructor(id = 'toast', durationMs = 3200) {
    this.#el = byId(id);
    this.durationMs = durationMs;
  }

  show(message) {
    this.#el.textContent = message;
    this.#el.classList.add('show');
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#el.classList.remove('show'), this.durationMs);
  }
}

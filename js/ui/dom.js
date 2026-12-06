// DOM helpers used by the view classes.

/** Element by id; throws early if the markup is missing it. */
export function byId(id, root = document) {
  const el = root.getElementById(id);
  if (!el) throw new Error(`Missing element #${id} in index.html`);
  return el;
}

/** Map of {key: element} from {key: id}. */
export function elements(ids) {
  return Object.fromEntries(Object.entries(ids).map(([key, id]) => [key, byId(id)]));
}

export const checkedValue = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value;

/** Base class for views: holds element refs and an emitter for UI events. */
export { EventEmitter as View } from '../core/EventEmitter.js';

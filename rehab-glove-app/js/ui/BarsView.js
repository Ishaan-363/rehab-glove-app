import { FINGERS, FINGER_COUNT } from '../core/config.js';
import { byId } from './dom.js';

/** Five vertical bars: teal = patient's own bend, amber = glove help, dashed line = target. */
export class BarsView {
  #rows = [];

  constructor(containerId = 'bars') {
    const container = byId(containerId);
    container.innerHTML = FINGERS.map((name, i) => `<div class="bar" id="bar${i}">
      <div class="val" id="bv${i}">0</div>
      <div class="track"><div class="fill-p" id="bp${i}"></div><div class="fill-a" id="ba${i}"></div><div class="tgt" id="bt${i}" hidden></div></div>
      <div class="nm">${name}</div></div>`).join('');
    for (let i = 0; i < FINGER_COUNT; i++) {
      this.#rows.push({
        bar: byId(`bar${i}`), value: byId(`bv${i}`), own: byId(`bp${i}`), help: byId(`ba${i}`), target: byId(`bt${i}`),
      });
    }
  }

  /**
   * @param reading {bend[], patient[]}
   * @param session ExerciseSession or null
   */
  render({ bend, patient }, session) {
    for (let i = 0; i < FINGER_COUNT; i++) {
      const row = this.#rows[i];
      const total = bend[i];
      const own = Math.min(patient[i], total);
      row.value.textContent = Math.round(total);
      row.own.style.height = `${own}%`;
      row.help.style.bottom = `${own}%`;
      row.help.style.height = `${Math.max(0, total - own)}%`;

      const targeted = !!session && session.exercise.isTargeted(i, session.focus);
      const showTarget = targeted && session.exercise.showTargets;
      row.target.hidden = !showTarget;
      if (showTarget) row.target.style.bottom = `${session.targets[i]}%`;
      row.bar.classList.toggle('focus', targeted && session.exercise.id !== 'fist' && session.exercise.id !== 'range');
    }
  }
}

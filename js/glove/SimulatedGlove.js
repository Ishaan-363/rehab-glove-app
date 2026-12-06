import { FINGER_COUNT } from '../core/config.js';
import { clamp, zeros } from '../core/util.js';
import { GloveSource } from './GloveSource.js';

/**
 * Demo glove: a simulated patient who can bend each finger part of the way
 * (`ability`), with the glove filling the gap in Assist and Passive modes.
 * Produces readings in the same shape as the real glove.
 */
export class SimulatedGlove extends GloveSource {
  #ownBend = zeros(FINGER_COUNT).map(() => 2);
  #assist = zeros(FINGER_COUNT);
  #clock = 0;
  #calibration = {
    open: [1180, 1210, 1195, 1225, 1240],
    fist: [2620, 2890, 2940, 2760, 2480],
  };

  // Default ability matches where the example history ends (about 6 weeks in),
  // so a demo session saved today fits the example trend.
  constructor({ ability = [0.76, 0.82, 0.8, 0.68, 0.61], random = Math.random } = {}) {
    super('demo');
    this.ability = ability;
    this.random = random;
  }

  async connect() {
    this.updateStatus({ connected: true, battery: 87, estop: false, stallMask: 0 });
  }

  disconnect() {
    this.updateStatus({ connected: false });
  }

  send() {
    // Commands need no transport in the simulator; behaviour comes from tick().
  }

  calibrate(which) {
    this.#calibration[which === 'open' ? 'open' : 'fist'] = this.reading.raw.slice();
  }

  resetFlags() {
    this.updateStatus({ estop: false, stallMask: 0 });
  }

  tick(dt, exercise) {
    this.#clock += dt;
    const { bend, patient, raw } = this.reading;
    const mode = exercise?.mode;

    for (let i = 0; i < FINGER_COUNT; i++) {
      const target = exercise ? exercise.targets[i] : 0;
      const ability = this.ability[i] * 100;

      // What the patient's own muscles do
      let ownGoal;
      if (!exercise) ownGoal = 2 + 1.5 * Math.sin(this.#clock * 1.11 + i * 1.3); // small resting drift
      else if (mode === 'passive') ownGoal = Math.min(target, ability * 0.3);
      else ownGoal = Math.min(target, ability);
      this.#ownBend[i] += (ownGoal - this.#ownBend[i]) * Math.min(1, dt / 0.6);

      // What the glove adds
      let assistGoal = 0;
      if (exercise && mode === 'passive') {
        assistGoal = Math.max(0, target - this.#ownBend[i]);
      } else if (exercise && mode === 'assist') {
        const stuck = (exercise.phase === 'close' && exercise.phaseTime > 1.1) || exercise.phase === 'hold';
        if (stuck) assistGoal = Math.max(0, target - this.#ownBend[i]);
      }
      this.#assist[i] += (assistGoal - this.#assist[i]) * Math.min(1, dt / (mode === 'passive' ? 0.25 : 0.35));

      const own = clamp(this.#ownBend[i] + (this.random() - 0.5) * 1.2, 0, 100);
      const total = clamp(own + this.#assist[i], 0, 100);
      patient[i] = own;
      bend[i] = total;
      const { open, fist } = this.#calibration;
      raw[i] = Math.round(open[i] + (fist[i] - open[i]) * total / 100 + (this.random() - 0.5) * 10);
    }

    if (this.random() < 0.0005) this.updateStatus({ battery: Math.max(20, this.status.battery - 1) });
  }
}

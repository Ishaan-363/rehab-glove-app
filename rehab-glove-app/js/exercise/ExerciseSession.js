import { FINGER_COUNT, MODES, PHASES } from '../core/config.js';
import { EventEmitter } from '../core/EventEmitter.js';
import { zeros } from '../core/util.js';
import { getExercise, peakTargets, totalReps } from './exercises.js';

const PHASE_PROMPTS = {
  hold: () => 'Hold it there',
  open: (session) => (session.mode.gloveHelps ? 'Relax. The springs will open your hand' : 'Open your hand slowly'),
  rest: () => 'Rest',
};

/**
 * One run of an exercise. Has no DOM or Bluetooth code: it moves through the
 * phases of each rep, produces target bends, and records the peak bend and
 * peak own effort per finger for every completed rep.
 *
 * Events: 'phase' (session), 'rep' (session), 'complete' (session)
 */
export class ExerciseSession extends EventEmitter {
  #peakBend = zeros(FINGER_COUNT);
  #peakOwn = zeros(FINGER_COUNT);

  constructor({ exerciseId, modeId, repsPerSet, phases = PHASES, now = () => new Date() }) {
    super();
    this.exercise = getExercise(exerciseId);
    this.mode = MODES[this.exercise.fixedMode ?? modeId] ?? MODES.assist;
    this.repsPerSet = repsPerSet;
    this.totalReps = totalReps(this.exercise, repsPerSet);
    this.phases = phases;
    this.startedAt = now();

    this.repsDone = 0;
    this.focus = 0; // finger being worked in finger-by-finger
    this.phaseIndex = 0;
    this.phaseTime = 0;
    this.elapsed = 0;
    this.targets = zeros(FINGER_COUNT);
    this.records = []; // [{ focus, peakBend[5], peakOwn[5] }]
    this.finished = false;
    this.stoppedEarly = false;

  }

  get phase() { return this.phases[this.phaseIndex].name; }
  get phaseDuration() { return this.phases[this.phaseIndex].duration; }
  get phaseProgress() { return Math.min(1, this.phaseTime / this.phaseDuration); }
  get currentRep() { return Math.min(this.repsDone + 1, this.totalReps); }

  get prompt() {
    if (this.phase === 'close') return this.exercise.closePrompt(this.focus);
    return PHASE_PROMPTS[this.phase](this);
  }

  /** Context the glove driver needs each tick. */
  get gloveContext() {
    return { mode: this.mode.id, phase: this.phase, phaseTime: this.phaseTime, targets: this.targets };
  }

  /** Advance time and update targets. */
  advance(dt) {
    if (this.finished) return;
    this.phaseTime += dt;
    this.elapsed += dt;

    while (this.phaseTime >= this.phaseDuration) {
      this.phaseTime -= this.phaseDuration;
      this.phaseIndex += 1;
      if (this.phaseIndex >= this.phases.length) {
        this.phaseIndex = 0;
        this.#completeRep();
        if (this.finished) return;
      }
      this.emit('phase', this);
    }
    this.targets = this.#targetsNow();
  }

  /** Feed the latest glove reading so peaks are tracked. */
  recordSample({ bend, patient }) {
    if (this.finished) return;
    for (let i = 0; i < FINGER_COUNT; i++) {
      this.#peakBend[i] = Math.max(this.#peakBend[i], bend[i]);
      this.#peakOwn[i] = Math.max(this.#peakOwn[i], Math.min(patient[i], bend[i]));
    }
  }

  /** Stop before all reps are done. */
  stop() {
    if (this.finished) return;
    this.finished = true;
    this.stoppedEarly = true;
    this.targets = zeros(FINGER_COUNT);
    this.emit('complete', this);
  }

  #targetsNow() {
    const progress = this.phaseProgress;
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress);
    const level = { close: eased, hold: 1, open: 1 - eased, rest: 0 }[this.phase];
    return peakTargets(this.exercise, this.focus).map((peak) => peak * level);
  }

  #completeRep() {
    this.records.push({ focus: this.focus, peakBend: this.#peakBend.slice(), peakOwn: this.#peakOwn.slice() });
    this.#peakBend = zeros(FINGER_COUNT);
    this.#peakOwn = zeros(FINGER_COUNT);
    this.repsDone += 1;
    if (this.exercise.setsPerFinger) this.focus = Math.min(FINGER_COUNT - 1, Math.floor(this.repsDone / this.repsPerSet));
    this.emit('rep', this);
    if (this.repsDone >= this.totalReps) {
      this.finished = true;
      this.targets = zeros(FINGER_COUNT);
      this.emit('complete', this);
    }
  }
}

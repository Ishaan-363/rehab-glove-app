import { FINGERS, MODES, REPS } from '../core/config.js';
import { average, clamp, formatDuration } from '../core/util.js';
import { EXERCISES } from '../exercise/exercises.js';
import { checkedValue, elements, View } from './dom.js';

/**
 * Right-hand panel of the Exercise tab: setup form, running screen, summary.
 * Events: 'start' ({exerciseId, modeId, repsPerSet}), 'stop', 'save', 'discard'
 */
export class ExerciseView extends View {
  #reps = REPS.default;
  #preferredMode = 'assist'; // restored when leaving an exercise with a fixed mode

  constructor() {
    super();
    this.el = elements({
      idle: 'vIdle', run: 'vRun', summary: 'vSum',
      exercise: 'exSel', hint: 'exHint', repOut: 'repOut', repNote: 'repNote', repDown: 'repDown', repUp: 'repUp', start: 'startBtn',
      runLabel: 'runLabel', prompt: 'prompt', phaseFill: 'phaseFill', runTime: 'runTime', runMode: 'runMode', runReps: 'runReps', stop: 'stopBtn',
      sumTitle: 'sumTitle', sumReps: 'sumReps', sumTime: 'sumTime', sumAvg: 'sumAvg', sumTable: 'sumTable', sumNote: 'sumInd',
      save: 'saveBtn', discard: 'discardBtn',
    });
    this.modeInputs = [...document.querySelectorAll('input[name="mode"]')];

    this.el.exercise.addEventListener('change', () => this.#syncForm());
    this.modeInputs.forEach((input) => input.addEventListener('change', () => {
      if (!EXERCISES[this.el.exercise.value].fixedMode) this.#preferredMode = input.value;
    }));
    this.el.repDown.addEventListener('click', () => this.#setReps(this.#reps - 1));
    this.el.repUp.addEventListener('click', () => this.#setReps(this.#reps + 1));
    this.el.start.addEventListener('click', () => this.emit('start', this.selection));
    this.el.stop.addEventListener('click', () => this.emit('stop'));
    this.el.save.addEventListener('click', () => this.emit('save'));
    this.el.discard.addEventListener('click', () => this.emit('discard'));
    this.#syncForm();
  }

  get selection() {
    return { exerciseId: this.el.exercise.value, modeId: checkedValue('mode'), repsPerSet: this.#reps };
  }

  #setReps(n) {
    this.#reps = clamp(n, REPS.min, REPS.max);
    this.el.repOut.textContent = this.#reps;
    this.#syncForm();
  }

  #syncForm() {
    const exercise = EXERCISES[this.el.exercise.value];
    this.el.hint.textContent = exercise.hint;
    const fixed = exercise.fixedMode;
    for (const input of this.modeInputs) {
      input.disabled = !!fixed && input.value !== fixed;
      input.checked = input.value === (fixed ?? this.#preferredMode);
    }
    this.el.repNote.textContent = exercise.setsPerFinger ? `per finger (${this.#reps * FINGERS.length} total)` : '';
  }

  #show(pane) {
    this.el.idle.hidden = pane !== 'idle';
    this.el.run.hidden = pane !== 'run';
    this.el.summary.hidden = pane !== 'summary';
  }

  showIdle() { this.#show('idle'); }

  showRunning(session) {
    this.#show('run');
    this.el.runMode.textContent = session.mode.name;
    this.el.runReps.textContent = '0';
    this.updatePrompt(session);
    this.updateProgress(session);
  }

  updatePrompt(session) {
    this.el.prompt.textContent = session.prompt;
    const finger = session.exercise.setsPerFinger ? ` · ${FINGERS[session.focus]}` : '';
    this.el.runLabel.textContent = `Rep ${session.currentRep} of ${session.totalReps}${finger}`;
    this.el.runReps.textContent = session.repsDone;
  }

  updateProgress(session) {
    this.el.phaseFill.style.width = `${(session.phaseProgress * 100).toFixed(1)}%`;
    this.el.runTime.textContent = formatDuration(session.elapsed);
  }

  showSummary(summary) {
    this.#show('summary');
    const exercise = EXERCISES[summary.exercise];
    this.el.sumTitle.textContent = `${exercise.name} · ${MODES[summary.mode].name}${summary.stoppedEarly ? ' (stopped early)' : ''}`;
    this.el.sumReps.textContent = summary.reps;
    this.el.sumTime.textContent = formatDuration(summary.durationSec);
    const avg = average(summary.activeRange);
    this.el.sumAvg.textContent = avg == null ? '–' : `${Math.round(avg)}%`;

    const pct = (v) => (v == null ? '–' : `${v}%`);
    this.el.sumTable.innerHTML = '<tr><th>Finger</th><th class="n">Active range</th><th class="n">Glove help</th></tr>'
      + FINGERS.map((name, i) => `<tr><td>${name}</td><td class="n">${pct(summary.activeRange[i])}</td><td class="n">${pct(summary.assistPct[i])}</td></tr>`).join('');

    this.el.sumNote.textContent = summary.independence != null
      ? `Finger independence: ${summary.independence}/100. Higher means the other fingers stayed still while one finger moved.`
      : 'Active range is the furthest each finger bent from the patient’s own effort.';
  }
}

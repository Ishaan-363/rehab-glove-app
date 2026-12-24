import { FINGERS, PROJECTION } from '../core/config.js';
import { average, formatShortDate, plural } from '../core/util.js';
import { EXERCISES } from '../exercise/exercises.js';
import { assistChartSvg, rangeChartSvg } from './charts.js';
import { elements, View } from './dom.js';

/**
 * Progress tab. Pulls everything from ProgressService; holds only which finger is selected.
 * Events: 'goalChange' (number), 'toggleExamples' (bool)
 */
export class ProgressView extends View {
  #finger = 'avg';

  constructor(progressService) {
    super();
    this.progress = progressService;
    this.el = elements({
      showExamples: 'showEx', latest: 'tLatest', change: 'tChange', count: 'tCount', span: 'tSpan',
      chips: 'fChips', goal: 'goalIn', rangeChart: 'romChart', projection: 'projBox', assistChart: 'asChart', history: 'histTable',
    });
    this.el.goal.min = PROJECTION.minGoal;
    this.el.goal.max = PROJECTION.maxGoal;

    this.el.showExamples.addEventListener('change', (e) => this.emit('toggleExamples', e.target.checked));
    this.el.goal.addEventListener('change', (e) => this.emit('goalChange', Number(e.target.value)));
    this.el.chips.addEventListener('click', (e) => {
      const chip = e.target.closest('.fchip');
      if (!chip) return;
      this.#finger = chip.dataset.finger === 'avg' ? 'avg' : Number(chip.dataset.finger);
      this.render();
    });
  }

  /** Re-render from current data. `goal` and `showExamples` come from the app's state. */
  render({ goal = this.goal, showExamples = this.showExamples } = {}) {
    this.goal = goal;
    this.showExamples = showExamples;
    this.el.goal.value = goal;
    this.el.showExamples.checked = showExamples;
    this.#renderTiles();
    this.#renderChips();
    this.#renderRange(goal);
    this.el.assistChart.innerHTML = assistChartSvg(this.progress.assistanceSeries());
    this.#renderHistory();
  }

  #renderTiles() {
    const o = this.progress.overview();
    this.el.latest.innerHTML = o.latestRange == null ? '–' : `${Math.round(o.latestRange)}<small>%</small>`;
    this.el.change.innerHTML = o.change == null ? '–' : `${o.change >= 0 ? '+' : ''}${Math.round(o.change)}<small> pts</small>`;
    this.el.count.textContent = o.count;
    this.el.span.textContent = o.count ? `${formatShortDate(o.firstDate)} to ${formatShortDate(o.lastDate)}` : 'Save a session to begin';
  }

  #renderChips() {
    const options = [['avg', 'All fingers'], ...FINGERS.map((name, i) => [i, name])];
    this.el.chips.innerHTML = options
      .map(([value, name]) => `<button class="fchip" data-finger="${value}" aria-pressed="${String(this.#finger) === String(value)}">${name}</button>`)
      .join('');
  }

  #renderRange(goal) {
    const projection = this.progress.projection(this.#finger, goal);
    this.el.rangeChart.innerHTML = rangeChartSvg(projection);
    this.el.projection.innerHTML = ProgressView.projectionMessage(projection, this.#fingerLabel());
  }

  #fingerLabel() {
    if (this.#finger === 'avg') return 'the average finger';
    return this.#finger === 0 ? 'the thumb' : `the ${FINGERS[this.#finger].toLowerCase()} finger`;
  }

  /** Plain-language projection text. Static so it can be tested without a DOM. */
  static projectionMessage(p, who) {
    const block = (headline, detail) => `<b>${headline}</b><p class="hint">${detail}</p>`;
    switch (p.status) {
      case 'few':
        return block(`Need ${plural(p.needed, 'more session')} for an estimate.`,
          `The projection appears after ${PROJECTION.minSessionsForEstimate} sessions so it rests on a real trend.`);
      case 'reached':
        return block(`Goal reached for ${who}.`, 'Consider setting a higher goal with the therapist.');
      case 'plateau':
        return block(`The trend for ${who} is levelling off near ${Math.round(p.plateau)}%, below the ${p.goal}% goal.`,
          'A good time to review the exercise plan with the therapist. Plateaus are common and can shift with new exercises.');
      case 'far':
        return block(`Progress for ${who} is slow at the current pace.`, 'The trend is too flat to give a useful date.');
      default:
        return block(`At the current pace, ${who} reaches ${p.goal}% in about ${plural(p.weeksLeft, 'week')}.`,
          `Projected from ${p.sessions} sessions with a curve that levels off over time. This is a trend estimate, not a medical prediction.`);
    }
  }

  #renderHistory() {
    const rows = this.progress.recent(8);
    const pct = (v) => (v == null ? '–' : `${Math.round(v)}%`);
    this.el.history.innerHTML = '<tr><th>Date</th><th>Exercise</th><th class="n">Range</th><th class="n">Help</th><th></th></tr>'
      + (rows.length
        ? rows.map((s) => `<tr><td>${formatShortDate(s.date)}</td><td>${EXERCISES[s.exercise].name}</td>`
          + `<td class="n">${pct(average(s.activeRange))}</td><td class="n">${s.mode === 'active' ? '–' : pct(average(s.assistPct))}</td>`
          + `<td><span class="chip ${s.example ? '' : 'saved'}">${s.example ? 'Example' : 'Saved'}</span></td></tr>`).join('')
        : '<tr><td colspan="5" class="muted">Finish an exercise and press Save to see it here.</td></tr>');
  }
}

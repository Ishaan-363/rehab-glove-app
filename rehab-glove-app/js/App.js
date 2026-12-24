import { TIMING } from './core/config.js';
import { summarizeSession } from './analytics/SessionSummarizer.js';
import { ExerciseSession } from './exercise/ExerciseSession.js';
import { BluetoothUnavailableError, NoDeviceSelectedError } from './glove/BleGlove.js';

/**
 * Application controller. Owns the current glove, the running exercise and the
 * unsaved summary, and connects model events to view updates. Contains no
 * markup and no maths: those live in the views and the analytics modules.
 */
export class App {
  #glove = null;
  #gloveSubscriptions = [];
  #session = null;
  #pendingSummary = null;
  #calibration = { open: false, fist: false };
  #timer = null;
  #lastTick = 0;
  #lastTargetSend = 0;
  #tickCount = 0;

  /**
   * @param deps.gloves     { demo: () => GloveSource, ble: () => GloveSource }
   * @param deps.repos      { sessions, profile, settings }
   * @param deps.views      { tabs, status, hand, bars, exercise, progress, glove, toast }
   */
  constructor({ gloves, repos, views, clock = () => performance.now() }) {
    this.gloves = gloves;
    this.repos = repos;
    this.views = views;
    this.clock = clock;
  }

  get glove() { return this.#glove; }
  get session() { return this.#session; }

  // ---------------------------------------------------------------- lifecycle

  start() {
    this.#bindViews();
    this.#applyProfile(this.repos.profile.get());
    this.views.glove.renderCalibration(this.#calibration);
    this.views.exercise.showIdle();
    this.useSource('demo');
    this.views.tabs.restoreFromHash();

    this.#lastTick = this.clock();
    this.#timer = setInterval(() => this.tick(), TIMING.tickMs);
  }

  stopLoop() {
    clearInterval(this.#timer);
  }

  /** One step of the app loop. Public so tests can drive time. */
  tick(now = this.clock()) {
    const dt = Math.min(0.1, (now - this.#lastTick) / 1000);
    this.#lastTick = now;
    const glove = this.#glove;
    const session = this.#session;

    if (session) session.advance(dt);
    const active = this.#session; // advance() may have finished the session
    glove.tick(dt, active ? active.gloveContext : null);
    if (active) {
      active.recordSample(glove.reading);
      this.#sendTargetsIfDue(active, now);
      this.views.exercise.updateProgress(active);
    }

    const tab = this.views.tabs.current;
    if (tab === 'live') {
      this.views.hand.render(glove.reading.bend);
      this.views.bars.render(glove.reading, active);
    } else if (tab === 'glove' && ++this.#tickCount % TIMING.gloveViewRefreshTicks === 0) {
      this.views.glove.renderReadings(glove.reading);
    }
  }

  // ---------------------------------------------------------------- glove

  /** Switch between the demo glove and the Bluetooth glove. */
  useSource(kind) {
    if (this.#session) this.#session.stop();
    if (this.#glove) {
      this.#gloveSubscriptions.forEach((off) => off());
      this.#glove.disconnect();
    }
    const glove = this.gloves[kind]();
    this.#glove = glove;
    this.#gloveSubscriptions = [
      glove.on('status', () => this.#renderGloveStatus()),
      glove.on('fault', ({ estop }) => this.#abortSession(estop ? 'Emergency stop pressed.' : 'A finger stalled, so the glove stopped.')),
      glove.on('disconnected', () => this.#abortSession('Glove disconnected. Exercise stopped.')),
    ];
    this.#calibration = { open: false, fist: false };
    this.views.glove.renderCalibration(this.#calibration);
    this.views.glove.setSource(kind);
    if (kind === 'demo') glove.connect();
    this.#renderGloveStatus();
  }

  async connectGlove() {
    try {
      await this.#glove.connect();
      this.views.glove.hideHelp();
      this.views.toast.show('Glove connected.');
    } catch (err) {
      if (err instanceof BluetoothUnavailableError) this.views.glove.showBluetoothHelp();
      else if (err instanceof NoDeviceSelectedError) this.views.toast.show('No glove selected.');
      else this.views.toast.show(`Could not connect: ${err?.message ?? err}`);
    }
  }

  calibrate(which) {
    if (!this.#glove.isConnected) return this.views.toast.show('Connect the glove first.');
    this.#glove.calibrate(which);
    this.#calibration = { ...this.#calibration, [which]: true };
    this.views.glove.renderCalibration(this.#calibration);
    this.views.toast.show(which === 'open' ? 'Open hand recorded.' : 'Fist recorded.');
  }

  resetGloveFlags() {
    this.#glove.resetFlags();
    this.views.toast.show('Flags cleared.');
  }

  #renderGloveStatus() {
    this.views.status.render(this.#glove);
    this.views.glove.renderStatus(this.#glove);
  }

  #sendTargetsIfDue(session, now) {
    if (this.#glove.kind !== 'ble' || !session.mode.gloveHelps) return;
    if (now - this.#lastTargetSend < TIMING.targetSendMs) return;
    this.#lastTargetSend = now;
    this.#glove.sendTargets(session.targets);
  }

  // ---------------------------------------------------------------- exercise

  startExercise({ exerciseId, modeId, repsPerSet }) {
    const glove = this.#glove;
    if (!glove.isConnected) return this.views.toast.show('Connect the glove first.');
    if (glove.status.estop) return this.views.toast.show('Emergency stop is pressed. Release it and clear the flag on the Glove tab.');

    const session = new ExerciseSession({ exerciseId, modeId, repsPerSet });
    session.on('phase', (s) => this.views.exercise.updatePrompt(s));
    session.on('rep', (s) => this.views.exercise.updatePrompt(s));
    session.on('complete', (s) => this.#finishSession(s));
    this.#session = session;
    this.#pendingSummary = null;
    glove.setMode(session.mode.code);
    this.views.exercise.showRunning(session);
  }

  stopExercise() {
    this.#session?.stop();
  }

  saveSummary() {
    if (this.#pendingSummary) {
      this.repos.sessions.add(this.#pendingSummary);
      this.#pendingSummary = null;
    }
    this.views.exercise.showIdle();
    this.views.toast.show('Saved. See it on the Progress tab.');
  }

  discardSummary() {
    this.#pendingSummary = null;
    this.views.exercise.showIdle();
  }

  #abortSession(message) {
    if (!this.#session) return;
    this.#session.stop();
    this.views.toast.show(message);
  }

  #finishSession(session) {
    if (this.#session !== session) return;
    this.#session = null;
    if (session.stoppedEarly) this.#glove.stop();
    else this.#glove.goIdle();

    const summary = summarizeSession(session);
    if (!summary) {
      this.views.exercise.showIdle();
      this.views.toast.show('Stopped before a full repetition, so nothing was recorded.');
      return;
    }
    this.#pendingSummary = summary;
    this.views.exercise.showSummary(summary);
  }

  // ---------------------------------------------------------------- profile & progress

  updateProfile(patch) {
    this.#applyProfile(this.repos.profile.update(patch));
  }

  #applyProfile(profile) {
    this.views.status.setPatient(profile);
    this.views.hand.setHand(profile.hand);
    this.views.glove.setProfile(profile);
    if (this.views.tabs.current === 'progress') this.#renderProgress();
  }

  #renderProgress() {
    this.views.progress.render({ goal: this.repos.profile.get().goal, showExamples: this.repos.settings.showExamples });
  }

  // ---------------------------------------------------------------- wiring

  #bindViews() {
    const { tabs, exercise, progress, glove } = this.views;
    tabs.on('change', (name) => {
      if (name === 'progress') this.#renderProgress();
      if (name === 'glove') {
        this.views.glove.renderReadings(this.#glove.reading);
        this.#renderGloveStatus();
      }
    });

    exercise.on('start', (sel) => this.startExercise(sel));
    exercise.on('stop', () => this.stopExercise());
    exercise.on('save', () => this.saveSummary());
    exercise.on('discard', () => this.discardSummary());

    progress.on('goalChange', (goal) => this.updateProfile({ goal }));
    progress.on('toggleExamples', (show) => {
      this.repos.settings.showExamples = show;
      this.#renderProgress();
    });

    glove.on('sourceChange', (kind) => this.useSource(kind));
    glove.on('connect', () => this.connectGlove());
    glove.on('resetFlags', () => this.resetGloveFlags());
    glove.on('calibrate', (which) => this.calibrate(which));
    glove.on('profileChange', (patch) => this.updateProfile(patch));
  }
}

import { FINGER_COUNT } from '../core/config.js';
import { EventEmitter } from '../core/EventEmitter.js';
import { zeros } from '../core/util.js';
import { Commands } from './protocol.js';

/**
 * Common interface for anything that supplies finger readings: the simulated
 * demo glove or the real ESP32 glove over Bluetooth.
 *
 * Events:
 *   'status'  (status)            connection, battery or safety flags changed
 *   'fault'   ({estop, stallMask}) the glove stopped itself for safety
 *   'disconnected'                link lost
 *
 * `reading` = { bend[5], patient[5], raw[5] }, bend and patient in % of calibrated range.
 */
export class GloveSource extends EventEmitter {
  constructor(kind) {
    super();
    this.kind = kind;
    this.reading = { bend: zeros(FINGER_COUNT), patient: zeros(FINGER_COUNT), raw: zeros(FINGER_COUNT) };
    this.status = { connected: false, battery: null, estop: false, stallMask: 0 };
  }

  get isConnected() { return this.status.connected; }
  get isReady() { return this.status.connected && !this.status.estop; }

  /** Open the connection. Subclasses override. */
  async connect() {}

  /** Close the connection. Subclasses override. */
  disconnect() {}

  /** Send one text command to the glove. Subclasses override. */
  send(_command) {}

  /**
   * Called every app tick.
   * @param {number} dt seconds since the last tick
   * @param {object|null} exercise { mode, phase, phaseTime, targets } while an exercise runs, else null
   */
  tick(_dt, _exercise) {}

  // ---- semantic commands (shared by every glove) ----
  setMode(modeCode) { this.send(Commands.mode(modeCode)); }
  goIdle() { this.send(Commands.idle()); }
  sendTargets(targets) { this.send(Commands.targets(targets)); }
  stop() { this.send(Commands.stop()); }
  calibrate(which) { this.send(Commands.calibrate(which)); }
  resetFlags() { this.send(Commands.reset()); }

  // ---- helpers for subclasses ----
  updateStatus(patch) {
    const before = this.status;
    this.status = { ...before, ...patch };
    const changed = Object.keys(patch).some((k) => before[k] !== this.status[k]);
    if (changed) this.emit('status', this.status);
    const newFault = (this.status.estop && !before.estop) || (this.status.stallMask && this.status.stallMask !== before.stallMask);
    if (newFault) this.emit('fault', { estop: this.status.estop, stallMask: this.status.stallMask });
  }
}

import { FINGERS } from '../core/config.js';
import { describeProtocol } from '../glove/protocol.js';
import { elements, View } from './dom.js';

/**
 * Glove tab: data source, connection, calibration, live sensor table, patient profile.
 * Events: 'sourceChange' ('demo'|'ble'), 'connect', 'resetFlags', 'calibrate' ('open'|'fist'), 'profileChange' (patch)
 */
export class GloveView extends View {
  constructor() {
    super();
    this.el = elements({
      connect: 'connectBtn', help: 'bleHelp', status: 'kvStatus', battery: 'kvBatt', estop: 'kvEstop', stall: 'kvStall', reset: 'resetBtn',
      calOpenRow: 'cal1', calFistRow: 'cal2', calOpen: 'calOpen', calFist: 'calFist', calNote: 'calNote',
      raw: 'rawTable', name: 'pName', protocol: 'protoPre',
    });
    this.el.protocol.textContent = describeProtocol();

    document.querySelectorAll('input[name="src"]').forEach((r) => r.addEventListener('change', (e) => this.emit('sourceChange', e.target.value)));
    document.querySelectorAll('input[name="hand"]').forEach((r) => r.addEventListener('change', (e) => this.emit('profileChange', { hand: e.target.value })));
    this.el.name.addEventListener('input', (e) => this.emit('profileChange', { name: e.target.value }));
    this.el.connect.addEventListener('click', () => this.emit('connect'));
    this.el.reset.addEventListener('click', () => this.emit('resetFlags'));
    this.el.calOpen.addEventListener('click', () => this.emit('calibrate', 'open'));
    this.el.calFist.addEventListener('click', () => this.emit('calibrate', 'fist'));
  }

  setProfile({ name, hand }) {
    if (this.el.name.value !== name) this.el.name.value = name; // avoid moving the caret while typing
    const radio = document.getElementById(`h-${hand}`);
    if (radio) radio.checked = true;
  }

  setSource(kind) {
    const radio = document.getElementById(kind === 'ble' ? 's-ble' : 's-demo');
    if (radio) radio.checked = true;
  }

  /** @param glove GloveSource */
  renderStatus(glove) {
    const { connected, battery, estop, stallMask } = glove.status;
    this.el.connect.hidden = glove.kind !== 'ble' || connected;
    this.el.status.textContent = glove.kind === 'demo' ? 'Demo glove running' : connected ? 'Connected over Bluetooth' : 'Not connected';
    this.el.battery.textContent = battery == null ? '–' : `${battery}%`;
    this.el.estop.textContent = estop ? 'PRESSED' : 'Not pressed';
    const stalled = FINGERS.filter((_, i) => stallMask & (1 << i));
    this.el.stall.textContent = stalled.length ? stalled.join(', ') : 'None';
    if (glove.kind === 'demo') this.hideHelp();
  }

  renderReadings({ raw, bend, patient }) {
    this.el.raw.innerHTML = '<tr><th>Finger</th><th class="n">Raw ADC</th><th class="n">Bend</th><th class="n">Own effort</th></tr>'
      + FINGERS.map((name, i) => `<tr><td>${name}</td><td class="n">${raw[i]}</td><td class="n">${Math.round(bend[i])}%</td>`
        + `<td class="n">${Math.round(Math.min(patient[i], bend[i]))}%</td></tr>`).join('');
  }

  renderCalibration({ open, fist }) {
    this.el.calOpenRow.classList.toggle('done', open);
    this.el.calFistRow.classList.toggle('done', fist);
    this.el.calNote.textContent = open && fist ? 'Calibrated for this session.' : 'Not calibrated this session.';
  }

  showBluetoothHelp() {
    this.el.help.hidden = false;
    this.el.help.innerHTML = '<b>Bluetooth can’t run here.</b> Web Bluetooth works in Chrome or Edge on a computer or Android phone, '
      + 'when this app is opened from <span class="mono">https://</span> or <span class="mono">localhost</span>. '
      + 'It is blocked inside the hosted preview, and iPhone browsers don’t support it (the Bluefy browser app does). '
      + 'Serve the app folder locally, for example with <span class="mono">python3 -m http.server</span>, '
      + 'then open <span class="mono">localhost:8000</span> in Chrome.';
  }

  hideHelp() {
    this.el.help.hidden = true;
  }
}

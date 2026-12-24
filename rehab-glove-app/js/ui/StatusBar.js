import { elements } from './dom.js';

/** Header: patient line, connection pill, battery pill, and the demo banner on the Exercise tab. */
export class StatusBar {
  constructor() {
    this.el = elements({ who: 'whoLine', pill: 'connPill', text: 'connText', batteryPill: 'battPill', battery: 'battText', demoNote: 'demoNote' });
  }

  setPatient({ name, hand }) {
    this.el.who.textContent = `${name || 'Patient'} · ${hand} hand`;
  }

  /** @param glove GloveSource */
  render(glove) {
    const { connected, estop, battery } = glove.status;
    const demo = glove.kind === 'demo';
    let text, tone;
    if (estop) { text = 'Emergency stop'; tone = 'bad'; }
    else if (demo) { text = 'Demo glove'; tone = 'on'; }
    else if (connected) { text = 'Glove connected'; tone = 'on'; }
    else { text = 'Glove not connected'; tone = 'warn'; }

    this.el.pill.className = `pill ${tone}`;
    this.el.text.textContent = text;
    this.el.battery.textContent = battery == null ? '–' : `${battery}%`;
    this.el.batteryPill.hidden = !connected;
    this.el.demoNote.hidden = !demo;
  }
}

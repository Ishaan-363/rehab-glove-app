import { escapeHtml } from '../core/util.js';
import { byId } from './dom.js';

/** Learn tab: renders education cards from data. */
export class LearnView {
  constructor(cards, containerId = 'cards') {
    byId(containerId).innerHTML = cards.map((c) => `<article class="card${c.warning ? ' warn' : ''}">
      <span class="tag">${escapeHtml(c.tag)}</span><h3>${escapeHtml(c.title)}</h3><p>${escapeHtml(c.body)}</p></article>`).join('');
  }
}

/** The rounds so far, opened from the options modal, with a button to copy them. */

import { t }               from '../utils/i18n.js';
import { cardHtml }        from '../utils/cardFace.js';
import { escHtml }         from '../utils/escHtml.js';
import { toast }           from '../utils/toast.js';
import { copyToClipboard } from '../utils/clipboard.js';
import { openModal, closeModal } from '../utils/modal.js';
import { historyMarkdown, roundStats } from '../utils/roundHistory.js';

/** @param {string} roomId */
export function initHistory(roomId) {
  const modal    = document.getElementById('history-modal');
  const list     = document.getElementById('history-list');
  const status   = document.getElementById('history-status');
  const copyBtn  = document.getElementById('history-copy-btn');
  const closeBtn = document.getElementById('history-close-btn');
  let rounds = [];

  function row(round, index) {
    const { avg, median } = roundStats(round);
    const li    = document.createElement('li');
    const title = document.createElement('p');
    title.className   = 'history-title';
    title.textContent = [t('history-round', { n: index + 1 }), round.storyTitle].filter(Boolean).join(': ');
    const stats = document.createElement('p');
    stats.className   = 'history-stats';
    stats.textContent = avg === null ? '' : t('history-stats', { avg, median });
    const votes = document.createElement('p');
    votes.className   = 'history-votes';
    votes.innerHTML   = round.votes.map(v => `${escHtml(v.name)} ${cardHtml(v.vote)}`).join(', ');
    li.append(title, stats, votes);
    return li;
  }

  async function open() {
    closeModal(document.getElementById('options-modal'));
    rounds = [];
    list.replaceChildren();
    copyBtn.disabled   = true;
    status.textContent = t('qr-placeholder');
    openModal(modal, { initialFocus: closeBtn });
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/history`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      ({ rounds } = await res.json());
      list.replaceChildren(...rounds.map(row));
      copyBtn.disabled   = !rounds.length;
      status.textContent = rounds.length ? '' : t('history-empty');
    } catch {
      status.textContent = t('toast-server-offline');
    }
  }

  document.getElementById('history-btn').addEventListener('click', open);
  closeBtn.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(modal); });
  copyBtn.addEventListener('click', () => {
    const headers = ['round', 'issue', 'average', 'median', 'votes'].map(key => t(`history-col-${key}`));
    copyToClipboard(historyMarkdown(rounds, headers), () => toast(t('history-copied'), 'success'));
  });
}

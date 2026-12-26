/** The revealed round: everyone's card and the statistics. */

import { escHtml } from '../utils/escHtml.js';
import { t }       from '../utils/i18n.js';
import { computeVoteStats, eligibleVoters, voteSpread } from '../utils/stats.js';
import { estimateCards } from '../utils/quickActions.js';

/**
 * Cards are updated in place, keyed by participant id. A room-state arrives on
 * every join, rename and reconnect, and rebuilding a card would replay its flip.
 *
 * `resultsPhase` is hidden until the reveal, so its state on entry tells whether
 * this is the first render of a reveal: only then do the cards flip.
 *
 * @param {object} ctx  Elements: votingPhase, resultsPhase, resultsSubtitle,
 *                      resultsVerdict, resultsCardsGrid, resultsStats
 * @param {object} room
 */
export function renderResults(ctx, room) {
  const { votingPhase, resultsPhase, resultsSubtitle, resultsVerdict, resultsCardsGrid, resultsStats } = ctx;

  const isNewReveal = resultsPhase.classList.contains('hidden');

  // Hiding the card you just pressed would drop the keyboard back to the top of the page.
  const hadFocus = votingPhase.contains(document.activeElement);
  votingPhase.classList.add('hidden');
  resultsPhase.classList.remove('hidden');
  if (hadFocus) resultsPhase.querySelector('h2').focus({ preventScroll: true });

  // The same people the progress bar counted, so the two cannot disagree.
  const eligible = eligibleVoters(room.participants);
  const voters   = eligible.filter(p => p.hasVoted);

  resultsSubtitle.textContent = t('progress-text', { voted: voters.length, total: eligible.length });

  setCardCount(eligible.length);
  const spread = voteSpread(voters.map(p => p.vote), estimateCards(room.deck));
  resultsVerdict.textContent = verdict(spread);
  renderCards(resultsCardsGrid, eligible, isNewReveal, spread);
  renderStats(resultsStats, room);
}

/** Neighbouring cards are as good as agreement, further apart is worth a talk. */
function verdict(spread) {
  if (!spread) return '';
  const key = ['verdict-same', 'verdict-close'][spread.steps] ?? 'verdict-spread';
  return t(key, { low: spread.low, high: spread.high });
}

/**
 * The CSS times the reveal by this, and fits the cards on a low presenter screen.
 * @param {number} count
 */
export function setCardCount(count) {
  document.documentElement.style.setProperty('--card-count', String(Math.max(count, 1)));
}

/**
 * Card size on the presenter screen: smaller for bigger teams, so nothing has
 * to scroll on a screen nobody can reach. style.css turns it into --card-w.
 * @param {number} count
 * @returns {'lg'|'md'|'sm'}
 */
export function cardSizeFor(count) {
  if (count <= 8) return 'lg';
  return count <= 16 ? 'md' : 'sm';
}

/**
 * @param {HTMLElement}   grid
 * @param {Array<object>} eligible
 * @param {boolean}       animate
 * @param {{ low: string, high: string, steps: number }|null} spread
 */
function renderCards(grid, eligible, animate, spread) {
  const isApart = spread?.steps >= 2;

  /** @type {Map<string, HTMLElement>} */
  const existing = new Map();
  for (const card of grid.children) existing.set(card.dataset.id, card);

  let previous = null;
  let index    = 0;

  for (const p of eligible) {
    let card = existing.get(p.id);
    if (!card) {
      card = document.createElement('div');
      card.className = 'result-card';
      card.setAttribute('role', 'listitem');

      const face = document.createElement('div');
      face.className = 'result-card-face';

      const nameEl = document.createElement('div');
      nameEl.className = 'result-card-name';

      card.append(face, nameEl);
    }
    existing.delete(p.id);

    card.dataset.id = p.id;
    card.style.setProperty('--card-index', String(index));
    card.classList.toggle('is-lowest',  isApart && p.vote === spread.low);
    card.classList.toggle('is-highest', isApart && p.vote === spread.high);

    const face = card.children[0];
    const want = p.hasVoted ? 'result-card-face' : 'result-card-face no-vote';
    if (face.className !== want) face.className = want;
    const faceText = p.hasVoted ? (p.vote || '—') : '—';
    if (face.textContent !== faceText) face.textContent = faceText;
    // Themes read the value back for decoration, e.g. the card table's corner
    // indices (themes.css), which have no markup of their own.
    if (face.dataset.val !== faceText) face.dataset.val = faceText;

    const nameEl = card.children[1];
    if (nameEl.textContent !== p.name) {
      nameEl.textContent = p.name;
      nameEl.title       = p.name;
    }

    const shouldFollow = previous ? previous.nextSibling : grid.firstChild;
    if (card !== shouldFollow) grid.insertBefore(card, shouldFollow);
    previous = card;
    index++;
  }

  for (const card of existing.values()) card.remove();

  // The cards survive between rounds, so restart the animation: drop the class,
  // force a style flush, add it back. It stays on, so a card that appears
  // mid-reveal flips in too, until the theme changes: each theme has its own
  // flip, and a new animation would start over.
  if (animate) {
    grid.classList.remove('is-flipping-in');
    void grid.offsetWidth;
    grid.classList.add('is-flipping-in');
    window.addEventListener('theme-changed', () => grid.classList.remove('is-flipping-in'), { once: true });
  }
}

function renderStats(container, room) {
  const { avg, median, nonNum, dist, maxCount } = computeVoteStats(room.participants);

  let html = '';

  if (avg !== null) {
    html += `
      <div class="stat-item">
        <div class="stat-value">${avg % 1 === 0 ? avg : avg.toFixed(1)}</div>
        <div class="stat-label">${t('stat-average')}</div>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item">
        <div class="stat-value">${median % 1 === 0 ? median : median.toFixed(1)}</div>
        <div class="stat-label">${t('stat-median')}</div>
      </div>
    `;
    if (nonNum.length > 0) html += `<div class="stat-divider"></div>`;
  }

  if (nonNum.length > 0) {
    const counts  = Object.create(null); // card labels as keys, see computeVoteStats
    for (const v of nonNum) counts[v] = (counts[v] || 0) + 1;
    const display = Object.entries(counts).map(([v, c]) => `${escHtml(v)}×${c}`).join(' ');
    html += `
      <div class="stat-item">
        <div class="stat-value" style="font-size:1.2rem;">${display}</div>
        <div class="stat-label">${t('stat-other')}</div>
      </div>
    `;
  }

  if (Object.keys(dist).length > 0) {
    if (html) html += `<div class="stat-divider"></div>`;
    const bars = Object.entries(dist)
      .sort(([a], [b]) => {
        const na = parseFloat(a), nb = parseFloat(b);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        return isNaN(na) - isNaN(nb); // labels go after numbers
      })
      .map(([v, c]) => {
        const pct = Math.round((c / maxCount) * 100);
        return `
          <div class="dist-row">
            <span class="dist-val">${escHtml(v)}</span>
            <div class="dist-bar-track"><div class="dist-bar-fill" style="width:${pct}%"></div></div>
            <span class="dist-count">${c}×</span>
          </div>`;
      }).join('');

    html += `
      <div class="vote-distribution">
        <div class="vote-distribution-label">${t('stat-distribution')}</div>
        <div class="dist-bars">${bars}</div>
      </div>
    `;
  }

  // Rewriting identical markup would replay the arrival of the statistics on
  // every unrelated room-state.
  if (container.innerHTML !== html) container.innerHTML = html;
}

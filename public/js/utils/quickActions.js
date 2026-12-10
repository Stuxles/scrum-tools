/**
 * Tracker quick actions for a revealed round.
 *
 * After a round the host updates the issue in the tracker by hand — in
 * GitLab that is a comment of quick actions such as
 * `/estimate 8h`, `/weight 8` and `/status "Impact bekend"`, one per line. This
 * builds that text from a template with a `{value}` placeholder, so the host copies it instead of
 * typing it each round.
 *
 * Pure functions only: the DOM side lives in `public/js/room/quick-actions.js`.
 */

import { computeVoteStats } from './stats.js';

/** Same rule as `computeVoteStats`: only a plain number is averaged. */
const NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * The template a host starts with: cards read as hours. One quick action per
 * line, because GitLab only processes "multiple commands when entered on
 * separate lines" (docs.gitlab.com/user/project/quick_actions).
 */
export const DEFAULT_QUICK_ACTION_TEMPLATE = '/estimate {value}h\n/weight {value}\n/status "Impact bekend"';

/** Longest template accepted; a comment of quick actions is one short line. */
export const QUICK_ACTION_TEMPLATE_MAX = 300;

/**
 * Cards that are no estimate: "no idea", "break", "infinite". They can be
 * voted, but never become the value written to the tracker.
 */
const META_CARDS = new Set(['❓', '?', '☕', '♾️', '∞']);

/**
 * The deck cards a round can be settled on, in deck order.
 * @param {string[]} deck
 * @returns {string[]}
 */
export function estimateCards(deck) {
  return (Array.isArray(deck) ? deck : []).filter(c => !META_CARDS.has(String(c).trim()));
}

/**
 * The value to put first in the picker: the deck card closest to the
 * average, because that is the number the team just looked at. A card
 * exactly halfway between two goes to the higher one, the cautious side of
 * an estimate. Votes 8, 5, 5 average 6 and give "6" on the standard deck;
 * on Fibonacci the same 6 sits between 5 and 8 and gives "5".
 *
 * A deck of labels (T-shirt sizes) has no average, so there it is the card
 * picked most, again with a tie to the higher card. Null when nobody voted
 * an estimate.
 *
 * @param {Array<{hasVoted?: boolean, vote?: string|null}>} participants
 * @param {string[]} deck
 * @returns {string|null}
 */
export function suggestQuickActionValue(participants, deck) {
  const cards = estimateCards(deck);
  const { avg } = computeVoteStats(participants || []);

  const numericCards = cards.filter(c => NUMBER.test(String(c).trim()));
  if (avg !== null && numericCards.length) {
    let best = null;
    let bestDist = Infinity;
    for (const card of numericCards) {
      const dist = Math.abs(Number(card) - avg);
      // A tie goes to the higher card, whatever order a custom deck is in.
      if (dist < bestDist || (dist === bestDist && Number(card) > Number(best))) {
        best = card;
        bestDist = dist;
      }
    }
    return best;
  }

  return mostPicked(participants, cards);
}

/** Card picked most among `cards`, tie to the later card in deck order. */
function mostPicked(participants, cards) {
  const counts = new Map();
  for (const p of participants || []) {
    if (!p?.hasVoted || p.vote == null) continue;
    if (!cards.includes(p.vote)) continue;
    counts.set(p.vote, (counts.get(p.vote) || 0) + 1);
  }

  let best = null;
  let bestCount = 0;
  for (const card of cards) {               // deck order: later wins a tie
    const c = counts.get(card) || 0;
    if (c > 0 && c >= bestCount) { best = card; bestCount = c; }
  }
  return best;
}

/**
 * Fill `{value}` in the template. Every occurrence is replaced; anything
 * else in the template is left exactly as typed.
 *
 * @param {string} template
 * @param {string} value
 * @returns {string}
 */
export function fillQuickActionTemplate(template, value) {
  return String(template ?? '').split('{value}').join(String(value ?? ''));
}

/**
 * A template as stored: line endings as `\n`, trimmed and capped. An empty result means "use the
 * default" to the caller.
 * @param {unknown} template
 * @returns {string}
 */
export function cleanQuickActionTemplate(template) {
  return String(template ?? '').replace(/\r\n?/g, '\n').trim().slice(0, QUICK_ACTION_TEMPLATE_MAX);
}

/**
 * How a card looks. The server and the statistics know the cards without a
 * number as emoji, but every device draws those its own way, so on screen they
 * are a mark in the theme's own colour.
 */

import { escHtml } from './escHtml.js';
import { t }       from './i18n.js';

/** `text` is what fits in a corner index, `icon` the symbol in icons.svg. */
const INFINITE = { meaning: 'card-infinite', text: '∞', icon: 'infinity' };
const UNKNOWN  = { meaning: 'card-unknown',  text: '?' };
const BREAK    = { meaning: 'card-break',    text: '',  icon: 'coffee' };
const SPECIAL  = new Map([['♾️', INFINITE], ['∞', INFINITE], ['❓', UNKNOWN], ['?', UNKNOWN], ['☕', BREAK]]);

/** What a card without a number means, or null for any other card. */
export const cardMeaning = (val) => (SPECIAL.has(val) ? t(SPECIAL.get(val).meaning) : null);

/** The card as plain text, for the corners of the card table. */
export const cardCorner = (val) => SPECIAL.get(val)?.text ?? val;

/**
 * The card as markup, escaped. Written the way a browser gives innerHTML back,
 * so a render can compare the two and leave an unchanged card alone.
 * @param {string} val
 * @returns {string}
 */
export function cardHtml(val) {
  const { icon } = SPECIAL.get(val) ?? {};
  if (!icon) return escHtml(cardCorner(val));
  return `<svg class="card-mark" role="img" aria-label="${escHtml(cardMeaning(val))}"><use href="/icons.svg#${icon}"></use></svg>`;
}

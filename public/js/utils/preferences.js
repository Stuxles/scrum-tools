/** What this browser remembers for its user: name, seats, and personal toggles. */

import { APP_NAME } from '../config.js';

/** localStorage key for persisting the user's display name. */
export const LS_NAME = `${APP_NAME.toLowerCase().replace(/[^a-z0-9]/g, '_')}_name`;

/** @returns {string} */
export const getSavedName = () => localStorage.getItem(LS_NAME) || localStorage.getItem('scrumpoker_name') || localStorage.getItem('stuxpoker_name') || '';

/** @param {string} name */
export const saveName = (name) => { if (name) localStorage.setItem(LS_NAME, name); };

/**
 * Per-room reconnect token, minted by the server on the first join and
 * replayed on every later join so the server recognises us as the same
 * person (page refresh, tab wake-up, socket reconnect) instead of matching
 * on the display name. Scoped per room so one room's token can never be
 * replayed into another. See src/utils/sessionToken.js.
 *
 * @param {string} roomId
 * @returns {string|null}
 */
export const getSessionToken = (roomId) =>
  (roomId ? localStorage.getItem(`scrum_token_${roomId}`) : null) || null;

/** @param {string} roomId @param {string} token */
export const setSessionToken = (roomId, token) => {
  if (roomId && token) localStorage.setItem(`scrum_token_${roomId}`, token);
};

/**
 * Whether this browser sits out the round, remembered per room so it can be
 * replayed on reconnect. Scoped per room for the same reason the session
 * token is: one global flag followed you into the next room, so joining a
 * second room silently pre-checked "toeschouwer" there — and, worse, the
 * reconnect path replays this value, so a stale `true` arriving on a
 * reconnect wiped the vote the grace window had just handed back.
 *
 * @param {string} roomId
 * @returns {boolean}
 */
export const getSpectatorPref = (roomId) =>
  Boolean(roomId) && localStorage.getItem(`scrum_spectator_${roomId}`) === 'true';

/** @param {string} roomId @param {boolean} isSpectator */
export const setSpectatorPref = (roomId, isSpectator) => {
  if (roomId) localStorage.setItem(`scrum_spectator_${roomId}`, isSpectator ? 'true' : 'false');
};

/** localStorage key for the personal confetti on/off preference ("no fun mode"). */
export const LS_CONFETTI = 'scrum_confetti_enabled';

/** @returns {boolean} Defaults to true (confetti on) when never set. */
export const getConfettiEnabled = () => localStorage.getItem(LS_CONFETTI) !== 'false';

/** @param {boolean} enabled */
export const setConfettiEnabled = (enabled) => localStorage.setItem(LS_CONFETTI, enabled ? 'true' : 'false');

/**
 * localStorage key for the disagreement alarm: the burst and toast when every
 * voter picked a different card. Opt-in, unlike the confetti, because it fires
 * on the rounds that are already tense.
 */
export const LS_CHAOS = 'scrum_chaos_enabled';

/** @returns {boolean} Defaults to false when never set -- you switch this one on. */
export const getChaosEnabled = () => localStorage.getItem(LS_CHAOS) === 'true';

/** @param {boolean} enabled */
export const setChaosEnabled = (enabled) => localStorage.setItem(LS_CHAOS, enabled ? 'true' : 'false');

/**
 * localStorage key for "Australia mode" — a purely cosmetic, personal
 * per-device preference that flips the whole page 180°. The class is set by
 * an early inline <script> in the <head> of every page (matching the theme
 * pattern) so it's active before first paint, no flash-then-flip.
 */
export const LS_AUSTRALIA = 'scrum_australia_mode';

/** @returns {boolean} Defaults to false (right-side up) when never set. */
export const getAustraliaModeEnabled = () => localStorage.getItem(LS_AUSTRALIA) === 'true';

/** @param {boolean} enabled */
export const setAustraliaModeEnabled = (enabled) => localStorage.setItem(LS_AUSTRALIA, enabled ? 'true' : 'false');

/**
 * Apply (or remove) the upside-down transform.
 *
 * Two mechanisms on purpose, each doing a job the other can't:
 *
 * - The `australia-mode` class on <html> is set by the boot script in each
 *   page's <head>, so the CSS rule (`html.australia-mode body`) already
 *   applies at first paint — no flash of a right-side-up page.
 * - The inline style on <body> is what makes toggling *after* load reliable.
 *   Style invalidation from a class change on the root element proved
 *   unreliable in practice, so the mode could be switched on but not back
 *   off. An inline style always applies, and it wins over the class rule,
 *   so the two never disagree.
 *
 * The transform deliberately targets <body>, not <html>: a transform on the
 * root element does not reliably recompute post-load — forcing
 * `transform: none` on it inline still left the page rotated.
 *
 * @param {boolean} enabled
 */
export function applyAustraliaMode(enabled) {
  document.documentElement.classList.toggle('australia-mode', enabled);
  if (document.body) document.body.style.transform = enabled ? 'rotate(180deg)' : 'none';
}

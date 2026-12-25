/**
 * Revealing a round, by hand or automatically once everyone has voted.
 * The host counts as a voter; spectators do not.
 */

import { info } from './logger.js';
// Shared with the browser on purpose: the server reveals on this and the
// progress bar is drawn from it, so two copies could contradict each other.
import { eligibleVoters } from '../../public/js/utils/stats.js';

/** @param {object} room @returns {Array<object>} */
const votersIn = (room) => eligibleVoters(Object.values(room.participants));

/**
 * How many eligible voters have voted, out of how many.
 *
 * @param {object} room
 * @returns {{ voted: number, total: number }}
 */
export function countVoters(room) {
  const voters = votersIn(room);
  return { voted: voters.filter(p => p.hasVoted).length, total: voters.length };
}

/**
 * Reveal the room and freeze who voted what. The results are drawn from this
 * snapshot, so someone leaving or turning spectator during the discussion does
 * not change the outcome on screen.
 *
 * @param {object} room
 */
export function revealRoom(room) {
  room.revealed = true;
  room.results  = votersIn(room).map(p => ({
    id: p.id, name: p.name, vote: p.vote, hasVoted: p.hasVoted, isSpectator: false, connected: true,
  }));
}

/**
 * Determine whether the room should flip to revealed right now.
 *
 * @param {object} room
 * @returns {boolean}
 */
export function shouldAutoReveal(room) {
  if (!room || !room.autoReveal || room.revealed) return false;

  const voters = votersIn(room);

  return voters.length > 0 && voters.every(p => p.hasVoted);
}

/**
 * Reveal the room if the auto-reveal condition is met.
 *
 * Logs here rather than at the call sites: auto-reveal can fire from a vote,
 * a spectator toggle, a kick, a disconnect or an expiring grace timer, and a
 * single line here catches all of them.
 *
 * @param {object} room
 * @returns {boolean} true when the room was just revealed
 */
export function applyAutoReveal(room) {
  if (!shouldAutoReveal(room)) return false;
  revealRoom(room);
  const { total } = countVoters(room);
  info('auto-reveal', `${room.id || '?'}: ${total} voters, everyone has voted`);
  return true;
}

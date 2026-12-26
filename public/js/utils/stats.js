/** Vote statistics. Pure functions: the server imports this file too. */

/**
 * Everyone who is part of the current round: the "y" in every "x / y gestemd"
 * on screen, and the people the consensus check looks at.
 *
 * The server decides on it when to auto-reveal and the browser draws the
 * progress bar from it, so keep it free of browser APIs.
 *
 * Spectators opted out. Someone offline who never voted drops out too, because
 * a round cannot wait on someone who is not there. Someone who voted and then
 * dropped off stays: their vote is part of the round.
 *
 * @param {Array<{ isSpectator?: boolean, connected?: boolean, hasVoted: boolean }>} participants
 * @returns {Array<object>}
 */
export function eligibleVoters(participants) {
  return participants.filter(p => !p.isSpectator && (p.connected !== false || p.hasVoted));
}

/**
 * Whether the presenter screen still shows the lobby. The first vote ends it,
 * not the first person: the rest are still aiming at the QR code then. It stays
 * ended between rounds, and comes back only when everyone has left.
 *
 * @param {{ revealed: boolean, participants: Array<{ hasVoted: boolean }> }} room
 * @param {boolean} wasLobby
 * @returns {boolean}
 */
export function isLobby({ revealed, participants }, wasLobby) {
  if (participants.length === 0) return true;
  return wasLobby && !revealed && !participants.some(p => p.hasVoted);
}

/**
 * The whole label has to be a number. parseFloat reads the leading digits and
 * stops, so custom cards "1 day" and "2 weeks" averaged to 1.5.
 * @param {string} card
 * @returns {boolean}
 */
export const isNumber = (card) => /^-?\d+(\.\d+)?$/.test(String(card).trim());

/**
 * @param {Array<{ hasVoted: boolean, vote: string|null }>} participants
 * @returns {{
 *   votes: string[],
 *   numeric: number[],
 *   nonNum: string[],
 *   avg: number|null,
 *   median: number|null,
 *   dist: Record<string, number>,
 *   maxCount: number,
 * }}
 */
export function computeVoteStats(participants) {
  const votes   = participants.filter(p => p.hasVoted).map(p => p.vote);
  const numeric  = votes.filter(isNumber).map(Number);
  const nonNum   = votes.filter(v => !isNumber(v));

  const avg    = numeric.length ? numeric.reduce((a, b) => a + b, 0) / numeric.length : null;
  const sorted = [...numeric].sort((a, b) => a - b);
  const median = sorted.length
    ? (sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)])
    : null;

  // Null-prototype: a custom card may be called `toString` or `__proto__`.
  const dist = Object.create(null);
  for (const v of votes) dist[v] = (dist[v] || 0) + 1;
  const maxCount = Math.max(...Object.values(dist), 1);

  return { votes, numeric, nonNum, avg, median, dist, maxCount };
}

/**
 * How far the estimates are apart, in steps of the deck, so it works for T-shirt
 * sizes too. Null with fewer than two estimates.
 *
 * @param {string[]} votes
 * @param {string[]} cards  The estimates in the deck, see estimateCards().
 * @returns {{ low: string, high: string, steps: number }|null}
 */
export function voteSpread(votes, cards) {
  const isNumeric = cards.every(c => !Number.isNaN(Number(c)));
  const order     = isNumeric ? [...cards].sort((a, b) => a - b) : cards; // a custom deck comes in any order
  const picked    = votes.map(v => order.indexOf(v)).filter(i => i !== -1);
  if (picked.length < 2) return null;
  const low  = Math.min(...picked);
  const high = Math.max(...picked);
  return { low: order[low], high: order[high], steps: high - low };
}

/**
 * True when every eligible voter voted and they all picked the same card
 * (numeric or not, e.g. all "❓" counts as consensus too). Requires at least 2
 * voters.
 *
 * @param {string[]} votes         The `votes` array from computeVoteStats.
 * @param {number}   eligibleCount How many people the round is waiting for.
 * @returns {boolean}
 */
export function isUnanimousConsensus(votes, eligibleCount) {
  return eligibleCount >= 2
    && votes.length === eligibleCount
    && new Set(votes).size === 1;
}

/**
 * True when every eligible voter voted and no two of them picked the same card.
 *
 * Requires at least 3 voters. Two people picking different cards happens all
 * the time and says nothing.
 *
 * @param {string[]} votes         The `votes` array from computeVoteStats.
 * @param {number}   eligibleCount How many people the round is waiting for.
 * @returns {boolean}
 */
export function isTotalDisagreement(votes, eligibleCount) {
  return eligibleCount >= 3
    && votes.length === eligibleCount
    && new Set(votes).size === eligibleCount;
}

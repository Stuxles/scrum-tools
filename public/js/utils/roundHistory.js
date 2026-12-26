/** The rounds of a session as text. No browser APIs, see tests/roundHistory.test.js. */

import { computeVoteStats } from './stats.js';

/** @param {{ votes: Array<{ name: string, vote: string }> }} round */
export function roundStats(round) {
  const { avg, median } = computeVoteStats(round.votes.map(v => ({ ...v, hasVoted: true })));
  return { avg: avg === null ? null : Number(avg.toFixed(1)), median };
}

/**
 * A Markdown table, for the sprint notes or an issue.
 * @param {Array<{ storyTitle: string, votes: Array<{ name: string, vote: string }> }>} rounds
 * @param {string[]} headers  Round, issue, average, median, votes.
 * @returns {string}
 */
export function historyMarkdown(rounds, headers) {
  const row = cells => `| ${cells.map(c => String(c ?? '').replace(/[\\|]/g, '\\$&')).join(' | ')} |`;
  return [
    row(headers),
    row(headers.map(() => '---')),
    ...rounds.map((round, i) => {
      const { avg, median } = roundStats(round);
      return row([i + 1, round.storyTitle, avg, median, round.votes.map(v => `${v.name}: ${v.vote}`).join(', ')]);
    }),
  ].join('\n');
}

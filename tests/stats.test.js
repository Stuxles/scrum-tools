import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { computeVoteStats, isUnanimousConsensus, isTotalDisagreement, isLobby } from '../public/js/utils/stats.js';

describe('computeVoteStats (pure vote-statistics calculation)', () => {
  test('no participants: everything is empty/null', () => {
    const stats = computeVoteStats([]);
    assert.strictEqual(stats.avg, null);
    assert.strictEqual(stats.median, null);
    assert.deepStrictEqual(stats.votes, []);
    // Keys, not the object: `dist` has a null prototype (see the
    // built-in-property test below) and deepStrictEqual compares prototypes.
    assert.deepStrictEqual(Object.keys(stats.dist), []);
    assert.strictEqual(stats.maxCount, 1, 'maxCount floors at 1 to avoid divide-by-zero in bar width');
  });

  test('counts every vote cast, including the host, and skips non-voters', () => {
    // The host is an ordinary voter now that presenting is its own thing, so
    // their card counts. Spectators never have hasVoted set, so they drop out
    // on their own without needing a separate filter.
    const stats = computeVoteStats([
      { isMaster: true,  hasVoted: true,  vote: '3' },
      { isMaster: false, hasVoted: false, vote: null },
      { isMaster: false, hasVoted: true,  vote: '5' },
    ]);
    assert.deepStrictEqual(stats.votes, ['3', '5']);
    assert.strictEqual(stats.avg, 4);
  });

  test('a card that only starts with a number is a label, not a number', () => {
    const stats = computeVoteStats([
      { hasVoted: true, vote: '1 day' },
      { hasVoted: true, vote: '2 weeks' },
      { hasVoted: true, vote: '0.5' },
      { hasVoted: true, vote: '8' },
    ]);
    assert.deepStrictEqual(stats.numeric, [0.5, 8]);
    assert.deepStrictEqual(stats.nonNum, ['1 day', '2 weeks']);
    assert.strictEqual(stats.avg, 4.25);
  });

  test('average and median for an odd number of numeric votes', () => {
    const stats = computeVoteStats([
      { isMaster: false, hasVoted: true, vote: '1' },
      { isMaster: false, hasVoted: true, vote: '3' },
      { isMaster: false, hasVoted: true, vote: '8' },
    ]);
    assert.strictEqual(stats.avg, 4);
    assert.strictEqual(stats.median, 3, 'median of [1,3,8] is the middle element');
  });

  test('median for an even number of numeric votes averages the two middle values', () => {
    const stats = computeVoteStats([
      { isMaster: false, hasVoted: true, vote: '2' },
      { isMaster: false, hasVoted: true, vote: '3' },
      { isMaster: false, hasVoted: true, vote: '5' },
      { isMaster: false, hasVoted: true, vote: '8' },
    ]);
    assert.strictEqual(stats.median, 4, '(3+5)/2 = 4');
  });

  test('non-numeric votes (❓, ☕) are excluded from avg/median but kept in nonNum and dist', () => {
    const stats = computeVoteStats([
      { isMaster: false, hasVoted: true, vote: '5' },
      { isMaster: false, hasVoted: true, vote: '❓' },
      { isMaster: false, hasVoted: true, vote: '☕' },
      { isMaster: false, hasVoted: true, vote: '❓' },
    ]);
    assert.strictEqual(stats.avg, 5, 'Only the numeric vote counts toward the average');
    assert.strictEqual(stats.median, 5);
    assert.deepStrictEqual(stats.nonNum.sort(), ['❓', '❓', '☕'].sort());
    assert.strictEqual(stats.dist['❓'], 2);
    assert.strictEqual(stats.dist['☕'], 1);
    assert.strictEqual(stats.dist['5'], 1);
  });

  test('all-non-numeric votes leave avg/median null', () => {
    const stats = computeVoteStats([
      { isMaster: false, hasVoted: true, vote: '☕' },
      { isMaster: false, hasVoted: true, vote: '☕' },
    ]);
    assert.strictEqual(stats.avg, null);
    assert.strictEqual(stats.median, null);
    assert.strictEqual(stats.dist['☕'], 2);
  });

  test('a card named after a built-in property is counted like any other', () => {
    // A custom deck allows any label up to ten characters, so `toString` and
    // `valueOf` are legal cards. On a plain-object tally `dist['toString']`
    // finds the inherited function, the count becomes a string, and maxCount
    // goes NaN, which breaks every bar in the chart.
    const stats = computeVoteStats([
      { hasVoted: true, vote: 'toString' },
      { hasVoted: true, vote: 'toString' },
      { hasVoted: true, vote: '__proto__' },
      { hasVoted: true, vote: '5' },
    ]);

    // Not compared to a literal, because `{ __proto__: 1 }` in an object
    // literal sets the prototype instead of a key.
    assert.strictEqual(stats.dist['toString'], 2);
    assert.strictEqual(stats.dist['__proto__'], 1);
    assert.strictEqual(stats.dist['5'], 1);
    assert.strictEqual(Object.keys(stats.dist).length, 3);
    assert.strictEqual(stats.maxCount, 2);
    for (const count of Object.values(stats.dist)) {
      assert.ok(Number.isFinite(Math.round((count / stats.maxCount) * 100)), 'every bar has a real width');
    }
  });

  test('maxCount reflects the highest single-vote-value frequency for bar scaling', () => {
    const stats = computeVoteStats([
      { isMaster: false, hasVoted: true, vote: '5' },
      { isMaster: false, hasVoted: true, vote: '5' },
      { isMaster: false, hasVoted: true, vote: '5' },
      { isMaster: false, hasVoted: true, vote: '8' },
    ]);
    assert.strictEqual(stats.maxCount, 3);
    assert.strictEqual(stats.dist['5'], 3);
    assert.strictEqual(stats.dist['8'], 1);
  });
});

describe('isUnanimousConsensus', () => {
  test('true when every eligible voter voted the same numeric card', () => {
    assert.strictEqual(isUnanimousConsensus(['5', '5', '5'], 3), true);
  });

  test('true when every eligible voter voted the same non-numeric card', () => {
    assert.strictEqual(isUnanimousConsensus(['❓', '❓'], 2), true);
  });

  test('false when votes differ', () => {
    assert.strictEqual(isUnanimousConsensus(['5', '8', '5'], 3), false);
  });

  test('false when not everyone eligible voted, even if the votes cast agree', () => {
    assert.strictEqual(isUnanimousConsensus(['5', '5'], 3), false, '2 of 3 eligible voters voted');
  });

  test('false for a single voter — agreeing with yourself is not a celebration', () => {
    assert.strictEqual(isUnanimousConsensus(['5'], 1), false);
  });

  test('false when there are no eligible voters', () => {
    assert.strictEqual(isUnanimousConsensus([], 0), false);
  });
});

describe('isTotalDisagreement', () => {
  test('true when three voters all picked a different card', () => {
    assert.strictEqual(isTotalDisagreement(['1', '3', '8'], 3), true);
  });

  test('false when two of them agree', () => {
    assert.strictEqual(isTotalDisagreement(['1', '3', '3'], 3), false);
  });

  test('false for two voters — disagreeing in a pair is not news', () => {
    assert.strictEqual(isTotalDisagreement(['1', '8'], 2), false);
  });

  test('false when not everyone eligible voted yet', () => {
    assert.strictEqual(isTotalDisagreement(['1', '3', '8'], 4), false);
  });

  test('never true at the same time as consensus', () => {
    const votes = ['5', '5', '5'];
    assert.strictEqual(isUnanimousConsensus(votes, 3), true);
    assert.strictEqual(isTotalDisagreement(votes, 3), false);
  });
});

describe('isLobby', () => {
  const room = (votes, revealed = false) => ({ revealed, participants: votes.map(hasVoted => ({ hasVoted })) });

  test('lasts while people come in, until the first vote', () => {
    assert.strictEqual(isLobby(room([]), true), true);
    assert.strictEqual(isLobby(room([false, false]), true), true);
    assert.strictEqual(isLobby(room([false, true]), true), false);
    assert.strictEqual(isLobby(room([false], true), true), false);
  });

  test('does not return for a new round, only once everyone has left', () => {
    assert.strictEqual(isLobby(room([false, false]), false), false);
    assert.strictEqual(isLobby(room([]), false), true);
  });
});

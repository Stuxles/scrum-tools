import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { startNewRound, startUndoableRound, undoNewRound, roundHistory } from '../src/store/rooms.js';
import { revealRoom } from '../src/utils/autoReveal.js';
import { historyMarkdown } from '../public/js/utils/roundHistory.js';

const seat = (name, vote) => ({ id: name, name, vote, hasVoted: vote !== null, connected: true });
const roomWith = (...seats) => ({ storyTitle: 'Login', participants: Object.fromEntries(seats.map(s => [s.id, s])) });

describe('Round history', () => {
  test('keeps revealed rounds only, and clears the issue for the next one', () => {
    const room = roomWith(seat('Anna', '3'), seat('Bram', null));
    startUndoableRound(room); // never revealed: nothing to keep
    assert.deepStrictEqual(roundHistory(room), []);
    assert.strictEqual(room.storyTitle, 'Login', 'still the same issue');

    Object.assign(room.participants.Anna, { vote: '5', hasVoted: true });
    revealRoom(room);
    const outcome = [{ storyTitle: 'Login', votes: [{ name: 'Anna', vote: '5' }] }];
    assert.deepStrictEqual(roundHistory(room), outcome, 'the round on the table counts');
    startUndoableRound(room);
    assert.deepStrictEqual(roundHistory(room), outcome);
    assert.strictEqual(room.storyTitle, '');

    undoNewRound(room);
    assert.strictEqual(room.storyTitle, 'Login');
    assert.deepStrictEqual(roundHistory(room), outcome, 'once, not twice');
  });

  test('a deck change after a reveal keeps the outcome and the issue', () => {
    const room = roomWith(seat('Anna', '5'));
    revealRoom(room);
    startNewRound(room);
    assert.strictEqual(roundHistory(room).length, 1);
    assert.strictEqual(room.storyTitle, 'Login');
  });

  test('is bounded', () => {
    const room = roomWith(seat('Anna', '5'));
    for (let i = 0; i < 205; i++) { revealRoom(room); startNewRound(room); }
    assert.strictEqual(roundHistory(room).length, 200);
  });

  test('becomes a Markdown table that a name cannot break', () => {
    const rounds = [
      { storyTitle: 'A | B', votes: [{ name: 'Anna', vote: '3' }, { name: 'Bram', vote: '5' }, { name: 'Chris', vote: '5' }] },
      { storyTitle: '', votes: [{ name: 'Anna', vote: 'XL' }] },
    ];
    assert.strictEqual(historyMarkdown(rounds, ['#', 'Issue', 'Avg', 'Median', 'Votes']), [
      '| # | Issue | Avg | Median | Votes |',
      '| --- | --- | --- | --- | --- |',
      '| 1 | A \\| B | 4.3 | 5 | Anna: 3, Bram: 5, Chris: 5 |',
      '| 2 |  |  |  | Anna: XL |',
    ].join('\n'));
  });
});

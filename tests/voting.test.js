/**
 * Direct tests for the two handlers that change a voter's own vote:
 * `handleVote` and `handleToggleSpectator`.
 *
 * The socket suites cover these paths end to end, but only on the way to
 * something else. Here the handlers are called straight on a seeded room with
 * a stub `io`, so each rule has one test that fails on its own when it breaks.
 * Both handlers end in `applyAutoReveal()`, so the auto-reveal cases below also
 * pin the shared predicate (bug 2 of the September 2026 review) at the two
 * places a voter can complete a round.
 */

import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { initBroadcast } from '../src/utils/broadcast.js';
import { rooms, deleteRoom } from '../src/store/rooms.js';
import { handleVote, handleToggleSpectator } from '../src/socket/handlers/roomHandlers.js';

/** Sockets the stub `io` knows, each recording the room states it was sent. */
const sockets = new Map();
initBroadcast({ sockets: { sockets } });

function fakeSocket(id) {
  const socket = { id, sent: [], emit(event, payload) { this.sent.push({ event, payload }); } };
  sockets.set(id, socket);
  return socket;
}

function participant(id, extra = {}) {
  return { id, name: id, vote: null, hasVoted: false, isSpectator: false, connected: true, ...extra };
}

/** A room with voters `a` and `b`, and the master `sm` watching as a spectator. */
function seedRoom({ autoReveal = false, revealed = false } = {}) {
  const room = {
    id: 'VOTE01',
    name: 'Voting',
    masterId: 'sm',
    deckType: 'fibonacci',
    deck: ['1', '2', '3', '5', '8', '?'],
    revealed,
    autoReveal,
    results: null,
    participants: {
      sm: participant('sm', { isSpectator: true }),
      a:  participant('a'),
      b:  participant('b'),
    },
  };
  rooms[room.id] = room;
  return room;
}

const roomStatesSentTo = (socket) => socket.sent.filter(m => m.event === 'room-state').length;

describe('Voting handlers', () => {
  let a;
  let b;

  beforeEach(() => {
    for (const key of Object.keys(rooms)) deleteRoom(key);
    sockets.clear();
    fakeSocket('sm');
    a = fakeSocket('a');
    b = fakeSocket('b');
  });

  after(() => {
    for (const key of Object.keys(rooms)) deleteRoom(key);
  });

  describe('handleVote', () => {
    test('records a card that is in the deck', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '5' });
      assert.equal(room.participants.a.vote, '5');
      assert.equal(room.participants.a.hasVoted, true);
      assert.equal(roomStatesSentTo(a), 1);
    });

    test('accepts a lowercase room code', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'vote01', vote: '3' });
      assert.equal(room.participants.a.vote, '3');
    });

    test('ignores a card that is not in the deck, and broadcasts nothing', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '13' });
      handleVote(a, { roomId: 'VOTE01', vote: '☕' });
      assert.equal(room.participants.a.vote, null);
      assert.equal(room.participants.a.hasVoted, false);
      assert.equal(roomStatesSentTo(a), 0);
    });

    test('a card not in the deck leaves an earlier vote standing', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '8' });
      handleVote(a, { roomId: 'VOTE01', vote: '21' });
      assert.equal(room.participants.a.vote, '8');
      assert.equal(room.participants.a.hasVoted, true);
    });

    test('does nothing after the reveal, neither a new card nor a clear', () => {
      const room = seedRoom();
      room.participants.a.vote = '3';
      room.participants.a.hasVoted = true;
      room.revealed = true;

      handleVote(a, { roomId: 'VOTE01', vote: '8' });
      handleVote(a, { roomId: 'VOTE01', vote: null });

      assert.equal(room.participants.a.vote, '3');
      assert.equal(room.participants.a.hasVoted, true);
      assert.equal(roomStatesSentTo(a), 0);
    });

    test('clicking the same card again clears the vote', () => {
      // The card deck sends `null` when the selected card is clicked again
      // (render-voting.js); every empty form must clear the same way.
      for (const empty of [null, '', undefined]) {
        const room = seedRoom();
        handleVote(a, { roomId: 'VOTE01', vote: '5' });
        handleVote(a, { roomId: 'VOTE01', vote: empty });
        assert.equal(room.participants.a.vote, null, `clear with ${JSON.stringify(empty)}`);
        assert.equal(room.participants.a.hasVoted, false, `clear with ${JSON.stringify(empty)}`);
      }
    });

    test('voting as a spectator makes you a voter again', () => {
      const room = seedRoom();
      room.participants.a.isSpectator = true;
      handleVote(a, { roomId: 'VOTE01', vote: '2' });
      assert.equal(room.participants.a.isSpectator, false);
      assert.equal(room.participants.a.hasVoted, true);
    });

    test('ignores a socket that is not in the room, or an unknown room', () => {
      const room = seedRoom();
      const stranger = fakeSocket('stranger');
      handleVote(stranger, { roomId: 'VOTE01', vote: '5' });
      handleVote(a, { roomId: 'NOPE99', vote: '5' });
      assert.equal(room.participants.stranger, undefined);
      assert.equal(room.participants.a.hasVoted, false);
    });

    test('the last vote reveals the room when auto-reveal is on', () => {
      const room = seedRoom({ autoReveal: true });
      handleVote(a, { roomId: 'VOTE01', vote: '3' });
      assert.equal(room.revealed, false, 'one of two voters is not complete');
      handleVote(b, { roomId: 'VOTE01', vote: '5' });
      assert.equal(room.revealed, true);
      assert.deepEqual(room.results.map(r => [r.id, r.vote]), [['a', '3'], ['b', '5']]);
    });

    test('the last vote does not reveal when auto-reveal is off', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '3' });
      handleVote(b, { roomId: 'VOTE01', vote: '5' });
      assert.equal(room.revealed, false);
    });

    test('an offline voter who has not voted does not hold up auto-reveal', () => {
      const room = seedRoom({ autoReveal: true });
      room.participants.b.connected = false;
      handleVote(a, { roomId: 'VOTE01', vote: '3' });
      assert.equal(room.revealed, true);
    });
  });

  describe('handleToggleSpectator', () => {
    test('switching to spectator clears the vote', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '8' });
      handleToggleSpectator(a, { roomId: 'VOTE01', isSpectator: true });
      assert.equal(room.participants.a.isSpectator, true);
      assert.equal(room.participants.a.vote, null);
      assert.equal(room.participants.a.hasVoted, false);
    });

    test('switching back to voter starts without a vote', () => {
      const room = seedRoom();
      handleToggleSpectator(a, { roomId: 'VOTE01', isSpectator: true });
      handleToggleSpectator(a, { roomId: 'VOTE01', isSpectator: false });
      assert.equal(room.participants.a.isSpectator, false);
      assert.equal(room.participants.a.hasVoted, false);
    });

    test('the remaining voters may be complete because of it: auto-reveal fires', () => {
      const room = seedRoom({ autoReveal: true });
      handleVote(a, { roomId: 'VOTE01', vote: '5' });
      assert.equal(room.revealed, false, 'b has not voted yet');

      handleToggleSpectator(b, { roomId: 'VOTE01', isSpectator: true });

      assert.equal(room.revealed, true);
      assert.deepEqual(room.results.map(r => r.id), ['a'], 'the new spectator is not in the results');
    });

    test('no reveal when the remaining voters are complete but auto-reveal is off', () => {
      const room = seedRoom();
      handleVote(a, { roomId: 'VOTE01', vote: '5' });
      handleToggleSpectator(b, { roomId: 'VOTE01', isSpectator: true });
      assert.equal(room.revealed, false);
    });

    test('no reveal when the last voter leaves for spectator: nobody voted', () => {
      const room = seedRoom({ autoReveal: true });
      handleToggleSpectator(a, { roomId: 'VOTE01', isSpectator: true });
      handleToggleSpectator(b, { roomId: 'VOTE01', isSpectator: true });
      assert.equal(room.revealed, false);
    });

    test('switching to voter never reveals, even with auto-reveal on', () => {
      const room = seedRoom({ autoReveal: true });
      room.participants.b.isSpectator = true;
      handleVote(a, { roomId: 'VOTE01', vote: '5' });
      assert.equal(room.revealed, true, 'a alone completes the round');

      const fresh = seedRoom({ autoReveal: true });
      fresh.participants.b.isSpectator = true;
      handleToggleSpectator(b, { roomId: 'VOTE01', isSpectator: false });
      assert.equal(fresh.revealed, false);
    });

    test('broadcasts the new state to everyone in the room', () => {
      seedRoom();
      handleToggleSpectator(a, { roomId: 'VOTE01', isSpectator: true });
      assert.equal(roomStatesSentTo(a), 1);
      assert.equal(roomStatesSentTo(b), 1);
    });
  });
});

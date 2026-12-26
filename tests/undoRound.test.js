import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { useSocketServer, waitForConnect, onceEvent, waitForRoomState } from './support/socketServer.js';
import { rooms } from '../src/store/rooms.js';

describe('Undoing a new round', () => {
  const { createClient } = useSocketServer();

  /** A presenter screen with Alice and Bob, neither of them host. */
  async function session() {
    const [screen, alice, bob] = [createClient(), createClient(), createClient()];
    await Promise.all([screen, alice, bob].map(waitForConnect));
    screen.emit('create-room', { deckType: 'standard' });
    const { roomId } = await onceEvent(screen, 'room-created');
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');
    alice.emit('join-room', { roomId, name: 'Alice' });
    const { sessionToken } = await onceEvent(alice, 'room-joined');
    bob.emit('join-room', { roomId, name: 'Bob' });
    await onceEvent(bob, 'room-joined');
    return { screen, alice, bob, roomId, aliceToken: sessionToken };
  }

  async function vote(client, roomId, card) {
    const done = waitForRoomState(client, (r) => r.participants.find(p => p.id === client.id)?.vote === card);
    client.emit('vote', { roomId, vote: card });
    await done;
  }

  async function reveal({ screen, roomId }) {
    const done = waitForRoomState(screen, (r) => r.revealed);
    screen.emit('reveal', { roomId });
    await done;
  }

  const votesOf = (room) => Object.fromEntries(room.participants.map(p => [p.name, p.vote]));

  test('brings back the results, and tells the screen who started the round', async () => {
    const s = await session();
    await vote(s.alice, s.roomId, '5');
    await vote(s.bob, s.roomId, '8');
    await reveal(s);

    const started = onceEvent(s.screen, 'round-started');
    s.bob.emit('reset', { roomId: s.roomId });
    assert.deepStrictEqual(await started, { by: 'Bob' });
    assert.strictEqual(rooms[s.roomId].round, 1);

    // A card for the next round, and a second press that must not replace what can be undone.
    await vote(s.alice, s.roomId, '3');
    s.bob.emit('reset', { roomId: s.roomId });

    const restored = waitForRoomState(s.screen, (r) => r.revealed);
    s.screen.emit('undo-reset', { roomId: s.roomId });
    const room = await restored;
    assert.deepStrictEqual(votesOf(room), { Alice: '5', Bob: '8' });
    assert.deepStrictEqual(room.results.map(p => p.vote), ['5', '8']);
    assert.strictEqual(room.canUndo, false);
    assert.strictEqual(room.round, 0, 'the same round again');
  });

  test('halfway a round it keeps newer cards and follows a seat to its new connection', async () => {
    const s = await session();
    await vote(s.alice, s.roomId, '5');
    await vote(s.bob, s.roomId, '8');
    s.screen.emit('reset', { roomId: s.roomId });
    assert.deepStrictEqual(await onceEvent(s.screen, 'round-started'), { by: null });
    s.screen.emit('reset', { roomId: s.roomId }); // an empty round: nothing to replace
    await vote(s.bob, s.roomId, '1');

    const back = createClient();
    await waitForConnect(back);
    back.emit('join-room', { roomId: s.roomId, name: 'Alice', sessionToken: s.aliceToken });
    await onceEvent(back, 'room-joined');

    const mine = waitForRoomState(back, (r) => !r.canUndo);
    s.screen.emit('undo-reset', { roomId: s.roomId });
    await mine;
    const seats = Object.values(rooms[s.roomId].participants);
    assert.strictEqual(seats.find(p => p.name === 'Alice').vote, '5');
    assert.strictEqual(seats.find(p => p.name === 'Bob').vote, '1');
    assert.strictEqual(rooms[s.roomId].revealed, false);
  });

  test('is for the host and screens only, and is over at the next reveal', async () => {
    const s = await session();
    await vote(s.alice, s.roomId, '5');
    await reveal(s);
    s.alice.emit('reset', { roomId: s.roomId });
    await onceEvent(s.screen, 'round-started');

    s.alice.emit('undo-reset', { roomId: s.roomId });
    await vote(s.alice, s.roomId, '3'); // handled after the undo, so that was refused
    assert.strictEqual(rooms[s.roomId].revealed, false);

    await reveal(s);
    assert.strictEqual(rooms[s.roomId].previousRound, null);
    s.screen.emit('undo-reset', { roomId: s.roomId });
    s.screen.emit('update-story-title', { roomId: s.roomId, storyTitle: 'x' });
    const room = await waitForRoomState(s.screen, (r) => r.storyTitle === 'x');
    assert.deepStrictEqual(votesOf(room), { Alice: '3', Bob: null });
  });
});

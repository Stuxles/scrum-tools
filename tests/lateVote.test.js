import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { useSocketServer, waitForConnect, onceEvent, waitForRoomState } from './support/socketServer.js';
import { voteSpread } from '../public/js/utils/stats.js';

describe('A vote after the reveal', () => {
  const { createClient } = useSocketServer();

  test('fills in a missing card, also after a reconnect, but never changes one', async () => {
    const [screen, alice, bob] = [createClient(), createClient(), createClient()];
    await Promise.all([screen, alice, bob].map(waitForConnect));
    screen.emit('create-room', { deckType: 'standard' });
    const { roomId } = await onceEvent(screen, 'room-created');
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');
    bob.emit('join-room', { roomId, name: 'Bob' });
    const { sessionToken } = await onceEvent(bob, 'room-joined');

    alice.emit('vote', { roomId, vote: '5' });
    await waitForRoomState(screen, (r) => r.participants.some(p => p.hasVoted));
    screen.emit('reveal', { roomId });
    await waitForRoomState(screen, (r) => r.revealed);

    const back = createClient();
    await waitForConnect(back);
    back.emit('join-room', { roomId, name: 'Bob', sessionToken });
    await onceEvent(back, 'room-joined');

    alice.emit('vote', { roomId, vote: '8' });
    alice.emit('vote', { roomId, vote: null });
    back.emit('vote', { roomId, vote: 'nonsense' });
    back.emit('vote', { roomId, vote: '3' });
    const room = await waitForRoomState(screen, (r) => r.results?.every(p => p.hasVoted));
    assert.deepStrictEqual(room.results.map(p => [p.name, p.vote]), [['Alice', '5'], ['Bob', '3']]);
    assert.strictEqual(room.revealed, true);
  });

  test('namesakes get a number, and keep their own name on a rename', async () => {
    const [a, b] = [createClient(), createClient()];
    await Promise.all([a, b].map(waitForConnect));
    a.emit('create-room', { deckType: 'standard' });
    const { roomId } = await onceEvent(a, 'room-created');
    a.emit('join-room', { roomId, name: 'Jan' });
    await onceEvent(a, 'room-joined');
    b.emit('join-room', { roomId, name: 'jan' });
    const { room } = await onceEvent(b, 'room-joined');
    assert.deepStrictEqual(room.participants.map(p => p.name), ['Jan', 'jan 2']);

    a.emit('update-name', { roomId, name: 'Jan' });
    const renamed = await waitForRoomState(b, () => true);
    assert.strictEqual(renamed.participants[0].name, 'Jan');
  });
});

describe('voteSpread', () => {
  const deck = ['1', '2', '3', '5', '8'];

  test('counts steps of the deck and skips cards that are no estimate', () => {
    assert.deepStrictEqual(voteSpread(['8', '2', '☕'], deck), { low: '2', high: '8', steps: 3 });
    assert.strictEqual(voteSpread(['3', '3'], deck).steps, 0);
    assert.strictEqual(voteSpread(['3', '5'], deck).steps, 1);
    assert.strictEqual(voteSpread(['3', '☕'], deck), null);
  });

  test('sorts a numeric custom deck, and keeps the order of labels', () => {
    assert.deepStrictEqual(voteSpread(['1', '5'], ['5', '3', '1']), { low: '1', high: '5', steps: 2 });
    assert.deepStrictEqual(voteSpread(['XL', 'S'], ['XS', 'S', 'M', 'L', 'XL']), { low: 'S', high: 'XL', steps: 3 });
  });
});

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { useSocketServer, waitForConnect, onceEvent } from './support/socketServer.js';
import { rooms } from '../src/store/rooms.js';

describe('Socket robustness / malformed payload handling', () => {
  const { createClient } = useSocketServer();

  const EVENTS = [
    'create-room', 'join-room', 'vote', 'toggle-spectator', 'claim-master',
    'reveal', 'reset', 'change-deck', 'update-name', 'update-story-title',
    'sm-transfer-master', 'kick-user',
  ];

  test('emitting every event with no payload does not crash the server', async () => {
    const client = createClient();
    await waitForConnect(client);

    for (const event of EVENTS) {
      client.emit(event); // undefined payload
    }
    // Give the server a tick to process, then prove it is still alive.
    await new Promise(r => setTimeout(r, 100));

    const probe = createClient();
    await waitForConnect(probe);
    probe.emit('create-room', { name: 'Still Alive', deckType: 'standard' });
    const { roomId } = await onceEvent(probe, 'room-created');
    assert.ok(roomId, 'Server still handles create-room after malformed payloads');
  });

  test('emitting every event with null payload does not crash the server', async () => {
    const client = createClient();
    await waitForConnect(client);

    for (const event of EVENTS) {
      client.emit(event, null);
    }
    await new Promise(r => setTimeout(r, 100));

    const probe = createClient();
    await waitForConnect(probe);
    probe.emit('create-room', { name: 'Alive2', deckType: 'standard' });
    const { roomId } = await onceEvent(probe, 'room-created');
    assert.ok(roomId, 'Server survives null payloads');
  });

  test('prototype-chain roomIds resolve to no room and do not crash', async () => {
    const client = createClient();
    await waitForConnect(client);

    for (const roomId of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      client.emit('vote', { roomId, vote: '5' });
      client.emit('reveal', { roomId });
      client.emit('reset', { roomId });
    }
    await new Promise(r => setTimeout(r, 100));

    // No polluted keys should have leaked into the store.
    assert.strictEqual(Object.keys(rooms).length, 0, 'No room created from prototype keys');

    const probe = createClient();
    await waitForConnect(probe);
    probe.emit('create-room', { name: 'Alive3', deckType: 'standard' });
    const { roomId } = await onceEvent(probe, 'room-created');
    assert.ok(roomId, 'Server survives prototype-key lookups');
  });

  test('lowercase roomId on vote is normalized and registers the vote', async () => {
    const master = createClient();
    const voter = createClient();
    await waitForConnect(master);
    await waitForConnect(voter);

    master.emit('create-room', { name: 'SM', deckType: 'fibonacci' });
    const { roomId } = await onceEvent(master, 'room-created');
    master.emit('join-room', { roomId, name: 'SM' });
    await onceEvent(master, 'room-joined');

    voter.emit('join-room', { roomId, name: 'Bob' });
    await onceEvent(voter, 'room-joined');

    // Vote using a lowercase room id — must be normalized server-side.
    voter.emit('vote', { roomId: roomId.toLowerCase(), vote: '8' });

    const state = await new Promise((resolve) => {
      const handler = ({ room }) => {
        const bob = room.participants.find(p => p.name === 'Bob');
        if (bob && bob.hasVoted) { master.off('room-state', handler); resolve(room); }
      };
      master.on('room-state', handler);
    });

    const bob = state.participants.find(p => p.name === 'Bob');
    assert.strictEqual(bob.hasVoted, true, 'Vote registered despite lowercase roomId');
  });
});

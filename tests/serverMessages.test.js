import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { useSocketServer, waitForConnect, onceEvent } from './support/socketServer.js';
import { rooms } from '../src/store/rooms.js';
import { MAX_ROOMS, MAX_ROOMS_PER_IP, MAX_PARTICIPANTS_PER_ROOM, MAX_DISPLAYS_PER_ROOM } from '../src/config.js';
import { translateServerMsg, translations } from '../public/js/utils/i18n.js';

/**
 * The seam between the server (English everywhere) and the bilingual UI.
 *
 * `translateServerMsg()` matches the server's error sentences by substring to
 * pick an i18n key. Nothing links the two ends: after rewording a message in
 * `src/` every other test still passes, but a Dutch viewer sees raw English.
 *
 * So these tests provoke each error against a real server and pass what the
 * handler emitted to the real matcher.
 */
describe('Server error messages reach the UI translated', () => {
  let originalLocalStorage;
  const { createClient } = useSocketServer();

  // `t()` reads the language out of localStorage, which Node does not have.
  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  /**
   * The message is translated when the matcher recognised it: the Dutch text
   * differs from what came off the wire, and is not the bare i18n key (which
   * is what `t()` returns for a key that does not exist).
   */
  function assertTranslated(emitted, expectedKey) {
    globalThis.localStorage.setItem('scrum_lang', 'nl');
    const shown = translateServerMsg(emitted);

    assert.notStrictEqual(shown, emitted,
      `the server said "${emitted}" and translateServerMsg() did not recognise it`);
    assert.notStrictEqual(shown, expectedKey,
      `${expectedKey} is missing from the dictionary, so t() returned the key itself`);
    assert.strictEqual(shown, translations.nl[expectedKey]);
  }

  test('"room does not exist" from join-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    const closed = onceEvent(client, 'room-closed'); // or the client keeps showing the old room
    client.emit('join-room', { roomId: 'NOSUCH', name: 'Alice' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-room-not-found-generic');
    await closed;
  });

  test('"room does not exist" from watch-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    const closed = onceEvent(client, 'room-closed'); // or the client keeps showing the old room
    client.emit('watch-room', { roomId: 'NOSUCH' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-room-not-found-generic');
    await closed;
  });

  test('"too few cards" from create-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    client.emit('create-room', { deckType: 'custom', customCards: ['1'], roomName: 'Thin' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-min-cards');
  });

  test('"too few cards" from change-deck', async () => {
    const client = createClient();
    await waitForConnect(client);
    client.emit('create-room', { deckType: 'standard', roomName: 'Decks' });
    const { roomId } = await onceEvent(client, 'room-created');
    client.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(client, 'room-joined');

    client.emit('change-deck', { roomId, deckType: 'custom', customCards: ['1'] });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-min-cards');
  });

  test('"server at its room limit" from create-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    // Fill the store directly: MAX_ROOMS real create-room calls would trip the
    // per-socket rate limiter long before they reached the ceiling.
    for (let i = 0; i < MAX_ROOMS; i++) rooms[`FULL${i}`] = { id: `FULL${i}`, participants: {}, displays: new Set() };

    client.emit('create-room', { deckType: 'standard', roomName: 'One too many' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-rooms-limit');
  });

  test('"network at its room limit" from create-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    for (const id of Object.keys(rooms)) delete rooms[id];
    client.emit('create-room', { deckType: 'standard', roomName: 'Mine' });
    const { roomId } = await onceEvent(client, 'room-created');
    // Clone the real room so the address is whatever the server recorded.
    for (let i = 1; i < MAX_ROOMS_PER_IP; i++) rooms[`MINE${i}`] = { ...rooms[roomId], id: `MINE${i}` };

    client.emit('create-room', { deckType: 'standard', roomName: 'One too many' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-rooms-limit');

    // Someone else's rooms do not count against this address.
    for (let i = 1; i < MAX_ROOMS_PER_IP; i++) rooms[`MINE${i}`].creatorIp = 'elsewhere';
    client.emit('create-room', { deckType: 'standard', roomName: 'Room for one more' });
    await onceEvent(client, 'room-created');
  });

  test('"room is full" from join-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    client.emit('create-room', { deckType: 'standard', roomName: 'Packed' });
    const { roomId } = await onceEvent(client, 'room-created');
    const room = rooms[roomId];
    for (let i = 0; i < MAX_PARTICIPANTS_PER_ROOM; i++) {
      room.participants[`seat${i}`] = { id: `seat${i}`, name: `P${i}`, vote: null, hasVoted: false, connected: true };
    }

    client.emit('join-room', { roomId, name: 'Zoe' });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-room-full');
    assert.ok(room.disconnectTimer, 'someone who is turned away does not stop the empty-room countdown');
  });

  test('"too many presenter screens" from watch-room', async () => {
    const client = createClient();
    await waitForConnect(client);
    client.emit('create-room', { deckType: 'standard', roomName: 'Screens' });
    const { roomId } = await onceEvent(client, 'room-created');
    for (let i = 0; i < MAX_DISPLAYS_PER_ROOM; i++) rooms[roomId].displays.add(`screen${i}`);

    client.emit('watch-room', { roomId });
    const err = await onceEvent(client, 'error');
    assertTranslated(err.message, 'toast-screens-full');
  });

  test('"too many actions" from the per-socket rate limiter', async () => {
    const client = createClient();
    await waitForConnect(client);
    const errored = onceEvent(client, 'error');
    // The limiter counts every event, so any 36 in one second will do.
    for (let i = 0; i < 40; i++) client.emit('vote', { roomId: 'NOSUCH', vote: '5' });
    const err = await errored;
    assertTranslated(err.message, 'toast-rate-limit');
  });

  test('"something went wrong" when a handler throws', async () => {
    // The safe dispatch in src/socket/index.js turns any handler throw into
    // this one message. `update-story-title` on a room the sender controls,
    // with a payload that cannot be stringified, is the cheapest way there.
    const client = createClient();
    await waitForConnect(client);
    client.emit('create-room', { deckType: 'standard', roomName: 'Throws' });
    const { roomId } = await onceEvent(client, 'room-created');
    client.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(client, 'room-joined');

    const errored = onceEvent(client, 'error');
    client.emit('update-story-title', { roomId, storyTitle: { toString: null } });
    const err = await errored;
    assertTranslated(err.message, 'toast-generic-error');
  });

  test('an unrecognised message passes through untouched', () => {
    // Every toast() goes through this function, including ones the client
    // already translated itself. Those must survive unchanged.
    globalThis.localStorage.setItem('scrum_lang', 'nl');
    assert.strictEqual(translateServerMsg('Naam bijgewerkt'), 'Naam bijgewerkt');
  });
});

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { useSocketServer, waitForConnect, onceEvent, waitForRoomState } from './support/socketServer.js';
import { closeRoom, isRoomUnattended, scheduleEmptyRoomCleanup } from '../src/utils/roomLifecycle.js';
import { MAX_DISPLAYS_PER_ROOM, SCREEN_ONLY_ROOM_MS, RECONNECT_GRACE_PERIOD_MS } from '../src/config.js';
import { rooms, deleteRoom } from '../src/store/rooms.js';
import { runMasterHandover } from '../src/socket/handlers/masterHandlers.js';

describe('Presenter screens (displays are not participants)', () => {
  const { createClient, io } = useSocketServer();

  /** Create a room (no display name) and return its id. */
  async function makeRoom(client, roomName = 'Test room') {
    client.emit('create-room', { deckType: 'standard', roomName });
    const { roomId } = await onceEvent(client, 'room-created');
    return roomId;
  }

  test('create-room needs no display name and falls back to a room-code name', async () => {
    const creator = createClient();
    await waitForConnect(creator);

    creator.emit('create-room', { deckType: 'standard' });
    const { roomId } = await onceEvent(creator, 'room-created');

    assert.strictEqual(rooms[roomId].name, `Room ${roomId}`);
    assert.strictEqual(rooms[roomId].masterId, null, 'a fresh room has no host yet');
    assert.strictEqual(rooms[roomId].masterName, '');
    assert.strictEqual(Object.keys(rooms[roomId].participants).length, 0, 'creating does not seat anyone');
  });

  test('watch-room attaches a display without creating a participant', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    const watched = await onceEvent(screen, 'room-watched');

    assert.strictEqual(watched.room.id, roomId);
    assert.strictEqual(Object.keys(rooms[roomId].participants).length, 0, 'a screen is not a participant');
    assert.ok(rooms[roomId].displays.has(screen.id), 'screen is tracked as a display');
  });

  test('attaching a screen re-renders nobody: no room-state goes out', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');

    // A display owns no state, so nothing about the room changes when one
    // attaches. A broadcast here would re-render every phone in the room on
    // every attach, and on a flaky connection that means every reconnect.
    const aliceStates = [];
    const screenStates = [];
    alice.on('room-state', (p) => aliceStates.push(p));

    const screen = createClient();
    await waitForConnect(screen);
    screen.on('room-state', (p) => screenStates.push(p));
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');
    await new Promise((r) => setTimeout(r, 150));

    assert.deepStrictEqual(aliceStates, [], 'a participant is not re-rendered by a screen attaching');
    assert.deepStrictEqual(screenStates, [], 'room-watched already carried the state; no second copy');

    // Still wired up: the next real change does reach the screen.
    const voted = waitForRoomState(screen, (r) => r.participants.some((p) => p.hasVoted));
    alice.emit('vote', { roomId, vote: '5' });
    await voted;
  });

  test('watch-room on a room that does not exist reports an error', async () => {
    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId: 'NOPE12' });
    const err = await onceEvent(screen, 'error');
    assert.match(err.message, /does not exist/);
  });

  test('without a screen the first participant to join becomes host, not the creator', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    const joined = await onceEvent(alice, 'room-joined');

    assert.strictEqual(joined.isMaster, true, 'first joiner picks up the vacant host role');
    assert.strictEqual(rooms[roomId].masterId, alice.id);
  });

  test('with a screen nobody becomes host by joining, but anyone can still claim the role', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    const joined = await onceEvent(alice, 'room-joined');
    assert.strictEqual(joined.isMaster, false, 'the screen runs the room');
    assert.strictEqual(rooms[roomId].masterId, null);

    alice.emit('claim-master', { roomId });
    await onceEvent(alice, 'became-master');
    assert.strictEqual(rooms[roomId].masterId, alice.id);
  });

  test('a room without a host gets one when its last screen stays away', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');
    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');

    screen.disconnect();
    await new Promise(r => setTimeout(r, 120));
    assert.ok(rooms[roomId].masterGraceTimer, 'the screen gets time to come back');
    assert.strictEqual(rooms[roomId].masterId, null, 'so nobody is promoted yet');

    // A reload brings it back and closes the window.
    const reloaded = createClient();
    await waitForConnect(reloaded);
    reloaded.emit('watch-room', { roomId });
    await onceEvent(reloaded, 'room-watched');
    assert.strictEqual(rooms[roomId].masterGraceTimer, null);

    reloaded.disconnect();
    await new Promise(r => setTimeout(r, 120));
    const promoted = onceEvent(alice, 'became-master');
    runMasterHandover(io, roomId, null);
    await promoted;
    assert.strictEqual(rooms[roomId].masterId, alice.id);
  });

  test('a display sees no votes before the reveal and every vote after it', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');

    const votedOnScreen = waitForRoomState(screen, (r) => r.participants.some(p => p.hasVoted));
    alice.emit('vote', { roomId, vote: '5' });
    const hidden = await votedOnScreen;

    const aliceHidden = hidden.participants.find(p => p.name === 'Alice');
    assert.strictEqual(aliceHidden.hasVoted, true, 'the screen shows that she voted');
    assert.strictEqual(aliceHidden.vote, null, 'but not what she voted');

    const revealedOnScreen = waitForRoomState(screen, (r) => r.revealed);
    screen.emit('reveal', { roomId });
    const shown = await revealedOnScreen;

    assert.strictEqual(shown.participants.find(p => p.name === 'Alice').vote, '5');
  });

  test('two presenter screens on one room both receive state', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screenA = createClient();
    const screenB = createClient();
    await waitForConnect(screenA);
    await waitForConnect(screenB);
    screenA.emit('watch-room', { roomId });
    await onceEvent(screenA, 'room-watched');
    screenB.emit('watch-room', { roomId });
    await onceEvent(screenB, 'room-watched');

    assert.strictEqual(rooms[roomId].displays.size, 2);

    const onA = waitForRoomState(screenA, (r) => r.participants.length === 1);
    const onB = waitForRoomState(screenB, (r) => r.participants.length === 1);

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });

    await Promise.all([onA, onB]);
  });

  test('a watching screen keeps the room alive after the last participant leaves, for a while', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');
    assert.strictEqual(rooms[roomId].disconnectTimer, undefined, 'no countdown while someone is seated');

    const before = Date.now();
    alice.disconnect();
    await new Promise(r => setTimeout(r, 150));

    const room = rooms[roomId];
    assert.ok(room, 'room still exists');
    assert.ok(room.disconnectTimer, 'the countdown starts even with a screen attached');
    assert.ok(room.lastParticipantAt >= before, 'the moment the last participant left is recorded');
    assert.ok(!isRoomUnattended(room), 'the screen holds the room inside its window');
    assert.ok(isRoomUnattended(room, room.lastParticipantAt + SCREEN_ONLY_ROOM_MS),
      'but not past SCREEN_ONLY_ROOM_MS');
  });

  test('a screen on a room nobody ever joined holds it only for the screen-only window', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const room = rooms[roomId];
    assert.ok(room.disconnectTimer, 'attaching a screen no longer cancels the countdown');
    assert.ok(!isRoomUnattended(room, room.createdAt + SCREEN_ONLY_ROOM_MS - 1));
    assert.ok(isRoomUnattended(room, room.createdAt + SCREEN_ONLY_ROOM_MS));
  });

  test('the countdown re-arms while screens hold the room, then closes it and tells them', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    try {
      rooms.MOCKED = {
        id: 'MOCKED', participants: {}, displays: new Set(['screen-socket']),
        createdAt: Date.now(),
      };
      scheduleEmptyRoomCleanup('MOCKED');

      t.mock.timers.tick(RECONNECT_GRACE_PERIOD_MS);
      assert.ok(rooms.MOCKED, 'still held by the screen after the normal grace period');
      assert.ok(rooms.MOCKED.disconnectTimer, 're-armed for the rest of the window');

      t.mock.timers.tick(SCREEN_ONLY_ROOM_MS - RECONNECT_GRACE_PERIOD_MS);
      assert.strictEqual(rooms.MOCKED, undefined, 'closed once the screen-only window ran out');
    } finally {
      deleteRoom('MOCKED');
      t.mock.timers.reset();
    }
  });

  test('a room caps its presenter screens, and a repeat watch-room is not a new screen', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screens = [];
    for (let i = 0; i < MAX_DISPLAYS_PER_ROOM; i++) {
      const s = createClient();
      await waitForConnect(s);
      s.emit('watch-room', { roomId });
      await onceEvent(s, 'room-watched');
      screens.push(s);
    }

    screens[0].emit('watch-room', { roomId });
    await onceEvent(screens[0], 'room-watched');
    assert.strictEqual(rooms[roomId].displays.size, MAX_DISPLAYS_PER_ROOM);

    const extra = createClient();
    await waitForConnect(extra);
    extra.emit('watch-room', { roomId });
    const err = await onceEvent(extra, 'error');
    assert.match(err.message, /too many presenter screens/);
    assert.ok(!rooms[roomId].displays.has(extra.id));

    screens[1].disconnect();
    await new Promise(r => setTimeout(r, 150));
    extra.emit('watch-room', { roomId });
    await onceEvent(extra, 'room-watched');
  });

  test('closing a room tells the screens still watching', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const closed = onceEvent(screen, 'room-closed');
    closeRoom(roomId);
    const payload = await closed;

    assert.strictEqual(payload.roomId, roomId);
    assert.strictEqual(rooms[roomId], undefined, 'room is gone');
  });

  test('a presenter screen can drive the room: reveal, reset, deck and story title', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId });
    await onceEvent(screen, 'room-watched');

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');
    alice.emit('vote', { roomId, vote: '5' });
    await new Promise(r => setTimeout(r, 100));

    // Reveal from the screen, not from the host.
    screen.emit('reveal', { roomId });
    await new Promise(r => setTimeout(r, 100));
    assert.strictEqual(rooms[roomId].revealed, true, 'screen may reveal');

    screen.emit('reset', { roomId });
    await new Promise(r => setTimeout(r, 100));
    assert.strictEqual(rooms[roomId].revealed, false, 'screen may start a new round');
    assert.strictEqual(rooms[roomId].participants[alice.id].hasVoted, false, 'votes cleared');

    screen.emit('update-story-title', { roomId, storyTitle: 'JIRA-204' });
    screen.emit('change-deck', { roomId, deckType: 'tshirt' });
    screen.emit('toggle-auto-reveal', { roomId, autoReveal: true });
    await new Promise(r => setTimeout(r, 120));

    assert.strictEqual(rooms[roomId].storyTitle, 'JIRA-204', 'screen may set the story title');
    assert.strictEqual(rooms[roomId].deckType, 'tshirt', 'screen may change the deck');
    assert.strictEqual(rooms[roomId].autoReveal, true, 'screen may toggle auto-reveal');
  });

  test('an ordinary participant still cannot drive the room', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const alice = createClient();   // first joiner -> host
    const bob   = createClient();   // plain participant
    await waitForConnect(alice);
    await waitForConnect(bob);
    alice.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(alice, 'room-joined');
    bob.emit('join-room', { roomId, name: 'Bob' });
    await onceEvent(bob, 'room-joined');

    bob.emit('vote', { roomId, vote: '5' });
    bob.emit('reveal', { roomId });
    bob.emit('change-deck', { roomId, deckType: 'tshirt' });
    bob.emit('reset', { roomId });
    await new Promise(r => setTimeout(r, 120));

    assert.strictEqual(rooms[roomId].revealed, false, 'a plain participant may not reveal');
    assert.strictEqual(rooms[roomId].deckType, 'standard', 'nor change the deck');
    assert.strictEqual(rooms[roomId].participants[bob.id].vote, '5', 'nor wipe a round that is still open');

    alice.emit('reveal', { roomId });
    await waitForRoomState(bob, (r) => r.revealed);
    const next = waitForRoomState(alice, (r) => !r.revealed);
    creator.emit('reset', { roomId });
    bob.emit('update-name', { roomId, name: 'Bobby' });
    await waitForRoomState(alice, (r) => r.participants.some(p => p.name === 'Bobby'));
    assert.strictEqual(rooms[roomId].revealed, true, 'someone outside the room may not either');

    bob.emit('reset', { roomId });
    await next;
    assert.strictEqual(rooms[roomId].participants[bob.id].hasVoted, false, 'after the reveal anyone may move on');
  });

  test('opening a screen never disturbs the seats already in the room', async () => {
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const alice = createClient();
    await waitForConnect(alice);
    alice.emit('join-room', { roomId, name: 'Alice' });
    const joined = await onceEvent(alice, 'room-joined');
    assert.strictEqual(joined.isMaster, true);
    alice.emit('vote', { roomId, vote: '5' });
    await new Promise(r => setTimeout(r, 100));

    // Same browser, second tab: the screen presents no token and must leave
    // Alice's seat, vote and host role where they are.
    const screen = createClient();
    await waitForConnect(screen);
    screen.emit('watch-room', { roomId, sessionToken: joined.sessionToken });
    await onceEvent(screen, 'room-watched');

    assert.strictEqual(Object.keys(rooms[roomId].participants).length, 1, 'seat untouched');
    assert.strictEqual(rooms[roomId].masterId, alice.id, 'still the host');
    assert.strictEqual(rooms[roomId].participants[alice.id].vote, '5', 'vote intact');
  });

  test('a connection that is both a screen and a seat is detached from both on disconnect', async () => {
    // Nothing in the UI does this, because joining and watching are separate
    // pages. But one socket can emit both, and disconnect cleanup has to handle
    // that.
    const creator = createClient();
    await waitForConnect(creator);
    const roomId = await makeRoom(creator);

    const both = createClient();
    await waitForConnect(both);
    both.emit('join-room', { roomId, name: 'Alice' });
    await onceEvent(both, 'room-joined');
    both.emit('watch-room', { roomId });
    await onceEvent(both, 'room-watched');

    // socket.io-client clears `.id` on disconnect, so hold on to it first.
    const bothId = both.id;
    assert.ok(rooms[roomId].displays.has(bothId), 'attached as a screen');
    assert.ok(rooms[roomId].participants[bothId], 'and holds a seat');

    both.disconnect();
    await new Promise(r => setTimeout(r, 150));

    assert.strictEqual(rooms[roomId].displays.has(bothId), false, 'screen detached');
    assert.strictEqual(rooms[roomId].participants[bothId].connected, false, 'seat marked away');
    assert.ok(rooms[roomId].disconnectTimer, 'room is unattended, so the countdown is running');
  });
  // The room's theme is what participants without a pick of their own get.
  describe('room theme', () => {
    test('a room starts on the creator\'s theme, and junk falls back to dark', async () => {
      const creator = createClient();
      await waitForConnect(creator);
      creator.emit('create-room', { deckType: 'standard', roomName: 'A', theme: 'paper' });
      const { roomId } = await onceEvent(creator, 'room-created');
      assert.strictEqual(rooms[roomId].theme, 'paper');

      creator.emit('create-room', { deckType: 'standard', roomName: 'B', theme: 'random' });
      const { roomId: other } = await onceEvent(creator, 'room-created');
      assert.strictEqual(rooms[other].theme, 'dark', 'random is a device choice, not a room theme');
    });

    test('a screen sets the theme and the phones get it', async () => {
      const creator = createClient();
      await waitForConnect(creator);
      const roomId = await makeRoom(creator);

      const alice = createClient();
      await waitForConnect(alice);
      alice.emit('join-room', { roomId, name: 'Alice' });
      const { room } = await onceEvent(alice, 'room-joined');
      assert.strictEqual(room.theme, 'dark');

      const screen = createClient();
      await waitForConnect(screen);
      screen.emit('watch-room', { roomId, theme: 'table' });
      const { room: watched } = await onceEvent(screen, 'room-watched');
      assert.strictEqual(watched.theme, 'dark', 'attaching never changes the theme: the screen wears the room\'s');

      const changed = waitForRoomState(alice, r => r.theme === 'blueprint');
      screen.emit('set-room-theme', { roomId, theme: 'blueprint' });
      await changed;
      assert.strictEqual(rooms[roomId].theme, 'blueprint');

      // A variant is a theme of its own, so the room carries it as is.
      const dark = waitForRoomState(alice, r => r.theme === 'flow-dark');
      screen.emit('set-room-theme', { roomId, theme: 'flow-dark' });
      await dark;
      assert.strictEqual(rooms[roomId].theme, 'flow-dark');
    });

    test('while a screen is attached, only a screen sets the theme', async () => {
      const creator = createClient();
      await waitForConnect(creator);
      const roomId = await makeRoom(creator);

      const host = createClient();
      await waitForConnect(host);
      host.emit('join-room', { roomId, name: 'Host' });
      await onceEvent(host, 'room-joined');
      const bob = createClient();
      await waitForConnect(bob);
      bob.emit('join-room', { roomId, name: 'Bob' });
      await onceEvent(bob, 'room-joined');

      // No screen yet: the host's look is the room's, a voter's is not.
      bob.emit('set-room-theme', { roomId, theme: 'paper' });
      host.emit('set-room-theme', { roomId, theme: 'flow' });
      await new Promise(r => setTimeout(r, 100));
      assert.strictEqual(rooms[roomId].theme, 'flow');

      const screen = createClient();
      await waitForConnect(screen);
      screen.emit('watch-room', { roomId });
      await onceEvent(screen, 'room-watched');
      screen.emit('set-room-theme', { roomId, theme: 'table' });
      host.emit('set-room-theme', { roomId, theme: 'light' });
      screen.emit('set-room-theme', { roomId, theme: 'constructor' });
      await new Promise(r => setTimeout(r, 100));
      assert.strictEqual(rooms[roomId].theme, 'table');
    });
  });
});

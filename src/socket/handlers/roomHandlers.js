import {
  rooms, sanitizeRoom, clearMasterClaim, clearParticipantGrace, clearVote, isConnected,
} from '../../store/rooms.js';
import {
  DECKS, DECK_MIN_CARDS, parseCustomDeck, parseRoomTheme,
  MAX_ROOMS, MAX_ROOMS_PER_IP, MAX_PARTICIPANTS_PER_ROOM, MAX_DISPLAYS_PER_ROOM, TRUST_PROXY,
} from '../../config.js';
import { generateRoomId, normalizeRoomId } from '../../utils/roomId.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { scheduleRoomCleanup, scheduleEmptyRoomCleanup } from '../../utils/roomLifecycle.js';
import { cleanText }           from '../../utils/cleanText.js';
import { generateSessionToken, normalizeSessionToken } from '../../utils/sessionToken.js';
import { info, warn }          from '../../utils/logger.js';
import { forwardedClientIp }   from '../../utils/clientIp.js';

/**
 * The address a socket connected from, for the per-IP room cap.
 * X-Forwarded-For is only read when TRUST_PROXY is set — otherwise a client
 * could name its own address and dodge the cap. A hop count picks the right
 * entry behind a proxy chain (Bunny CDN plus a local reverse proxy is 2);
 * see `forwardedClientIp()`.
 *
 * @param {import('socket.io').Socket} socket
 * @returns {string}
 */
function clientIp(socket) {
  return forwardedClientIp(socket.handshake.headers['x-forwarded-for'], socket.handshake.address, TRUST_PROXY);
}

/**
 * Create a room. Deliberately takes no display name: creating a room is
 * setting up the presenter screen, and a screen is not a person. The first
 * client to actually join becomes host — see `handleJoinRoom`, which claims
 * the role whenever `masterId` is still null.
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleCreateRoom(socket, { deckType, customCards, roomName, theme }) {
  // Before anything is allocated: an open server hands out rooms to anyone who
  // can open a socket, so without a ceiling a loop of create-room calls grows
  // the store until the process dies. See MAX_ROOMS in config.js.
  if (MAX_ROOMS && Object.keys(rooms).length >= MAX_ROOMS) {
    warn('limit', `room limit reached (${MAX_ROOMS})`);
    socket.emit('error', { message: 'The server is at its room limit. Try again later.' });
    return;
  }

  // The global ceiling alone lets one visitor take every room and lock the
  // rest out, so each address also gets only a share of it.
  const creatorIp = clientIp(socket);
  if (MAX_ROOMS_PER_IP
      && Object.values(rooms).filter(r => r.creatorIp === creatorIp).length >= MAX_ROOMS_PER_IP) {
    warn('limit', `${creatorIp} reached per-IP room limit (${MAX_ROOMS_PER_IP})`);
    socket.emit('error', { message: 'Your network is at its room limit. Try again later.' });
    return;
  }

  // Test for 'custom' BEFORE falling back on the presets, exactly as
  // handleChangeDeck does. There is no DECKS.custom — it is a marker for
  // "use the cards in this payload" — so a `DECKS[deckType] ? ... : 'standard'`
  // guard up front rewrote every custom deck to the standard one and silently
  // threw the supplied cards away.
  let deck;
  if (deckType === 'custom') {
    deck = parseCustomDeck(customCards);
    if (deck.length < DECK_MIN_CARDS) {
      socket.emit('error', { message: 'Enter at least 2 cards for a custom deck.' });
      return;
    }
  } else {
    deckType = DECKS[deckType] ? deckType : 'standard';
    // Copy the preset — assigning DECKS[deckType] by reference would make every
    // room share one array, so a single in-place mutation anywhere would corrupt
    // the deck globally, for every room and every future room.
    deck = [...DECKS[deckType]];
  }

  let roomId;
  let attempts = 0;
  do {
    roomId = generateRoomId();
    if (++attempts > 100) {
      socket.emit('error', { message: 'Could not generate a unique room code. The server is full.' });
      return;
    }
  } while (rooms[roomId]);

  rooms[roomId] = {
    id:           roomId,
    name:         cleanText(roomName, 60, `Room ${roomId}`),
    masterId:     null,
    masterName:   '',     // display/logging only — never used to grant the role
    masterToken:  null,   // session token of the current SM; see utils/sessionToken.js
    deckType,
    deck,
    storyTitle:   '',
    // The creator's look, until a presenter screen says otherwise.
    theme:        parseRoomTheme(theme) ?? 'dark',
    revealed:     false,
    autoReveal:   false,
    participants: {},
    displays:     new Set(),
    createdAt:    Date.now(),
    creatorIp,            // per-IP room cap only; never sent to a client
  };

  scheduleRoomCleanup(roomId);
  // A new room is unattended until someone joins or points a screen at it,
  // and both of those clear this timer. Without it an abandoned room waited
  // out the 24h cleanup instead of the 30m one. See scheduleEmptyRoomCleanup.
  scheduleEmptyRoomCleanup(roomId);
  socket.emit('room-created', { roomId });
  info('room', `${roomId} created (${rooms[roomId].name})`);
}

/**
 * Attach a presenter screen (`watch-room`).
 *
 * A display joins the Socket.IO room for broadcasts but is never added to
 * `room.participants`, so it falls outside every vote calculation without a
 * single filter having to know about it. Multiple displays on one room are
 * fine: a display owns no state, so there is nothing for a second one to
 * inherit or conflict with.
 *
 * Deliberately takes no session token. Dropping the seat of whoever holds a
 * matching token sounds tidy, but the token is per browser, not per tab: open
 * a screen in a second tab of a browser already sitting in the room and it
 * would delete the seat of the tab still using it. A seat left behind by
 * navigating away expires on its own through the normal grace window.
 *
 * @param {import('socket.io').Socket} socket
 * @param {{ roomId: string }} payload
 */
export function handleWatchRoom(socket, { roomId } = {}) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room) {
    socket.emit('error', { message: `Room "${roomId}" does not exist. Check the code.` });
    return;
  }

  if (!room.displays) room.displays = new Set();

  // Screens were not counted at all, and every one costs a broadcast per state
  // change. A screen that is already attached (a repeated watch-room on the
  // same connection) is not a new one.
  if (MAX_DISPLAYS_PER_ROOM && !room.displays.has(socket.id)
      && room.displays.size >= MAX_DISPLAYS_PER_ROOM) {
    warn('limit', `room ${roomId} reached presenter screen limit (${MAX_DISPLAYS_PER_ROOM})`);
    socket.emit('error', { message: `Room "${roomId}" has too many presenter screens (max ${MAX_DISPLAYS_PER_ROOM}).` });
    return;
  }

  // A pending deletion is left running on purpose. A screen keeps the room
  // alive, but only for SCREEN_ONLY_ROOM_MS after the last participant left:
  // the timer re-checks when it fires and re-arms while that window is open.
  // Cancelling it here was what let one open screen hold a room for a day.
  room.displays.add(socket.id);
  socket.join(roomId);

  // `room-watched` is the whole handover: a display owns no state, so nothing
  // about the room changed for anyone else. The `broadcastRoomState()` that
  // used to follow it re-rendered every phone in the room — and the screen
  // itself a second time — for every attach, which on a flaky connection is
  // every reconnect. That is what the presenter screen is re-attaching after.
  socket.emit('room-watched', { room: sanitizeRoom(room, null) });

  info('watch', `presenter screen → ${roomId} (${room.displays.size} screen(s))`);
}

/**
 * The seat a returning client left behind under its previous socket id.
 *
 * Matches on the session token, never on the display name, and also when the
 * seat still reads as connected: a client can be back before the server has
 * noticed that its old connection died.
 *
 * @param {import('../../store/rooms.js').Room} room
 * @param {string|null} token
 * @param {string} socketId
 */
function findPreviousSeat(room, token, socketId) {
  if (!token) return null;
  return Object.values(room.participants).find(p => p.id !== socketId && p.sessionToken === token) ?? null;
}

/**
 * Move a returning client's seat (vote, role, spectator state) to its new socket id.
 *
 * @param {import('socket.io').Server} io
 * @param {import('../../store/rooms.js').Room} room
 * @param {import('../../store/rooms.js').Participant} seat
 * @param {string} socketId
 */
function moveSeat(io, room, seat, socketId) {
  const oldId = seat.id;
  if (isConnected(seat)) {
    // Usually a second tab of the same browser, which shares the token.
    // `superseded` keeps the first tab from being told the host kicked it.
    const oldSocket = io.sockets.sockets.get(oldId);
    if (oldSocket) {
      oldSocket.emit('kicked', { reason: 'superseded' });
      oldSocket.disconnect(true);
    }
  }
  // After the disconnect above: that arms a grace timer for the old seat.
  clearParticipantGrace(room, oldId);
  delete room.participants[oldId];
  room.participants[socketId] = { ...seat, id: socketId };
  if (room.masterId === oldId) room.masterId = socketId;
}

/**
 * Let a joining client take the Scrum Master role if it is theirs or nobody's.
 *
 * A token matching `masterToken` reclaims the role as long as no host is
 * present. Anyone else only gets it when no claim is open; `masterGraceTimer`
 * says whether one is (see scheduleMasterHandover).
 *
 * @param {import('../../store/rooms.js').Room} room
 * @param {string} socketId
 * @param {string} name
 * @param {string|null} token
 */
function takeMasterRoleIfFree(room, socketId, name, token) {
  const master       = room.masterId ? room.participants[room.masterId] : null;
  const masterAbsent = !master || !isConnected(master);

  if (token && room.masterToken === token && masterAbsent) {
    clearMasterClaim(room);
    room.masterId   = socketId;
    room.masterName = name;
    info('master-grace', `${name} reclaimed SM by session token in room ${room.id}`);
  } else if (!room.masterId || (masterAbsent && !room.masterGraceTimer)) {
    room.masterId   = socketId;
    room.masterName = name;
  }
}

/**
 * Seat a client, or refresh the seat it already has.
 *
 * @param {import('../../store/rooms.js').Room} room
 * @param {string} socketId
 * @param {{ name: string, isSpectator?: unknown, token: string|null }} client
 * @returns {import('../../store/rooms.js').Participant}
 */
function takeSeat(room, socketId, { name, isSpectator, token }) {
  const seat = room.participants[socketId] ??= {
    id: socketId, name, vote: null, hasVoted: false, isSpectator: Boolean(isSpectator),
  };
  seat.name           = name;
  seat.connected      = true;
  seat.disconnectedAt = null;
  seat.sessionToken   = seat.sessionToken || token || generateSessionToken();

  if (isSpectator !== undefined) {
    seat.isSpectator = Boolean(isSpectator);
    if (seat.isSpectator) clearVote(seat);
  }
  return seat;
}

/**
 * Join a room, or come back to it (`join-room`).
 *
 * Identity across reconnects is proven by the session token, never by the
 * display name: names are not unique and anyone can type the host's. A client
 * without a known token is a new participant. See docs/wiki/roles.md.
 *
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 */
export function handleJoinRoom(io, socket, { roomId, name, isSpectator, sessionToken }) {
  roomId = normalizeRoomId(roomId);
  name   = cleanText(name, 40, 'Anoniem');

  const room = rooms[roomId];
  if (!room) {
    socket.emit('error', { message: `Room "${roomId}" does not exist. Check the code.` });
    return;
  }

  // Someone is here, so the empty-room countdown stops.
  if (room.disconnectTimer) {
    clearTimeout(room.disconnectTimer);
    delete room.disconnectTimer;
  }

  const token        = normalizeSessionToken(sessionToken);
  const previousSeat = findPreviousSeat(room, token, socket.id);

  // Someone coming back already counts towards the limit, so a full room never locks them out.
  const isNewcomer = !previousSeat && !room.participants[socket.id];
  if (MAX_PARTICIPANTS_PER_ROOM && isNewcomer
      && Object.keys(room.participants).length >= MAX_PARTICIPANTS_PER_ROOM) {
    warn('limit', `room ${roomId} reached participant limit (${MAX_PARTICIPANTS_PER_ROOM})`);
    socket.emit('error', { message: `Room "${roomId}" is full (max ${MAX_PARTICIPANTS_PER_ROOM} participants).` });
    return;
  }

  if (previousSeat) {
    moveSeat(io, room, previousSeat, socket.id);
    info('reconnect', `${name} is back in room ${roomId} (vote/role restored)`);
  }

  takeMasterRoleIfFree(room, socket.id, name, token);
  const seat     = takeSeat(room, socket.id, { name, isSpectator, token });
  const isMaster = room.masterId === socket.id;
  if (isMaster) room.masterToken = seat.sessionToken;

  socket.join(roomId);
  // The token goes to this client only; sanitizeRoom leaves it out.
  socket.emit('room-joined', { room: sanitizeRoom(room, socket.id), isMaster, sessionToken: seat.sessionToken });
  broadcastRoomState(roomId);

  info('join', `${name} → ${roomId} (${Object.keys(room.participants).length} in room)`);
}

/** @param {import('socket.io').Socket} socket */
export function handleUpdateName(socket, { roomId, name }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !room.participants[socket.id]) return;

  name = cleanText(name, 40, '');
  if (!name) return;

  // Keep masterName in sync when the SM renames themselves
  if (room.masterId === socket.id) room.masterName = name;

  room.participants[socket.id].name = name;
  broadcastRoomState(roomId);
}

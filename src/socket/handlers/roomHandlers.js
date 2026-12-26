/** Getting into a room: creating it, joining it, attaching a screen, and your name in it. */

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
 * The address a socket connected from, for the per-IP room cap. X-Forwarded-For
 * is only read when TRUST_PROXY is set. Otherwise a client could name its own
 * address and dodge the cap. A hop count picks the right entry behind a proxy
 * chain (Bunny CDN plus a local reverse proxy is 2). See `forwardedClientIp()`.
 *
 * @param {import('socket.io').Socket} socket
 * @returns {string}
 */
function clientIp(socket) {
  return forwardedClientIp(socket.handshake.headers['x-forwarded-for'], socket.handshake.address, TRUST_PROXY);
}

/**
 * Create a room. It takes no display name, because creating a room sets up the
 * presenter screen and seats nobody. The first client to join becomes host (see
 * `takeMasterRoleIfFree`).
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleCreateRoom(socket, { deckType, customCards, roomName, theme }) {
  // Anyone who can open a socket can create rooms, see MAX_ROOMS in config.js.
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

  // Test for 'custom' first: it is not in DECKS, so the fallback below would
  // turn it into the standard deck.
  let deck;
  if (deckType === 'custom') {
    deck = parseCustomDeck(customCards);
    if (deck.length < DECK_MIN_CARDS) {
      socket.emit('error', { message: 'Enter at least 2 cards for a custom deck.' });
      return;
    }
  } else {
    deckType = DECKS[deckType] ? deckType : 'standard';
    // Copy, or every room would share (and could corrupt) the same preset array.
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
    masterName:   '',     // for display and logging, never used to grant the role
    masterToken:  null,   // session token of the current SM, see utils/sessionToken.js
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
    creatorIp,            // for the per-IP room cap, never sent to a client
  };

  scheduleRoomCleanup(roomId);
  // A new room has nobody in it yet. Joining stops this countdown.
  scheduleEmptyRoomCleanup(roomId);
  socket.emit('room-created', { roomId });
  info('room', `${roomId} created (${rooms[roomId].name})`);
}

/**
 * `room-closed` too, because after a server restart the client still shows a
 * room that no longer exists.
 *
 * @param {import('socket.io').Socket} socket
 * @param {string} roomId
 */
function refuseUnknownRoom(socket, roomId) {
  socket.emit('error', { message: `Room "${roomId}" does not exist. Check the code.` });
  socket.emit('room-closed', { roomId });
}

/**
 * Attach a presenter screen (`watch-room`).
 *
 * A screen receives broadcasts but is not in `room.participants`, so it falls
 * outside every vote calculation. It owns no state, so several per room are fine.
 *
 * Takes no session token. Tabs of one browser share it, so matching on it would
 * remove the seat of another tab that is still in use.
 *
 * @param {import('socket.io').Socket} socket
 * @param {{ roomId: string }} payload
 */
export function handleWatchRoom(socket, { roomId } = {}) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room) {
    refuseUnknownRoom(socket, roomId);
    return;
  }

  if (!room.displays) room.displays = new Set();

  // Every screen costs a broadcast per state change. A repeated watch-room on
  // the same connection is not a new screen.
  if (MAX_DISPLAYS_PER_ROOM && !room.displays.has(socket.id)
      && room.displays.size >= MAX_DISPLAYS_PER_ROOM) {
    warn('limit', `room ${roomId} reached presenter screen limit (${MAX_DISPLAYS_PER_ROOM})`);
    socket.emit('error', { message: `Room "${roomId}" has too many presenter screens (max ${MAX_DISPLAYS_PER_ROOM}).` });
    return;
  }

  // Leave a pending deletion running: screens alone only hold a room for a
  // limited time (see scheduleEmptyRoomCleanup).
  room.displays.add(socket.id);
  socket.join(roomId);
  if (!room.masterId) clearMasterClaim(room); // the screen runs the room again

  // No broadcast: nothing changed for anyone else.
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
  // The results too, or a late vote would show up as an extra person.
  for (const p of [...(room.results ?? []), ...(room.previousRound?.results ?? [])]) {
    if (p.id === oldId) p.id = socketId;
  }
}

/**
 * Let a joining client take the Scrum Master role if it is theirs or nobody's.
 *
 * A token matching `masterToken` reclaims the role as long as no host is
 * present. Anyone else only gets it when no claim is open, which
 * `masterGraceTimer` tells (see scheduleMasterHandover), and no presenter
 * screen is running the room. They can still take it with `claim-master`.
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
  } else if (masterAbsent && !room.masterGraceTimer && !room.displays?.size) {
    room.masterId   = socketId;
    room.masterName = name;
  }
}

/**
 * Two people called Jan become "Jan" and "Jan 2", because on screen nobody could
 * tell them apart. Names still prove nothing, see docs/wiki/roles.md.
 *
 * @param {import('../../store/rooms.js').Room} room
 * @param {string} name
 * @param {string} socketId  The seat the name is for.
 * @returns {string}
 */
function uniqueName(room, name, socketId) {
  const taken = new Set(Object.values(room.participants).filter(p => p.id !== socketId).map(p => p.name.toLowerCase()));
  let unique = name;
  for (let n = 2; taken.has(unique.toLowerCase()); n++) unique = `${name.slice(0, 36)} ${n}`;
  return unique;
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
  name   = cleanText(name, 40, 'Anonymous');

  const room = rooms[roomId];
  if (!room) {
    refuseUnknownRoom(socket, roomId);
    return;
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

  // Someone is here, so the empty-room countdown stops.
  if (room.disconnectTimer) {
    clearTimeout(room.disconnectTimer);
    delete room.disconnectTimer;
  }

  if (previousSeat) {
    moveSeat(io, room, previousSeat, socket.id);
    info('reconnect', `${name} is back in room ${roomId} (vote/role restored)`);
  }

  name = uniqueName(room, name, socket.id);
  takeMasterRoleIfFree(room, socket.id, name, token);
  const seat     = takeSeat(room, socket.id, { name, isSpectator, token });
  const isMaster = room.masterId === socket.id;
  if (isMaster) room.masterToken = seat.sessionToken;

  socket.join(roomId);
  // The token goes to this client only. sanitizeRoom leaves it out.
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
  name = uniqueName(room, name, socket.id);

  // Keep masterName in sync when the SM renames themselves
  if (room.masterId === socket.id) room.masterName = name;

  room.participants[socket.id].name = name;
  broadcastRoomState(roomId);
}

import { rooms, sanitizeRoom } from '../../store/rooms.js';
import {
  DECKS, DECK_MIN_CARDS, parseCustomDeck, parseRoomTheme,
  MAX_ROOMS, MAX_ROOMS_PER_IP, MAX_PARTICIPANTS_PER_ROOM, MAX_DISPLAYS_PER_ROOM, TRUST_PROXY,
} from '../../config.js';
import { generateRoomId, normalizeRoomId } from '../../utils/roomId.js';
import {
  broadcastRoomState,
  scheduleRoomCleanup,
  scheduleEmptyRoomCleanup,
} from '../../utils/broadcast.js';
import { applyAutoReveal }     from '../../utils/autoReveal.js';
import { generateSessionToken, normalizeSessionToken } from '../../utils/sessionToken.js';
import { info, warn }          from '../../utils/logger.js';
import { forwardedClientIp }   from '../../utils/clientIp.js';

/**
 * Trim first, then fall back to the default — `('   ' || 'Anoniem').trim()`
 * picks the whitespace string *before* trimming it and yields '', leaving a
 * participant with a blank display name.
 *
 * `String(raw ?? '')` before anything else is what makes this safe on a
 * payload field that is not text. `update-name` hand-rolled its own version
 * without it and threw a TypeError on `{ name: 42 }` — caught by the safe
 * dispatch, so the client just got "something went wrong". Exported so every
 * handler that cleans a user-supplied string shares one rule.
 *
 * @param {unknown} raw
 * @param {number}  maxLength
 * @param {string}  fallback
 * @returns {string}
 */
export function cleanText(raw, maxLength, fallback) {
  return String(raw ?? '').trim().slice(0, maxLength) || fallback;
}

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

  // Cancel pending deletion if creator reconnects
  if (room.disconnectTimer) {
    clearTimeout(room.disconnectTimer);
    delete room.disconnectTimer;
  }

  // TRUST MODEL: identity across reconnects is proven by a per-session
  // reconnect token (utils/sessionToken.js), never by the display name.
  // Names are user-chosen and non-unique — matching on them meant two
  // people called "Jan" were treated as one (the second joiner evicted the
  // first and inherited their vote), and anyone could take the Scrum Master
  // role simply by typing the SM's name. See docs/wiki/roles.md.
  //
  // A client with no (or an unrecognised) token is a brand new participant:
  // it never migrates a seat and never evicts anyone.
  const token = normalizeSessionToken(sessionToken);

  // Reconnect: a returning participant gets a NEW socket.id, so migrate
  // their old seat — vote, role, spectator state — to the new id instead of
  // losing it and starting fresh.
  //
  // Match regardless of `connected`, not just on already-away entries. A
  // flaky connection can have the client reconnect BEFORE the server's
  // ping-timeout notices the old socket died, so the old entry may still
  // read connected:true here. Gating on connected===false alone would miss
  // that race and leave two rows for the same person. The token guarantees
  // it really is the same person, so evicting the old socket is safe.
  const staleEntry = token
    ? Object.entries(room.participants).find(
        ([id, p]) => id !== socket.id && p.sessionToken === token,
      )
    : undefined;

  // Capacity check goes here and not earlier: `staleEntry` is what tells a
  // reconnect apart from a new arrival, and the people already seated must not
  // be locked out of a full room by their own flaky connection — their seat is
  // one of the ones being counted. Nothing has been mutated yet, so bailing
  // out is clean.
  if (MAX_PARTICIPANTS_PER_ROOM && !staleEntry && !room.participants[socket.id]
      && Object.keys(room.participants).length >= MAX_PARTICIPANTS_PER_ROOM) {
    warn('limit', `room ${roomId} reached participant limit (${MAX_PARTICIPANTS_PER_ROOM})`);
    socket.emit('error', { message: `Room "${roomId}" is full (max ${MAX_PARTICIPANTS_PER_ROOM} participants).` });
    return;
  }

  if (staleEntry) {
    const [oldId, oldParticipant] = staleEntry;
    if (oldParticipant.connected !== false) {
      // Old socket hasn't been marked away yet — evict it so it can't
      // coexist with the new connection holding the same token.
      //
      // `superseded` is what separates this from a real kick. The token lives
      // in localStorage, which every tab of one browser shares, so the most
      // common way to land here is not a flaky reconnect at all: it is opening
      // the room in a second tab. The seat moving is right; telling the first
      // tab it was removed from the room by the host is not.
      const oldSocket = io.sockets.sockets.get(oldId);
      if (oldSocket) {
        oldSocket.emit('kicked', { reason: 'superseded' });
        oldSocket.disconnect(true);
      }
    }
    if (room.participantGraceTimers?.[oldId]) {
      clearTimeout(room.participantGraceTimers[oldId]);
      delete room.participantGraceTimers[oldId];
    }
    delete room.participants[oldId];
    room.participants[socket.id] = { ...oldParticipant, id: socket.id };
    if (room.masterId === oldId) room.masterId = socket.id;
    info('reconnect', `${name} is back in room ${roomId} (vote/role restored)`);
  }

  // Assign master, or hand the role back to the departed SM while their claim
  // on it is still open — `room.masterGraceTimer` is what says so, and it now
  // stays armed for as long as that holds (see `scheduleMasterHandover`). It
  // used to be dropped on the first firing that found nobody connected, which
  // is the normal state during an outage that takes out the whole room at
  // once. The claim then vanished 30 seconds in and the role fell to whichever
  // phone reconnected first — and since taking it overwrites `masterToken`,
  // the real host, back three seconds later with the token in hand, was
  // demoted for good. Twice in one session, on a 61-second outage.
  //
  // The reclaim itself no longer insists on the timer: a token that matches
  // `masterToken` while the seat is empty is proof enough, and that cannot be
  // someone else's seat — a handover rewrites `masterToken` with it.
  const reclaimsMaster = Boolean(token) && room.masterToken === token;
  const masterEntry    = room.masterId ? room.participants[room.masterId] : null;
  // No reachable SM: either the seat is gone entirely (grace expired, kicked)
  // or its owner is away, with or without a claim still running.
  const masterAbsent   = !masterEntry || masterEntry.connected === false;

  if (reclaimsMaster && masterAbsent) {
    if (room.masterGraceTimer) {
      clearTimeout(room.masterGraceTimer);
      room.masterGraceTimer = null;
    }
    room.masterId   = socket.id;
    room.masterName = name;
    info('master-grace', `${name} reclaimed SM by session token in room ${roomId}`);
  } else if (!room.masterId || (masterAbsent && !room.masterGraceTimer)) {
    // Nobody is holding the role open: the room never had a host, or the one
    // it had left no claim behind (they were alone when they went, so the
    // room was simply abandoned) or has since lost it.
    room.masterId    = socket.id;
    room.masterName  = name;
    room.masterToken = token; // finalised below once the token is minted
  }

  // Allow rejoin (e.g. page refresh) — only create entry if absent
  room.participants[socket.id] = room.participants[socket.id] || {
    id: socket.id, name, vote: null, hasVoted: false, isSpectator: Boolean(isSpectator),
  };
  room.participants[socket.id].name        = name;
  room.participants[socket.id].connected   = true;
  room.participants[socket.id].disconnectedAt = null;

  // Reuse the token the client proved it already holds; otherwise mint one.
  // Kept off `sanitizeRoom` output — it goes to this one client only.
  const mySessionToken = room.participants[socket.id].sessionToken || token || generateSessionToken();
  room.participants[socket.id].sessionToken = mySessionToken;
  if (room.masterId === socket.id) room.masterToken = mySessionToken;

  if (isSpectator !== undefined) {
    room.participants[socket.id].isSpectator = Boolean(isSpectator);
    if (room.participants[socket.id].isSpectator) {
      room.participants[socket.id].vote     = null;
      room.participants[socket.id].hasVoted = false;
    }
  }

  socket.join(roomId);

  const isMaster = room.masterId === socket.id;
  socket.emit('room-joined', { room: sanitizeRoom(room, socket.id), isMaster, sessionToken: mySessionToken });
  broadcastRoomState(roomId);

  info('join', `${name} → ${roomId} (${Object.keys(room.participants).length} in room)`);
}

/** @param {import('socket.io').Socket} socket */
export function handleVote(socket, { roomId, vote }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !room.participants[socket.id]) return;
  if (room.revealed) return;

  if (vote === null || vote === '' || vote === undefined) {
    room.participants[socket.id].vote     = null;
    room.participants[socket.id].hasVoted = false;
    broadcastRoomState(roomId);
    return;
  }

  const voteStr = String(vote).trim().slice(0, 20);
  if (!room.deck.includes(voteStr)) return;

  room.participants[socket.id].isSpectator = false;
  room.participants[socket.id].vote     = voteStr;
  room.participants[socket.id].hasVoted = true;
  applyAutoReveal(room);
  broadcastRoomState(roomId);
}

/** @param {import('socket.io').Socket} socket */
export function handleToggleSpectator(socket, { roomId, isSpectator }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !room.participants[socket.id]) return;

  const p = room.participants[socket.id];
  p.isSpectator = Boolean(isSpectator);
  if (p.isSpectator) {
    p.vote     = null;
    p.hasVoted = false;
    // The remaining voters may now all have voted
    applyAutoReveal(room);
  }
  broadcastRoomState(roomId);
}

/**
 * Handle claim master role (`claim-master`).
 * @param {import('socket.io').Socket} socket
 * @param {{ roomId: string }} payload
 */
export function handleClaimMaster(socket, { roomId } = {}) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !room.participants[socket.id]) return;

  if (room.masterGraceTimer) {
    clearTimeout(room.masterGraceTimer);
    room.masterGraceTimer = null;
  }

  room.masterId    = socket.id;
  room.masterName  = room.participants[socket.id].name;
  room.masterToken = room.participants[socket.id].sessionToken || null;
  socket.emit('became-master', {});
  broadcastRoomState(roomId);
  info('claim-master', `${room.masterName} claimed SM in room ${roomId}`);
}

/**
 * Handle transfer master role (`sm-transfer-master`).
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 * @param {{ roomId: string, targetId: string }} payload
 */
export function handleTransferMaster(io, socket, { roomId, targetId } = {}) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || room.masterId !== socket.id || !targetId || targetId === socket.id) return;
  if (!room.participants[targetId] || room.participants[targetId].connected === false) return;

  if (room.masterGraceTimer) {
    clearTimeout(room.masterGraceTimer);
    room.masterGraceTimer = null;
  }

  const fromName = room.participants[socket.id]?.name || socket.id;
  const toName   = room.participants[targetId].name   || targetId;
  room.masterId    = targetId;
  room.masterName  = room.participants[targetId].name;
  room.masterToken = room.participants[targetId].sessionToken || null;
  io.to(targetId).emit('became-master', {});
  broadcastRoomState(roomId);
  info('transfer-master', `SM transferred from ${fromName} to ${toName} in room ${roomId}`);
}

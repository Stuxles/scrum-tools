import { rooms, canControlRoom } from '../../store/rooms.js';
import { DECKS, DECK_MIN_CARDS, parseCustomDeck, parseRoomTheme } from '../../config.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { normalizeRoomId }  from '../../utils/roomId.js';
import { applyAutoReveal, countVoters, revealRoom } from '../../utils/autoReveal.js';
import { cleanText }      from './roomHandlers.js';
import { info }             from '../../utils/logger.js';

/** @param {import('socket.io').Socket} socket */
export function handleReveal(socket, { roomId }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id) || room.revealed) return;

  revealRoom(room);
  const { voted, total } = countVoters(room);
  info('reveal', `${roomId}: ${voted}/${total} voted`);
  broadcastRoomState(roomId);
}

/** @param {import('socket.io').Socket} socket */
export function handleReset(socket, { roomId }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id)) return;

  info('reset', `${roomId}: new round`);
  room.revealed = false;
  room.results  = null;
  for (const p of Object.values(room.participants)) {
    p.vote     = null;
    p.hasVoted = false;
  }
  broadcastRoomState(roomId);
}

/** @param {import('socket.io').Socket} socket */
export function handleChangeDeck(socket, { roomId, deckType, customCards }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id)) return;

  if (deckType === 'custom') {
    const cards = parseCustomDeck(customCards);
    if (cards.length < DECK_MIN_CARDS) {
      socket.emit('error', { message: 'Enter at least 2 cards.' });
      return;
    }
    room.deck = cards;
  } else if (DECKS[deckType]) {
    room.deck = [...DECKS[deckType]]; // copy, never alias the shared preset
  } else {
    return;
  }

  info('change-deck', `${roomId}: ${deckType} (${room.deck.length} cards)`);
  room.deckType = deckType;
  room.revealed = false;
  room.results  = null;
  for (const p of Object.values(room.participants)) {
    p.vote     = null;
    p.hasVoted = false;
  }
  broadcastRoomState(roomId);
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

/**
 * Toggle automatic reveal (`toggle-auto-reveal`). Scrum Master only.
 * Enabling it while everyone has already voted reveals immediately.
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleToggleAutoReveal(socket, { roomId, autoReveal }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id)) return;

  room.autoReveal = Boolean(autoReveal);
  if (room.autoReveal) applyAutoReveal(room);
  broadcastRoomState(roomId);
}

/** @param {import('socket.io').Socket} socket */
export function handleUpdateStoryTitle(socket, { roomId, storyTitle }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id)) return;

  room.storyTitle = cleanText(storyTitle, 200, '');
  broadcastRoomState(roomId);
}

/**
 * Set the room's default look (`set-room-theme`). Participants who never
 * picked a theme of their own follow it; a choice of their own always wins,
 * and that is decided on their device, not here.
 *
 * Narrower than canControlRoom on purpose: the theme is the one on the wall.
 * While a presenter screen is attached only a screen sets it, so a host
 * switching their own phone to light does not repaint everyone. Without a
 * screen the host's look is the room's.
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleSetRoomTheme(socket, { roomId, theme }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room) return;

  const isScreen = Boolean(room.displays?.has(socket.id));
  const isLoneHost = room.masterId === socket.id && !room.displays?.size;
  if (!isScreen && !isLoneHost) return;

  theme = parseRoomTheme(theme);
  if (!theme || theme === room.theme) return;

  info('room-theme', `${roomId}: ${theme}`);
  room.theme = theme;
  broadcastRoomState(roomId);
}

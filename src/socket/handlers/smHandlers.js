/** Running the session: open to the host and to presenter screens, plus a new round for everyone. */

import { rooms, canControlRoom, startNewRound, startUndoableRound, undoNewRound } from '../../store/rooms.js';
import { DECKS, DECK_MIN_CARDS, parseCustomDeck, parseRoomTheme } from '../../config.js';
import { broadcastRoomState, emitToSocket } from '../../utils/broadcast.js';
import { normalizeRoomId }  from '../../utils/roomId.js';
import { applyAutoReveal, countVoters, revealRoom } from '../../utils/autoReveal.js';
import { cleanText }        from '../../utils/cleanText.js';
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

/**
 * Start a new round (`reset`). Once the cards are on the table anyone in the
 * room may move on, so the team never waits for a facilitator who forgot.
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleReset(socket, { roomId }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room) return;
  const mayMoveOn = room.revealed && room.participants[socket.id];
  if (!mayMoveOn && !canControlRoom(room, socket.id)) return;

  if (!startUndoableRound(room)) return;
  info('reset', `${roomId}: new round`);
  broadcastRoomState(roomId);

  // Only those who can undo it. `by` is null for a presenter screen, and for your own.
  const by = room.participants[socket.id]?.name ?? null;
  for (const id of new Set([room.masterId, ...(room.displays ?? [])])) {
    if (id) emitToSocket(id, 'round-started', { by: id === socket.id ? null : by });
  }
}

/**
 * Take back a new round that was started by accident (`undo-reset`). Possible
 * until the next reveal or deck change.
 *
 * @param {import('socket.io').Socket} socket
 */
export function handleUndoReset(socket, { roomId }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room?.previousRound || !canControlRoom(room, socket.id)) return;

  info('reset', `${roomId}: new round undone`);
  undoNewRound(room);
  applyAutoReveal(room);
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
  startNewRound(room);
  broadcastRoomState(roomId);
}

/**
 * Toggle automatic reveal (`toggle-auto-reveal`).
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
 * Set the room's default look (`set-room-theme`). Participants who never picked
 * a theme of their own follow it. Their own choice always wins, and their
 * device decides that.
 *
 * Stricter than canControlRoom: while a presenter screen is attached only a
 * screen sets it, so a host switching their own phone to light does not repaint
 * everyone. Without a screen the host's look is the room's.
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

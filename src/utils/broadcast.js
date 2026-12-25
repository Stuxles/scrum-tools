/**
 * Shared broadcast utilities.
 * Needs a reference to the Socket.IO server (`io`) to be injected.
 */

import { rooms, sanitizeRoom } from '../store/rooms.js';

/** @type {import('socket.io').Server} */
let _io;

/** @param {import('socket.io').Server} io */
export function initBroadcast(io) {
  _io = io;
}

/**
 * Emit the current room state individually to every participant,
 * so each client only sees their own vote before reveal.
 *
 * Presenter screens get the same state with no viewer id, which is the
 * strictest view there is: no votes at all until the room is revealed.
 * A screen is not a person, so it has no own vote to be shown early.
 *
 * @param {string} roomId
 */
export function broadcastRoomState(roomId) {
  const room = rooms[roomId];
  if (!room) return;

  for (const p of Object.values(room.participants)) {
    const socket = _io.sockets.sockets.get(p.id);
    if (socket) {
      socket.emit('room-state', { room: sanitizeRoom(room, p.id) });
    }
  }

  if (room.displays?.size) {
    const displayState = { room: sanitizeRoom(room, null) };
    for (const id of room.displays) {
      _io.sockets.sockets.get(id)?.emit('room-state', displayState);
    }
  }
}

/**
 * Send one event to one socket, for callers that hold no `io` reference of
 * their own — a grace timer firing minutes after the handler that armed it,
 * for instance. A socket that is already gone is simply skipped.
 *
 * @param {string} socketId
 * @param {string} event
 * @param {object} [payload]
 */
export function emitToSocket(socketId, event, payload = {}) {
  _io?.sockets.sockets.get(socketId)?.emit(event, payload);
}

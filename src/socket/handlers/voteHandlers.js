/** Voting, and sitting a round out. */

import { rooms }              from '../../store/rooms.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { normalizeRoomId }    from '../../utils/roomId.js';
import { applyAutoReveal }    from '../../utils/autoReveal.js';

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

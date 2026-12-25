/** Voting, and sitting a round out. */

import { rooms, clearVote }   from '../../store/rooms.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { normalizeRoomId }    from '../../utils/roomId.js';
import { applyAutoReveal }    from '../../utils/autoReveal.js';

/** @param {import('socket.io').Socket} socket */
export function handleVote(socket, { roomId, vote }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  const voter = room?.participants[socket.id];
  if (!voter || room.revealed) return;

  if (vote === null || vote === '' || vote === undefined) {
    clearVote(voter);
    broadcastRoomState(roomId);
    return;
  }

  const voteStr = String(vote).trim().slice(0, 20);
  if (!room.deck.includes(voteStr)) return;

  voter.isSpectator = false;
  voter.vote        = voteStr;
  voter.hasVoted    = true;
  applyAutoReveal(room);
  broadcastRoomState(roomId);
}

/** @param {import('socket.io').Socket} socket */
export function handleToggleSpectator(socket, { roomId, isSpectator }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  const participant = room?.participants[socket.id];
  if (!participant) return;

  participant.isSpectator = Boolean(isSpectator);
  if (participant.isSpectator) {
    clearVote(participant);
    // The remaining voters may now all have voted
    applyAutoReveal(room);
  }
  broadcastRoomState(roomId);
}

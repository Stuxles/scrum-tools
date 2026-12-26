/** Voting, and sitting a round out. */

import { rooms, clearVote } from '../../store/rooms.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { normalizeRoomId }    from '../../utils/roomId.js';
import { applyAutoReveal }    from '../../utils/autoReveal.js';

/**
 * A card from someone who was still missing at the reveal. Only a missing vote
 * counts: once the cards are on the table nobody changes theirs.
 *
 * @param {import('../../store/rooms.js').Room} room
 * @param {import('../../store/rooms.js').Participant} voter
 * @param {unknown} vote
 */
function addLateVote(room, voter, vote) {
  const card = String(vote ?? '').trim();
  if (voter.hasVoted || voter.isSpectator || !room.deck.includes(card)) return;

  voter.vote     = card;
  voter.hasVoted = true;
  const seat = { id: voter.id, name: voter.name, vote: card, hasVoted: true, isSpectator: false, connected: true };
  const index = room.results.findIndex(p => p.id === voter.id);
  if (index === -1) room.results.push(seat);
  else room.results[index] = seat;
  broadcastRoomState(room.id);
}

/** @param {import('socket.io').Socket} socket */
export function handleVote(socket, { roomId, vote }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  const voter = room?.participants[socket.id];
  if (!voter) return;
  if (room.revealed) { addLateVote(room, voter, vote); return; }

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

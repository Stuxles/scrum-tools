/** Who holds the Scrum Master role: claiming it, handing it over, and losing it by leaving. */

import { rooms, assignMaster, clearMasterClaim, findHeir } from '../../store/rooms.js';
import { broadcastRoomState } from '../../utils/broadcast.js';
import { normalizeRoomId }    from '../../utils/roomId.js';
import { MASTER_GRACE_MS }    from '../../config.js';
import { info }               from '../../utils/logger.js';

/**
 * Handle claim master role (`claim-master`).
 * @param {import('socket.io').Socket} socket
 * @param {{ roomId: string }} payload
 */
export function handleClaimMaster(socket, { roomId } = {}) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !room.participants[socket.id]) return;

  assignMaster(room, room.participants[socket.id]);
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

  const fromName = room.participants[socket.id]?.name || socket.id;
  const toName   = room.participants[targetId].name   || targetId;
  assignMaster(room, room.participants[targetId]);
  io.to(targetId).emit('became-master', {});
  broadcastRoomState(roomId);
  info('transfer-master', `SM transferred from ${fromName} to ${toName} in room ${roomId}`);
}

/**
 * Hold the departed host's claim on the role, and hand it on once there is
 * somebody present to hand it to.
 *
 * `room.masterGraceTimer` is what `handleJoinRoom` reads as "the host's claim
 * is still open", so the timer has to stay armed for as long as that is true.
 * It used to give up on the one firing that found nobody connected — which is
 * the normal state during an outage that took out the whole room, phones and
 * screen together. The claim then evaporated 30 seconds in, and the role went
 * to whichever phone reconnected first; the real host, back moments later with
 * the master token, had already been written out of it. Re-arming instead
 * means a reconnect race no longer decides who runs the session.
 *
 * It does not reserve the seat forever: the claim ends when the host's own
 * participant grace window runs out (`expireParticipantGrace` hands the role
 * on from there), when the room is deleted (`deleteRoom` clears this timer),
 * or on this firing, as soon as anyone is actually around to take over.
 *
 * @param {import('socket.io').Server} io
 * @param {string} roomId
 * @param {string} masterSocketId  The seat the claim belongs to.
 */
export function scheduleMasterHandover(io, roomId, masterSocketId) {
  const room = rooms[roomId];
  if (!room) return;
  clearMasterClaim(room);
  room.masterGraceTimer = setTimeout(() => runMasterHandover(io, roomId, masterSocketId), MASTER_GRACE_MS);
}

/**
 * The claim window closing: hand the role to someone present, or hold it open
 * for another window if there is nobody. Exported for direct unit testing
 * (avoids waiting out the real 30s timer), same as `expireParticipantGrace`.
 *
 * @param {import('socket.io').Server} io
 * @param {string} roomId
 * @param {string} masterSocketId
 */
export function runMasterHandover(io, roomId, masterSocketId) {
  const room = rooms[roomId];
  if (!room) return;

  // Clear the handle first, on every path. A fired-but-still-set timer
  // reads as truthy forever, which permanently armed the reclaim branch
  // in handleJoinRoom and permanently disabled its auto-master fallback.
  clearMasterClaim(room);

  if (room.masterId !== masterSocketId) return;

  const heir = findHeir(room);
  if (!heir) {
    // Nobody to hand it to. Keep the claim open rather than dropping it: an
    // empty room is nobody's to run, and the host may still be mid-blip.
    scheduleMasterHandover(io, roomId, masterSocketId);
    return;
  }

  assignMaster(room, heir);
  io.to(heir.id).emit('became-master', {});
  broadcastRoomState(roomId);
  info('master-grace', `Assigned new Scrum Master (${heir.name || heir.id}) after ${MASTER_GRACE_MS / 1000}s timeout in room ${roomId}`);
}

/** Who holds the Scrum Master role: claiming it, handing it over, and losing it by leaving. */

import { rooms, assignMaster, clearMasterClaim, findHeir, isConnected } from '../../store/rooms.js';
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
  const target = room.participants[targetId];
  if (!target || !isConnected(target)) return;

  const fromName = room.participants[socket.id]?.name || socket.id;
  const toName   = target.name || targetId;
  assignMaster(room, target);
  io.to(targetId).emit('became-master', {});
  broadcastRoomState(roomId);
  info('transfer-master', `SM transferred from ${fromName} to ${toName} in room ${roomId}`);
}

/**
 * Hold the departed host's claim on the role, and hand it on once there is
 * somebody present to hand it to.
 *
 * `room.masterGraceTimer` being set means "the host's claim is still open".
 * With nobody connected the claim stays open, so after an outage that hit the
 * whole room the role does not go to whoever reconnects first.
 *
 * The claim ends when someone present takes over here, when the host's own seat
 * expires (`expireParticipantGrace`), or when the room is deleted.
 *
 * @param {import('socket.io').Server} io
 * @param {string} roomId
 * @param {string|null} masterSocketId  The seat the claim belongs to, or null
 *   when the last presenter screen left a room without a host.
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

  // On every path: a fired timer that is still set would read as an open claim forever.
  clearMasterClaim(room);

  if (room.masterId !== masterSocketId) return;

  const heir = findHeir(room);
  if (!heir) {
    if (!masterSocketId) return; // nobody's claim to keep: the next to join gets the role
    // Nobody to hand it to. Keep the claim open, because the host may still
    // come back.
    scheduleMasterHandover(io, roomId, masterSocketId);
    return;
  }

  assignMaster(room, heir);
  io.to(heir.id).emit('became-master', {});
  broadcastRoomState(roomId);
  info('master-grace', `Assigned new Scrum Master (${heir.name || heir.id}) after ${MASTER_GRACE_MS / 1000}s timeout in room ${roomId}`);
}

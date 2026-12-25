/** Leaving the room: disconnects, expired seats and kicks. */

import { rooms, canControlRoom, assignMaster, clearParticipantGrace, findHeir, isConnected } from '../../store/rooms.js';
import { broadcastRoomState, emitToSocket } from '../../utils/broadcast.js';
import { hasConnectedParticipant, isRoomUnattended, scheduleEmptyRoomCleanup } from '../../utils/roomLifecycle.js';
import { normalizeRoomId }    from '../../utils/roomId.js';
import { applyAutoReveal }    from '../../utils/autoReveal.js';
import { scheduleMasterHandover } from './masterHandlers.js';
import { PARTICIPANT_GRACE_MS } from '../../config.js';
import { debug, info }         from '../../utils/logger.js';

/**
 * @param {import('socket.io').Server}  io
 * @param {import('socket.io').Socket} socket
 */
export function handleKickUser(io, socket, { roomId, targetId }) {
  roomId = normalizeRoomId(roomId);
  const room = rooms[roomId];
  if (!room || !canControlRoom(room, socket.id) || targetId === socket.id) return;
  // Only seats in this room: `kicked` must not reach sockets in other rooms.
  if (!room.participants[targetId]) return;

  const target = io.sockets.sockets.get(targetId);
  if (target) {
    target.emit('kicked', {});
    target.leave(roomId);
  } else {
    io.to(targetId).emit('kicked', {});
  }
  clearParticipantGrace(room, targetId);
  const targetName = room.participants[targetId].name || targetId;
  const wasMaster  = room.masterId === targetId;
  delete room.participants[targetId];

  // A kick is final, so unlike a disconnect there is no grace window: hand the
  // role on now, or the kicked host would get it straight back by rejoining.
  if (wasMaster) {
    const heir = findHeir(room);
    assignMaster(room, heir);
    if (heir) {
      io.to(heir.id).emit('became-master', {});
      info('kick', `SM ${targetName} kicked from ${roomId}; role handed to ${heir.name}`);
    } else {
      info('kick', `SM ${targetName} kicked from ${roomId}; nobody left to hand the role to`);
    }
  } else {
    info('kick', `${targetName} kicked from ${roomId}`);
  }

  // A screen can kick the last connected participant. That starts the same
  // countdown as the last one leaving, or the screen would hold the room
  // until the 24h cleanup.
  if (!hasConnectedParticipant(room) && !room.disconnectTimer) {
    room.lastParticipantAt = Date.now();
    scheduleEmptyRoomCleanup(roomId);
  }

  // The remaining voters may now all have voted
  applyAutoReveal(room);
  broadcastRoomState(roomId);
}

/**
 * Fully remove a participant that never reconnected within its grace window.
 * Exported for direct unit testing (avoids waiting out the real timer).
 * @param {string} roomId
 * @param {string} socketId
 */
export function expireParticipantGrace(roomId, socketId) {
  const room = rooms[roomId];
  if (!room) return;
  const p = room.participants[socketId];
  if (!p || isConnected(p)) return; // already reconnected or already gone

  const name      = p.name || socketId;
  const wasMaster = room.masterId === socketId;

  delete room.participants[socketId];
  clearParticipantGrace(room, socketId);

  // An absent host's claim ends here at the latest, so the role has to move on
  // now or the room would be left without a host.
  if (wasMaster) {
    const heir = findHeir(room);
    assignMaster(room, heir);
    if (heir) {
      emitToSocket(heir.id, 'became-master');
      info('grace', `SM ${name} expired in ${roomId}; role handed to ${heir.name}`);
    }
  }

  applyAutoReveal(room);
  broadcastRoomState(roomId);
  info('grace', `${name} removed from room ${roomId} after ${PARTICIPANT_GRACE_MS / 60000}m without a reconnect.`);
}

/**
 * @param {import('socket.io').Server}  io
 * @param {import('socket.io').Socket} socket
 */
export function handleDisconnect(io, socket) {
  // Sockets that never joined a room only show up in the debug log.
  let wasInAnyRoom = false;

  for (const [roomId, room] of Object.entries(rooms)) {
    // A presenter screen has no seat to keep: detach it, and start the
    // empty-room countdown if it was the last thing watching.
    if (room.displays?.delete(socket.id)) {
      wasInAnyRoom = true;
      info('disconnect', `presenter screen ← ${roomId} (${room.displays.size} left)`);
      // Never restart a running countdown, or screens coming and going would
      // push deletion back forever.
      if (isRoomUnattended(room) && !room.disconnectTimer) scheduleEmptyRoomCleanup(roomId);
    }

    const participant = room.participants[socket.id];
    if (!participant) continue;

    wasInAnyRoom = true;
    const wasMaster = room.masterId === socket.id;
    info('disconnect', `${participant.name} ← ${roomId}${wasMaster ? ' (was SM)' : ''}`);

    // Keep the seat (vote, role, spectator state) for a while, so a phone
    // locking its screen does not cost anyone their place.
    participant.connected      = false;
    participant.disconnectedAt = Date.now();

    if (!room.participantGraceTimers) room.participantGraceTimers = {};
    clearParticipantGrace(room, socket.id);
    room.participantGraceTimers[socket.id] = setTimeout(
      () => expireParticipantGrace(roomId, socket.id),
      PARTICIPANT_GRACE_MS,
    );

    if (!hasConnectedParticipant(room)) {
      broadcastRoomState(roomId);
      // The countdown starts now even with a presenter screen still watching.
      // The screen keeps the room alive for SCREEN_ONLY_ROOM_MS from here. The
      // timer re-arms while that window is open (see scheduleEmptyRoomCleanup).
      room.lastParticipantAt = Date.now();
      scheduleEmptyRoomCleanup(roomId);
      continue;
    }

    // A pending voter leaving may complete the round
    applyAutoReveal(room);

    if (wasMaster) scheduleMasterHandover(io, roomId, socket.id);

    broadcastRoomState(roomId);
  }

  if (!wasInAnyRoom) debug('disconnect', socket.id);
}

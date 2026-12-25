import { rooms, canControlRoom } from '../../store/rooms.js';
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
  // The target must hold a seat in *this* room: without the check, `kicked`
  // went to any socket id on the server, whichever room it was sitting in.
  if (!room.participants[targetId]) return;

  const target = io.sockets.sockets.get(targetId);
  if (target) {
    target.emit('kicked', {});
    target.leave(roomId);
  } else {
    io.to(targetId).emit('kicked', {});
  }
  if (room.participantGraceTimers?.[targetId]) {
    clearTimeout(room.participantGraceTimers[targetId]);
    delete room.participantGraceTimers[targetId];
  }
  const targetName = room.participants[targetId].name || targetId;
  const wasMaster  = room.masterId === targetId;
  delete room.participants[targetId];

  // Deleting the seat used to leave masterId pointing at it. The room then had
  // no reachable host, and — because an absent master with no grace timer is
  // what hands the role to the next joiner — the person just kicked got it
  // straight back on rejoin. A kick is deliberate and final, so unlike a
  // disconnect it gets no grace window: hand the role on right now.
  if (wasMaster) {
    if (room.masterGraceTimer) {
      clearTimeout(room.masterGraceTimer);
      room.masterGraceTimer = null;
    }
    const heir = Object.values(room.participants).find(p => p.connected !== false);
    room.masterId    = heir ? heir.id : null;
    room.masterName  = heir ? heir.name : '';
    room.masterToken = heir ? (heir.sessionToken || null) : null;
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
  if (!p || p.connected !== false) return; // already reconnected or already gone

  const name      = p.name || socketId;
  const wasMaster = room.masterId === socketId;

  delete room.participants[socketId];
  if (room.participantGraceTimers) {
    // Normally this *is* the timer firing; cleared for a direct call, which
    // would otherwise leave it pending for the rest of the window.
    clearTimeout(room.participantGraceTimers[socketId]);
    delete room.participantGraceTimers[socketId];
  }

  // This is where an absent host's claim finally runs out, so it is also
  // where the role has to move on. `handleJoinRoom` no longer hands the seat
  // to whoever reconnects first while the host is merely away — their claim
  // outlives the 30s promotion timer now — which leaves this expiry as the
  // moment the room would otherwise be left hostless with nobody joining to
  // notice. Same rule as a kick: straight to the first connected survivor.
  if (wasMaster) {
    if (room.masterGraceTimer) {
      clearTimeout(room.masterGraceTimer);
      room.masterGraceTimer = null;
    }
    const heir = Object.values(room.participants).find(q => q.connected !== false);
    room.masterId    = heir ? heir.id : null;
    room.masterName  = heir ? heir.name : '';
    room.masterToken = heir ? (heir.sessionToken || null) : null;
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
  // Log the display name where we have one — a bare socket id means having to
  // scroll back through the log to work out who left. Sockets that never
  // joined a room (someone opening a page and leaving again) still log the id.
  let wasInAnyRoom = false;

  // One pass over the rooms, not two. Finding which rooms a socket belongs to
  // means walking every room either way, and screens and seats were being
  // looked for in separate sweeps of the same list.
  for (const [roomId, room] of Object.entries(rooms)) {
    // Presenter screens: no seat to keep, nothing to grace. Just detach, and
    // start the empty-room countdown if that was the last thing watching.
    // `Set.delete` reports whether it was there, so this is the test too.
    if (room.displays?.delete(socket.id)) {
      wasInAnyRoom = true;
      info('disconnect', `presenter screen ← ${roomId} (${room.displays.size} left)`);
      // A countdown already running is left as it is: re-arming it on every
      // screen that leaves would let attach/detach churn push deletion back
      // forever.
      if (isRoomUnattended(room) && !room.disconnectTimer) scheduleEmptyRoomCleanup(roomId);
    }

    const participant = room.participants[socket.id];
    if (!participant) continue;

    wasInAnyRoom = true;
    const wasMaster = room.masterId === socket.id;
    info('disconnect', `${participant.name} ← ${roomId}${wasMaster ? ' (was SM)' : ''}`);

    // Keep the participant's seat (vote, role, spectator state) for a
    // personal grace window instead of removing them immediately, so a
    // brief network drop (e.g. a phone locking its screen) doesn't drop
    // them out of the room or lose their vote.
    participant.connected      = false;
    participant.disconnectedAt = Date.now();

    if (!room.participantGraceTimers) room.participantGraceTimers = {};
    if (room.participantGraceTimers[socket.id]) clearTimeout(room.participantGraceTimers[socket.id]);
    room.participantGraceTimers[socket.id] = setTimeout(
      () => expireParticipantGrace(roomId, socket.id),
      PARTICIPANT_GRACE_MS,
    );

    const activeRemaining = Object.values(room.participants).filter(p => p.connected !== false);

    if (activeRemaining.length === 0) {
      broadcastRoomState(roomId);
      // The countdown starts now even with a presenter screen still watching.
      // The screen keeps the room alive for SCREEN_ONLY_ROOM_MS from here; the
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

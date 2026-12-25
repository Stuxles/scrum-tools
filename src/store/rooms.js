/**
 * In-memory rooms store + sanitize helper.
 *
 * @typedef {{ id: string, name: string, masterId: string|null, masterName: string,
 *             masterToken: string|null,
 *             deckType: string, deck: string[], revealed: boolean, theme: string,
 *             participants: Record<string,Participant>, displays: Set<string>,
 *             createdAt: number, lastParticipantAt?: number,
 *             disconnectTimer?: ReturnType<typeof setTimeout>,
 *             cleanupTimer?: ReturnType<typeof setTimeout>,
 *             masterGraceTimer?: ReturnType<typeof setTimeout>,
 *             participantGraceTimers?: Record<string, ReturnType<typeof setTimeout>> }} Room
 *
 * @typedef {{ id: string, name: string, vote: string|null, hasVoted: boolean,
 *             sessionToken?: string, connected?: boolean,
 *             disconnectedAt?: number|null }} Participant
 *
 * `sessionToken` is a per-client secret and is deliberately absent from
 * `sanitizeRoom` output — it must never reach anyone but its owner.
 *
 * `displays` holds the socket ids of presenter screens watching the room.
 * A display is not a person: it has no seat, no vote and no role, so it is
 * deliberately kept out of `participants` and therefore out of every vote
 * calculation. That is also why it needs none of the session-token or
 * eviction machinery a participant needs — it owns no state to inherit.
 */

/**
 * Null-prototype map so client-supplied room IDs like `__proto__` or
 * `constructor` resolve to `undefined` instead of a truthy prototype value.
 * @type {Record<string, Room>}
 */
export const rooms = Object.create(null);

/**
 * Delete a room and clear any pending timers to avoid memory/timer leaks.
 * @param {string} roomId
 */
export function deleteRoom(roomId) {
  const room = rooms[roomId];
  if (!room) return;
  if (room.cleanupTimer)    clearTimeout(room.cleanupTimer);
  if (room.disconnectTimer) clearTimeout(room.disconnectTimer);
  if (room.masterGraceTimer) clearTimeout(room.masterGraceTimer);
  if (room.participantGraceTimers) {
    for (const timer of Object.values(room.participantGraceTimers)) clearTimeout(timer);
  }
  delete rooms[roomId];
}

/**
 * A dropped participant keeps their seat for a while; this tells the two apart.
 * @param {Participant} participant
 * @returns {boolean}
 */
export function isConnected(participant) {
  return participant.connected !== false;
}

/** @param {Participant} participant */
export function clearVote(participant) {
  participant.vote     = null;
  participant.hasVoted = false;
}

/**
 * Hide the results and wipe every vote.
 * @param {Room} room
 */
export function startNewRound(room) {
  room.revealed = false;
  room.results  = null;
  Object.values(room.participants).forEach(clearVote);
}

/**
 * Cancel the countdown that would remove an absent participant's seat.
 * @param {Room} room
 * @param {string} socketId
 */
export function clearParticipantGrace(room, socketId) {
  if (!room.participantGraceTimers?.[socketId]) return;
  clearTimeout(room.participantGraceTimers[socketId]);
  delete room.participantGraceTimers[socketId];
}

/**
 * Drop the absent host's claim on the role.
 * @param {Room} room
 */
export function clearMasterClaim(room) {
  if (!room.masterGraceTimer) return;
  clearTimeout(room.masterGraceTimer);
  room.masterGraceTimer = null;
}

/**
 * Give the Scrum Master role to a participant, or to nobody. Ends any claim
 * the previous host still had, and moves the token along with the role.
 * @param {Room} room
 * @param {Participant|null} participant
 */
export function assignMaster(room, participant) {
  clearMasterClaim(room);
  room.masterId    = participant ? participant.id : null;
  room.masterName  = participant ? participant.name : '';
  room.masterToken = participant?.sessionToken || null;
}

/**
 * Who takes over when the host is gone for good: the first participant who is
 * still connected, or null.
 * @param {Room} room
 * @returns {Participant|null}
 */
export function findHeir(room) {
  return Object.values(room.participants).find(isConnected) ?? null;
}

/**
 * May this socket drive the room — reveal, reset, change the deck, set the
 * story title, kick someone?
 *
 * Two kinds of client qualify, for the same reason: they are the facilitator.
 * The host holds the role among the participants, and a presenter screen *is*
 * the facilitator's dashboard — the whole point of putting the session on a
 * big screen is running it from there while estimating from your own phone.
 *
 * This grants a display no more reach than the room code already does:
 * `claim-master` is deliberately open to anyone who can join, so the code has
 * always been the trust boundary rather than the role. See docs/wiki/roles.md.
 *
 * @param {Room}   room
 * @param {string} socketId
 * @returns {boolean}
 */
export function canControlRoom(room, socketId) {
  if (!room) return false;
  return room.masterId === socketId || Boolean(room.displays?.has(socketId));
}

/**
 * Serialize room state for a specific client.
 * Votes are hidden unless the room is revealed or it's the viewer's own vote.
 *
 * @param {Room}   room
 * @param {string} [viewerSocketId]
 * @returns {object}
 */
export function sanitizeRoom(room, viewerSocketId = null) {
  return {
    id:         room.id,
    name:       room.name,
    masterId:   room.masterId,
    deckType:   room.deckType,
    deck:       room.deck,
    revealed:   room.revealed,
    autoReveal: Boolean(room.autoReveal),
    storyTitle: room.storyTitle || '',
    // The facilitator's look, which participants get unless they picked
    // their own; see set-room-theme.
    theme:      room.theme || 'dark',
    // Who voted what at the moment of the reveal; see revealRoom().
    results:    room.revealed ? (room.results ?? null) : null,
    participants: Object.values(room.participants).map(p => ({
      id:          p.id,
      name:        p.name,
      hasVoted:    p.hasVoted,
      vote:        (room.revealed || (viewerSocketId && p.id === viewerSocketId)) ? p.vote : null,
      isMaster:    p.id === room.masterId,
      isSpectator: Boolean(p.isSpectator),
      connected:   isConnected(p),
    })),
  };
}

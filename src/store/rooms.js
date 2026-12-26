/**
 * In-memory rooms store + sanitize helper.
 *
 * @typedef {{ id: string, name: string, masterId: string|null, masterName: string,
 *             masterToken: string|null,
 *             deckType: string, deck: string[], revealed: boolean, theme: string,
 *             participants: Record<string,Participant>, displays: Set<string>,
 *             createdAt: number, lastParticipantAt?: number,
 *             round?: number, previousRound?: { revealed: boolean, results: object[]|null, storyTitle?: string }|null,
 *             history?: Array<{ storyTitle: string, votes: Array<{ name: string, vote: string }> }>,
 *             disconnectTimer?: ReturnType<typeof setTimeout>,
 *             cleanupTimer?: ReturnType<typeof setTimeout>,
 *             masterGraceTimer?: ReturnType<typeof setTimeout>,
 *             participantGraceTimers?: Record<string, ReturnType<typeof setTimeout>> }} Room
 *
 * @typedef {{ id: string, name: string, vote: string|null, hasVoted: boolean,
 *             previousVote?: string|null, sessionToken?: string, connected?: boolean,
 *             disconnectedAt?: number|null }} Participant
 *
 * `sessionToken` is a per-client secret. It is left out of `sanitizeRoom`
 * output and must never reach anyone but its owner.
 *
 * `displays` holds the socket ids of presenter screens watching the room. A
 * display has no seat, vote or role, so it is kept out of `participants` and
 * out of every vote calculation.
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
 * False for a dropped participant whose seat is still being held.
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

/** Bounds the memory of one room. Nobody estimates this many issues in a session. */
const MAX_HISTORY = 200;

/** @param {Room} room */
function currentOutcome(room) {
  return {
    storyTitle: room.storyTitle || '',
    votes: room.results.filter(p => p.hasVoted).map(({ name, vote }) => ({ name, vote })),
  };
}

/**
 * Every revealed round so far, the one on the table included.
 * @param {Room} room
 */
export function roundHistory(room) {
  const past = room.history ?? [];
  return room.revealed && room.results ? [...past, currentOutcome(room)] : past;
}

/**
 * Hide the results and wipe every vote.
 * @param {Room} room
 */
export function startNewRound(room) {
  room.history       = roundHistory(room).slice(-MAX_HISTORY);
  room.revealed      = false;
  room.results       = null;
  room.previousRound = null;
  room.round         = (room.round ?? 0) + 1;
  Object.values(room.participants).forEach(clearVote);
}

/**
 * Start a new round that undoNewRound() can take back. The votes are kept on the
 * seats, because a seat moves to another socket id when someone reconnects.
 * @param {Room} room
 * @returns {boolean} false when nothing had happened yet in this round, so a
 *   second press cannot overwrite the round worth restoring.
 */
export function startUndoableRound(room) {
  const seats = Object.values(room.participants);
  if (!room.revealed && !seats.some(p => p.hasVoted)) return false;

  const previousRound = { revealed: room.revealed, results: room.results ?? null, storyTitle: room.storyTitle };
  for (const p of seats) p.previousVote = p.vote;
  startNewRound(room);
  room.previousRound = previousRound;
  if (previousRound.revealed) room.storyTitle = ''; // estimated, so the next cards are for another issue
  return true;
}

/**
 * Take the new round back. After an accidental reset halfway a round, a card
 * picked since then is the newer answer to the same question, so it stays.
 * @param {Room} room
 */
export function undoNewRound(room) {
  const { revealed, results, storyTitle } = room.previousRound;
  for (const p of Object.values(room.participants)) {
    if (p.isSpectator || (!revealed && p.hasVoted)) continue;
    p.vote     = p.previousVote ?? null;
    p.hasVoted = p.vote !== null;
  }
  room.revealed      = revealed;
  room.results       = results;
  if (revealed) {
    room.storyTitle = storyTitle;
    room.history.pop();
  }
  room.round        -= 1;
  room.previousRound = null;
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
 * still connected, or null. Nobody while a presenter screen is attached, because
 * the screen runs the room and a phone would get controls it did not ask for.
 * @param {Room} room
 * @returns {Participant|null}
 */
export function findHeir(room) {
  if (room.displays?.size) return null;
  return Object.values(room.participants).find(isConnected) ?? null;
}

/**
 * May this socket run the room: reveal, reset, change the deck, set the story
 * title, kick someone?
 *
 * The host may, and so may a presenter screen, so the facilitator can run the
 * session from the big screen and estimate on their own phone.
 *
 * This gives a display no extra power. Anyone with the room code can already
 * take the role with `claim-master`. See docs/wiki/roles.md.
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
    canUndo:    Boolean(room.previousRound),
    // Tells a client whether a card picked while offline still belongs here.
    round:      room.round ?? 0,
    storyTitle: room.storyTitle || '',
    // The facilitator's look, which participants get unless they picked their
    // own (see set-room-theme).
    theme:      room.theme || 'dark',
    // Who voted what at the moment of the reveal, see revealRoom().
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

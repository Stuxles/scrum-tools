/**
 * Room page coordinator: owns the room state, passes every update to the
 * parts of the page, and handles the socket events.
 */

import { applyRoomTheme }     from '../theme.js';
import { copyToClipboard }    from '../utils/clipboard.js';
import { t }                  from '../utils/i18n.js';
import { keepFocus }          from '../utils/keepFocus.js';
import { onKonami }           from '../utils/konami.js';
import { setSessionToken }    from '../utils/preferences.js';
import { toast }              from '../utils/toast.js';
import { requestWakeLock, releaseWakeLock } from '../utils/wakeLock.js';
import { initHostControls }   from './host-controls.js';
import { initJoinFlow }       from './join-flow.js';
import { initHistory } from './history.js';
import { initQuickActions }   from './quick-actions.js';
import { renderResults }      from './render-results.js';
import { renderParticipants } from './render-users.js';
import { renderCardDeck, renderVoting, renderVoteStatus, selectVoteCard } from './render-voting.js';
import { initRoomOptions }    from './room-options.js';
import { initSharedOptions, maybeCelebrateReveal } from './shared-controls.js';
import { spinDeck }           from './slot-machine.js';
import { initStoryTitle }     from './story-title.js';

/**
 * @param {import('socket.io-client').Socket} socket
 * @param {string} urlRoomId
 */
export function initRoomPage(socket, urlRoomId) {
  if (!urlRoomId) {
    window.location.replace('/');
    return;
  }

  let currentRoom   = null;
  let isMaster      = false;
  let myVote        = null;
  let isJoined      = false;
  let hasSeat       = false; // false from a disconnect until the server has us back
  let unconfirmed   = null;  // { card, round }: picked, but not yet seen in a room-state
  let hasCelebrated = false; // one attempt per reveal

  const headerRoomName   = document.getElementById('header-room-name');
  const roomCodeText     = document.getElementById('room-code-text');
  const headerOnline     = document.getElementById('header-online-count');
  const onlineIndicator  = headerOnline.closest('.online-indicator');
  const participantsList = document.getElementById('participants-list');
  const cardDeck         = document.getElementById('card-deck');
  const lateVote         = document.getElementById('late-vote');
  const lateVoteDeck     = document.getElementById('late-vote-deck');
  const announcement     = document.getElementById('round-announcement');
  const nextRoundBtn     = document.getElementById('next-round-btn');
  const resultsPhaseTitle = document.getElementById('results-phase-title');

  const votingEls = {
    cardDeck,
    votingPhase:      document.getElementById('voting-phase'),
    resultsPhase:     document.getElementById('results-phase'),
    votingPhaseTitle: document.getElementById('voting-phase-title'),
    votingPhaseSub:   document.getElementById('voting-phase-subtitle'),
    voteStatusBar:    document.getElementById('vote-status-bar'),
    voteStatusText:   document.getElementById('vote-status-text'),
    deckWrapper:      document.getElementById('deck-wrapper'),
  };
  const resultsEls = {
    votingPhase:      votingEls.votingPhase,
    resultsPhase:     votingEls.resultsPhase,
    resultsSubtitle:  document.getElementById('results-subtitle'),
    resultsVerdict:   document.getElementById('results-verdict'),
    resultsCardsGrid: document.getElementById('results-cards-grid'),
    resultsStats:     document.getElementById('results-stats'),
  };

  const getRoom       = () => currentRoom;
  const quickActions  = initQuickActions();
  const sharedOptions = initSharedOptions();
  const roomOptions   = initRoomOptions({ socket, roomId: urlRoomId, getRoom });
  const storyTitle    = initStoryTitle({ socket, getRoom });
  const hostControls  = initHostControls({
    socket,
    roomId:         urlRoomId,
    getRoom,
    isHost:         () => isMaster,
    onVotesCleared: () => { myVote = null; unconfirmed = null; },
  });
  initHistory(urlRoomId);
  const joinFlow      = initJoinFlow(socket, urlRoomId);

  // Rendering
  function applyRoomState(room) {
    keepFocus(() => renderRoom(room), () => (room.revealed ? resultsPhaseTitle : votingEls.votingPhaseTitle));
  }

  function renderRoom(room) {
    currentRoom = room;
    applyRoomTheme(room.theme, urlRoomId); // no-op if you picked your own

    headerRoomName.textContent = room.name;
    headerRoomName.title       = room.name;
    roomCodeText.textContent   = room.id;
    headerOnline.textContent   = `${room.participants.length}`;

    const me = room.participants.find(p => p.id === socket.id);
    if (me) isMaster = me.isMaster;

    if (unconfirmed && (unconfirmed.round !== room.round || me?.isSpectator || (me?.vote ?? null) === unconfirmed.card)) unconfirmed = null;
    // The cards were turned while this one was still on its way. A first vote
    // still counts then, a changed one does not.
    if (unconfirmed && room.revealed && (me?.hasVoted || unconfirmed.card === null)) {
      if (unconfirmed.card !== null) toast(t('toast-vote-too-late'), 'error', 6000);
      unconfirmed = null;
    }

    roomOptions.render(me, isMaster);
    quickActions.setHost(isMaster);
    hostControls.render(room, isMaster);
    storyTitle.render(room, isMaster);
    renderParticipants(participantsList, room, socket, { canKick: isMaster, canTransfer: isMaster });

    if (room.revealed) renderReveal(room, me);
    else renderRound(room, me);
  }

  function renderReveal(room, me) {
    // The round as it stood at the reveal, not the live seats.
    const round = room.results ? { ...room, participants: room.results } : room;
    renderResults(resultsEls, round);
    quickActions.render(round, isMaster);
    nextRoundBtn.classList.toggle('hidden', isMaster);

    lateVote.classList.toggle('hidden', !me || me.hasVoted || me.isSpectator);
    renderCardDeck(lateVoteDeck, room.deck, unconfirmed?.card ?? null, false, onVote);
    announce(`${t('announce-reveal')} ${resultsEls.resultsSubtitle.textContent}. ${resultsEls.resultsVerdict.textContent}`);

    if (!hasCelebrated) {
      maybeCelebrateReveal(round);
      hasCelebrated = true;
    }
  }

  function renderRound(room, me) {
    if (hasCelebrated) announce(t('toast-new-round'));
    hasCelebrated = false;
    lateVote.open = false;
    quickActions.reset();

    if (unconfirmed) myVote = unconfirmed.card;
    else if (me?.vote != null) myVote = me.vote;
    else if (!me?.hasVoted) myVote = null;

    renderVoting({ ...votingEls, onVote, isWaiting: isWaiting() }, room, myVote, Boolean(me?.isSpectator));
  }

  /** Rewriting the same text could be read out again on every room-state. */
  function announce(text) {
    if (announcement.textContent !== text) announcement.textContent = text;
  }

  const isWaiting = () => !hasSeat && unconfirmed !== null;

  function sendVote() {
    // Without a seat the server drops it, so room-joined sends it again.
    if (hasSeat && unconfirmed) socket.emit('vote', { roomId: urlRoomId, vote: unconfirmed.card });
  }

  function onVote(card) {
    if (!currentRoom) return;
    myVote      = card;
    unconfirmed = { card, round: currentRoom.round };
    sendVote();
    selectVoteCard(currentRoom.revealed ? lateVoteDeck : cardDeck, card);
    renderVoteStatus(votingEls, card, isWaiting());
  }

  // Socket events
  socket.on('room-joined', ({ room, isMaster: joinedAsMaster, sessionToken }) => {
    isMaster = joinedAsMaster;
    hasSeat  = true;
    setSessionToken(urlRoomId, sessionToken);
    document.getElementById('join-modal').classList.add('hidden');
    document.getElementById('room-ui').classList.remove('hidden');
    applyRoomState(room);
    sendVote();
    isJoined = true;
    requestWakeLock();
  });

  socket.on('room-state', ({ room }) => applyRoomState(room));

  socket.on('became-master', () => {
    isMaster = true;
    toast(t('toast-sm-promoted'), 'info');
    if (currentRoom) {
      currentRoom.masterId = socket.id;
      currentRoom.participants.forEach(p => { p.isMaster = (p.id === socket.id); });
      applyRoomState(currentRoom);
    }
  });

  // `superseded`: this tab's seat moved to another tab of the same browser,
  // which shares the reconnect token. The host did not remove anyone.
  socket.on('kicked', ({ reason } = {}) => {
    isJoined    = false;
    hasSeat     = false;
    currentRoom = null;
    const moved = reason === 'superseded';
    toast(t(moved ? 'toast-superseded' : 'toast-kicked'), moved ? 'info' : 'error');
    setTimeout(() => { window.location.href = '/'; }, 2000);
  });

  socket.on('room-closed', () => {
    isMaster    = false;
    isJoined    = false;
    hasSeat     = false;
    unconfirmed = null;
    currentRoom = null;
    releaseWakeLock();
    joinFlow.showClosed();
  });

  socket.on('error', ({ message }) => {
    toast(message, 'error');
    // The vote may be what was refused: show what the server has.
    if (hasSeat && unconfirmed) {
      unconfirmed = null;
      applyRoomState(currentRoom);
    }
  });
  socket.on('disconnect', () => {
    hasSeat = false;
    if (unconfirmed) renderVoteStatus(votingEls, myVote, true);
    onlineIndicator?.classList.add('is-offline');
    toast(t('toast-disconnect'), 'error');
  });
  socket.io.on('reconnect', () => toast(t('toast-reconnected'), 'success'));

  // The only place that rejoins. `connect` also covers a manual connect()
  // (see the visibility handler below), which `reconnect` does not.
  socket.on('connect', () => {
    onlineIndicator?.classList.remove('is-offline');
    if (isJoined) joinFlow.rejoin();
  });

  // Page events
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && isJoined) {
      requestWakeLock();
      // Do not rejoin here: a live connection still has its seat, and every
      // join broadcasts to the whole room.
      if (socket.disconnected) socket.connect();
    } else if (document.visibilityState === 'hidden') {
      releaseWakeLock();
    }
  });

  nextRoundBtn.addEventListener('click', () => socket.emit('reset', { roomId: urlRoomId }));

  document.getElementById('header-room-code').addEventListener('click', () => {
    copyToClipboard(urlRoomId, () => toast(t('toast-code-copied', { id: urlRoomId }), 'success'));
  });

  // Ignores the confetti preference: that covers surprises, and this one you typed ten keys for.
  onKonami(() => {
    if (!currentRoom || currentRoom.revealed) return;
    spinDeck(cardDeck, currentRoom.deck, (card) => toast(t('toast-jackpot', { card })));
  });

  window.addEventListener('lang-changed', () => {
    quickActions.refresh();
    if (currentRoom) applyRoomState(currentRoom);
    sharedOptions.refresh();
  });
}

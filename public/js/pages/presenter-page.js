/**
 * The presenter screen, from which the facilitator runs the session.
 *
 * It attaches with `watch-room`, never appears in the participant list, and
 * holds no vote or seat. It can control the room (reveal, new round, deck,
 * story title), which the server allows through `canControlRoom()`.
 *
 * @param {import('socket.io-client').Socket} socket
 * @param {string} urlRoomId
 */

import { copyToClipboard }    from '../utils/clipboard.js';
import { toast }              from '../utils/toast.js';
import { t }                  from '../utils/i18n.js';
import { onThemeChange, wearRoomTheme } from '../theme.js';
import { renderParticipants } from '../room/render-users.js';
import { renderResults, cardSizeFor, setCardCount } from '../room/render-results.js';
import { fetchQr }            from '../room/qr-module.js';
import { initHistory }        from '../room/history.js';
import { initQuickActions }   from '../room/quick-actions.js';
import { eligibleVoters, isLobby } from '../utils/stats.js';
import { keepFocus }          from '../utils/keepFocus.js';
import { openModal, closeModal } from '../utils/modal.js';
import { initSharedOptions, initDeckModal, getDeckLabel, maybeCelebrateReveal, initFacilitatorShortcuts, initUndoRound, revealLabel, showNextStep } from '../room/shared-controls.js';

export function initPresenterPage(socket, urlRoomId) {
  if (!urlRoomId) {
    window.location.replace('/');
    return;
  }

  const roomName        = document.getElementById('presenter-room-name');
  const roomCode        = document.getElementById('presenter-code');
  const onlineCount     = document.getElementById('presenter-online-count');
  const qrImg           = document.getElementById('presenter-qr');
  const qrPlaceholder   = document.getElementById('presenter-qr-placeholder');
  const linkWrap        = document.getElementById('presenter-link');
  const linkUrl         = document.getElementById('presenter-url');
  const side            = document.getElementById('presenter-side');
  const sideToggle      = document.getElementById('presenter-side-toggle');
  const sideToggleGlyph = document.getElementById('presenter-side-toggle-glyph');
  const storyWrap       = document.getElementById('presenter-story');
  const storyAddBtn     = document.getElementById('presenter-story-add');
  const storyInput      = document.getElementById('presenter-story-input');
  const storyClearBtn   = document.getElementById('presenter-story-clear');
  const revealBtn       = document.getElementById('presenter-reveal-btn');
  const resetBtn        = document.getElementById('presenter-reset-btn');
  const revealText      = revealBtn.querySelector('.btn-text');
  const autoRevealBtn   = document.getElementById('presenter-auto-reveal-btn');
  const autoRevealLabel = document.getElementById('auto-reveal-label');
  const currentDeck     = document.getElementById('presenter-current-deck');
  const deckBtn         = document.getElementById('presenter-deck-btn');
  const progressWrap    = document.getElementById('presenter-progress-wrap');
  const progressFill    = document.getElementById('presenter-progress-fill');
  const progressText    = document.getElementById('presenter-progress-text');
  const emptyState      = document.getElementById('presenter-empty');
  const mainArea        = document.getElementById('presenter-main');
  const inviteTitle     = document.getElementById('presenter-invite-title');
  const lobbyHint       = document.getElementById('presenter-lobby-hint');
  const participantsList = document.getElementById('participants-list');
  const resultsPhase    = document.getElementById('results-phase');
  const votingPhase     = document.getElementById('voting-phase');
  const tableWrap       = document.getElementById('presenter-table');
  const waitingGrid     = document.getElementById('waiting-grid');
  const resultsSubtitle = document.getElementById('results-subtitle');
  const resultsVerdict  = document.getElementById('results-verdict');
  const resultsCardsGrid = document.getElementById('results-cards-grid');
  const resultsStats    = document.getElementById('results-stats');
  const offlineBar      = document.getElementById('presenter-offline');
  const closedOverlay   = document.getElementById('presenter-closed');
  const optionsBtn      = document.getElementById('presenter-options-btn');
  const optionsModal    = document.getElementById('options-modal');
  const optionsCloseBtn = document.getElementById('options-close-btn');

  // The address in the QR code, which behind a proxy is not the one of this screen.
  let joinHost = window.location.host;
  const renderLobbyHint = () => { lobbyHint.textContent = t('presenter-lobby-hint', { host: joinHost }); };
  renderLobbyHint();

  let currentRoom = null;
  let inLobby     = true;
  let isOnline    = true;
  const quickActions = initQuickActions();
  initHistory(urlRoomId);

  // Plenty of teams never name the ticket, so the field stays collapsed until
  // someone opens it or a title arrives from the server.
  // Fire the consensus burst once per reveal, not on every room-state that
  // arrives while the room stays revealed.
  let hasCelebratedThisReveal = false;

  let storyOpen = false;
  function renderStoryVisibility() {
    const show = storyOpen || Boolean((currentRoom?.storyTitle || '').trim());
    storyWrap.classList.toggle('hidden', !show);
  }

  // QR
  async function loadQR() {
    try {
      const data = await fetchQr(urlRoomId);
      qrImg.src = data.qr;
      qrImg.classList.remove('hidden');
      qrPlaceholder.classList.add('hidden');
      linkUrl.textContent = data.url;
      linkWrap.classList.remove('hidden');
      joinHost = new URL(data.url).host;
      renderLobbyHint();
    } catch {
      qrPlaceholder.textContent = t('qr-not-available');
    }
  }

  onThemeChange(() => loadQR());

  document.getElementById('presenter-copy-link-btn').addEventListener('click', () => {
    copyToClipboard(linkUrl.textContent, () => toast(t('toast-link-copied'), 'success'));
  });

  // In the lobby the invitation is the whole screen, so there is nothing to fold.
  // After that the sidebar only folds away by hand, because the next person to
  // walk in still needs the QR code. Reveal and new round stay in the header,
  // and the rest is in the options modal.
  let sideCollapsed = false;
  function renderSide() {
    side.classList.toggle('hidden', sideCollapsed && !inLobby);
    sideToggle.classList.toggle('hidden', inLobby);
    sideToggle.setAttribute('aria-expanded', String(!sideCollapsed));
    sideToggleGlyph.textContent = sideCollapsed ? '«' : '»';
    const label = t(sideCollapsed ? 'presenter-expand-side' : 'presenter-collapse-side');
    sideToggle.setAttribute('title', label);
    sideToggle.setAttribute('aria-label', label);
  }
  sideToggle.addEventListener('click', () => {
    sideCollapsed = !sideCollapsed;
    renderSide();
  });
  renderSide();

  // Controls
  const emitRoom = (event, extra = {}) => {
    if (currentRoom && isOnline) socket.emit(event, { roomId: currentRoom.id, ...extra });
  };

  revealBtn.addEventListener('click', () => emitRoom('reveal'));
  resetBtn.addEventListener('click',  () => emitRoom('reset'));

  initUndoRound({ socket, onUndo: () => emitRoom('undo-reset') });

  // Unlike the other options this one belongs to the room, so it renders from
  // room state.
  function renderAutoReveal() {
    const on = Boolean(currentRoom?.autoReveal);
    autoRevealLabel.textContent = t(on ? 'confetti-on' : 'confetti-off');
    autoRevealBtn.setAttribute('aria-pressed', String(on));
  }
  autoRevealBtn.addEventListener('click', () => {
    const next = !currentRoom?.autoReveal;
    emitRoom('toggle-auto-reveal', { autoReveal: next });
    toast(next ? t('toast-auto-reveal-on') : t('toast-auto-reveal-off'), 'info');
  });

  let unsavedStory = null; // to confirm once the server has it
  const saveStory = () => emitRoom('update-story-title', { storyTitle: storyInput.value.trim() });
  storyInput.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    unsavedStory = storyInput.value.trim();
    storyInput.blur(); // which saves
  });
  storyInput.addEventListener('blur', () => {
    saveStory();
    storyOpen = Boolean(storyInput.value.trim()); // left empty: give the cards their room back
    renderStoryVisibility();
  });
  storyAddBtn.addEventListener('click', () => {
    closeModal(optionsModal);
    storyOpen = true;
    renderStoryVisibility();
    storyInput.focus();
  });
  storyClearBtn.addEventListener('click', () => {
    storyInput.value = '';
    unsavedStory = '';
    saveStory();
    storyOpen = false;          // collapse again
    renderStoryVisibility();
  });

  const deckModalCtl = initDeckModal({
    getRoom: () => currentRoom,
    onSave:  (deckType, customCards) => emitRoom('change-deck', { deckType, customCards }),
  });
  deckBtn.addEventListener('click', () => {
    if (!currentRoom) return;
    closeModal(optionsModal); // opened from there, so don't stack
    deckModalCtl.open();
  });

  initFacilitatorShortcuts({
    canAct:   () => Boolean(currentRoom),
    onReveal: () => { if (!revealBtn.disabled) emitRoom('reveal'); },
    onReset:  () => emitRoom('reset'),
  });

  // Render
  /**
   * One seat per voter. Seats are updated in place, because rebuilding them
   * would replay the drop-in on every card at every room-state. Never shows a
   * value: the vote stays hidden until the reveal.
   * @param {HTMLElement}   grid
   * @param {Array<object>} voters
   */
  function renderWaitingSeats(grid, voters) {
    /** @type {Map<string, HTMLElement>} */
    const existing = new Map();
    for (const seat of grid.children) existing.set(seat.dataset.id, seat);

    let previous = null;
    for (const p of voters) {
      let seat = existing.get(p.id);
      if (!seat) {
        seat = document.createElement('div');
        seat.className = 'waiting-seat';
        seat.setAttribute('role', 'listitem');
        const card = document.createElement('div');
        card.className = 'waiting-card';
        const name = document.createElement('div');
        name.className = 'waiting-name';
        seat.append(card, name);
      }
      existing.delete(p.id);
      seat.dataset.id = p.id;

      seat.classList.toggle('is-voted', !!p.hasVoted);
      const label = `${p.name}: ${t(p.hasVoted ? 'waiting-voted' : 'waiting-pending')}`;
      if (seat.getAttribute('aria-label') !== label) seat.setAttribute('aria-label', label);
      const name = seat.children[1];
      if (name.textContent !== p.name) { name.textContent = p.name; name.title = p.name; }

      const shouldFollow = previous ? previous.nextSibling : grid.firstChild;
      if (seat !== shouldFollow) grid.insertBefore(seat, shouldFollow);
      previous = seat;
    }
    for (const gone of existing.values()) gone.remove();
  }

  function renderLobby() {
    mainArea.classList.toggle('is-lobby', inLobby);
    inviteTitle.dataset.i18n = inLobby ? 'presenter-lobby-title' : 'presenter-join-title';
    inviteTitle.textContent  = t(inviteTitle.dataset.i18n);
    renderSide();
  }

  function applyRoomState(room) {
    const isFirstState = !currentRoom;
    const wasLobby     = inLobby;
    currentRoom = room;
    inLobby     = isLobby(room, inLobby);

    if (wasLobby && !inLobby && !isFirstState && document.startViewTransition) {
      // `ready` rejects when the browser skips the transition, as in a hidden tab.
      document.startViewTransition(() => { if (currentRoom) renderRoom(currentRoom); }).ready.catch(() => {});
    } else {
      renderRoom(room);
    }
  }

  function renderRoom(room) {
    keepFocus(() => renderParts(room), () => (room.revealed ? resultsPhase : tableWrap).querySelector('h2'));
  }

  function renderParts(room) {
    renderLobby();

    roomName.textContent = room.name;
    roomName.title       = room.name;
    roomCode.textContent = room.id;
    onlineCount.textContent = `${room.participants.length}`;

    if (unsavedStory === (room.storyTitle || '')) {
      toast(t(unsavedStory ? 'story-saved' : 'story-cleared'), 'success');
      unsavedStory = null;
    }
    // Don't fight the facilitator for the caret while they are typing.
    if (document.activeElement !== storyInput) storyInput.value = room.storyTitle || '';
    renderStoryVisibility();

    currentDeck.textContent = getDeckLabel(room.deckType);
    renderAutoReveal();

    const hasPeople = room.participants.length > 0;
    emptyState.classList.toggle('hidden', hasPeople);

    // A screen may kick (`canControlRoom()`), but it cannot hand over the host
    // role because it does not hold it. The server applies the same rule.
    renderParticipants(participantsList, room, socket, { canKick: true, canTransfer: false });

    const voters = eligibleVoters(room.participants);
    const voted  = voters.filter(p => p.hasVoted).length;
    // After the reveal the panel stays, frozen at the round as it was
    // revealed, so the cards below do not shift up into its place.
    const counted     = room.revealed && room.results ? eligibleVoters(room.results) : voters;
    const countedDone = counted.filter(p => p.hasVoted).length;
    const pct         = counted.length > 0 ? Math.round((countedDone / counted.length) * 100) : 0;
    progressFill.style.width = `${pct}%`;
    progressText.textContent = t('progress-text', { voted: countedDone, total: counted.length });
    progressWrap.classList.toggle('hidden', !hasPeople);

    revealBtn.disabled = !isOnline || room.revealed || voted === 0;
    resetBtn.disabled  = !isOnline || (!room.revealed && voted === 0);
    revealText.textContent = revealLabel(voted, voters.length);
    showNextStep(revealBtn, resetBtn, room.revealed);

    tableWrap.classList.toggle('hidden', !hasPeople || room.revealed);
    if (!room.revealed) {
      waitingGrid.dataset.size = cardSizeFor(voters.length);
      setCardCount(voters.length);
      renderWaitingSeats(waitingGrid, voters);
    }

    if (room.revealed) {
      // The round as it stood at the reveal, not the live seats.
      const round       = room.results ? { ...room, participants: room.results } : room;
      const roundVoters = eligibleVoters(round.participants);
      resultsCardsGrid.dataset.size = cardSizeFor(roundVoters.length);
      renderResults({ votingPhase, resultsPhase, resultsSubtitle, resultsVerdict, resultsCardsGrid, resultsStats }, round);
      // A screen drives the room (canControlRoom), so it gets the copy too.
      quickActions.render(round, true);

      // The on/off preference is per device, so a phone that turned it off does
      // not turn it off here.
      if (!hasCelebratedThisReveal) {
        maybeCelebrateReveal(round, { chaosToastDuration: 5000 });
        hasCelebratedThisReveal = true; // only ever attempt once per reveal
      }
    } else {
      hasCelebratedThisReveal = false;
      resultsPhase.classList.add('hidden');
      quickActions.reset();
    }
  }

  // Socket
  // The screen wears the room's theme, set when the room was created, and a
  // pick here changes the room's. Participants who never picked one of their
  // own follow it.
  const watch = () => socket.emit('watch-room', { roomId: urlRoomId });
  window.addEventListener('theme-picked', ({ detail: theme }) => emitRoom('set-room-theme', { theme }));

  const onRoom = ({ room }) => {
    wearRoomTheme(room.theme, urlRoomId);
    applyRoomState(room);
  };
  socket.on('room-watched', onRoom);
  socket.on('room-state',   onRoom);

  socket.on('room-closed', () => {
    currentRoom = null;
    closedOverlay.classList.remove('hidden');
  });

  socket.on('error', ({ message }) => {
    toast(message, 'error');
    // A bookmarked screen whose room has since been cleaned up would otherwise
    // sit on an empty page with nothing but a toast that fades after three
    // seconds. Show the same dead-end as a room closing under us.
    if (!currentRoom) closedOverlay.classList.remove('hidden');
  });

  // Re-attach on every established connection, the same way the room page
  // re-joins: `connect` covers socket.io's own reconnect as well as a manual
  // one, where the manager-level `reconnect` event covers only the former.
  const onlineIndicator = onlineCount.closest('.online-indicator');
  // Nothing that needs the server responds while it is out of reach. What the
  // screen shows stays readable.
  function setOnline(online) {
    isOnline = online;
    onlineIndicator?.classList.toggle('is-offline', !online);
    offlineBar.classList.toggle('hidden', online);
    for (const btn of [autoRevealBtn, deckBtn, storyAddBtn]) btn.disabled = !online;
    storyWrap.inert = participantsList.inert = !online;
    if (currentRoom) renderRoom(currentRoom);
  }
  socket.on('disconnect', () => setOnline(false));
  socket.on('connect_error', () => { if (isOnline) setOnline(false); });
  socket.on('connect', () => setOnline(true));
  socket.on('connect', watch);
  if (socket.connected) watch();

  socket.io.on('reconnect', () => toast(t('toast-reconnected'), 'success'));

  loadQR();

  // Options
  optionsBtn.addEventListener('click', () => openModal(optionsModal));
  optionsCloseBtn.addEventListener('click', () => closeModal(optionsModal));
  optionsModal.addEventListener('click', e => { if (e.target === optionsModal) closeModal(optionsModal); });

  const sharedOptions = initSharedOptions();

  window.addEventListener('lang-changed', () => {
    quickActions.refresh();
    if (currentRoom) applyRoomState(currentRoom);
    renderLobby();
    renderLobbyHint();
    sharedOptions.refresh();
  });
}

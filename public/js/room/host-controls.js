/** The host's controls: reveal, new round, auto-reveal, deck, invite QR and vote progress. */

import { onThemeChange }   from '../theme.js';
import { t }               from '../utils/i18n.js';
import { eligibleVoters }  from '../utils/stats.js';
import { toast }           from '../utils/toast.js';
import { initQrModule }    from './qr-module.js';
import { initDeckModal, initFacilitatorShortcuts, initUndoRound, getDeckLabel, revealLabel, showNextStep } from './shared-controls.js';

/**
 * @param {object} opts
 * @param {import('socket.io-client').Socket} opts.socket
 * @param {string}              opts.roomId
 * @param {() => object|null}   opts.getRoom
 * @param {() => boolean}       opts.isHost
 * @param {() => void}          opts.onVotesCleared  A new round or deck wipes your own vote too.
 * @returns {{ render: (room: object, isMaster: boolean) => void }}
 */
export function initHostControls({ socket, roomId, getRoom, isHost, onVotesCleared }) {
  const panel           = document.getElementById('sm-panel');
  const mobileBar       = document.getElementById('mobile-sm-bar');
  const headerQrBtn     = document.getElementById('header-qr-btn');
  const headerDeckBtn   = document.getElementById('header-deck-btn');
  const revealBtn       = document.getElementById('sm-reveal-btn');
  const mobileRevealBtn = document.getElementById('mobile-reveal-btn');
  const resetBtn        = document.getElementById('sm-reset-btn');
  const mobileResetBtn  = document.getElementById('mobile-reset-btn');
  const autoRevealChk   = document.getElementById('sm-auto-reveal-chk');
  const currentDeck     = document.getElementById('sm-current-deck');
  const progressFill    = document.getElementById('sm-progress-fill');
  const progressText    = document.getElementById('sm-progress-text');

  const qr = initQrModule(roomId);

  let isRevealing = false; // sent, but not yet confirmed by the server
  let isVisible   = false;

  function reveal() {
    const room = getRoom();
    if (!room || room.revealed || revealBtn.disabled || mobileRevealBtn.disabled || isRevealing) return;
    isRevealing   = true;
    room.revealed = true;
    revealBtn.disabled       = true;
    mobileRevealBtn.disabled = true;
    socket.emit('reveal', { roomId: room.id });
  }

  function startNewRound() {
    const room = getRoom();
    if (!room) return;
    isRevealing = false;
    onVotesCleared();
    socket.emit('reset', { roomId: room.id });
  }

  function toggleAutoReveal() {
    const room = getRoom();
    if (!room) return;
    const autoReveal = autoRevealChk.checked;
    socket.emit('toggle-auto-reveal', { roomId: room.id, autoReveal });
    toast(autoReveal ? t('toast-auto-reveal-on') : t('toast-auto-reveal-off'), 'info');
  }

  const deckModal = initDeckModal({
    getRoom,
    onSave: (deckType, customCards) => {
      socket.emit('change-deck', { roomId: getRoom().id, deckType, customCards });
      onVotesCleared();
    },
  });

  revealBtn.addEventListener('click', reveal);
  mobileRevealBtn.addEventListener('click', reveal);
  resetBtn.addEventListener('click', startNewRound);
  mobileResetBtn.addEventListener('click', startNewRound);
  autoRevealChk.addEventListener('change', toggleAutoReveal);
  document.getElementById('sm-change-deck-btn').addEventListener('click', deckModal.open);
  headerDeckBtn.addEventListener('click', deckModal.open);
  document.getElementById('mobile-deck-btn').addEventListener('click', deckModal.open);

  initUndoRound({ socket, onUndo: () => socket.emit('undo-reset', { roomId }) });

  initFacilitatorShortcuts({
    canAct:   () => Boolean(isHost() && getRoom()),
    onReveal: reveal,
    onReset:  startNewRound,
  });

  // The QR code is drawn in the theme's colours.
  onThemeChange(() => { if (isHost()) qr.loadQR(); });

  // The host's look is the room's. The server ignores this while a presenter
  // screen is attached, see handleSetRoomTheme.
  window.addEventListener('theme-picked', ({ detail: theme }) => {
    const room = getRoom();
    if (isHost() && room) socket.emit('set-room-theme', { roomId: room.id, theme });
  });

  function renderProgress(room) {
    const voters = eligibleVoters(room.participants);
    const voted  = voters.filter(p => p.hasVoted).length;
    const total  = voters.length;
    const pct    = total > 0 ? Math.round((voted / total) * 100) : 0;
    progressFill.style.width = `${pct}%`;
    progressText.textContent = t('progress-text', { voted, total });

    if (room.revealed || voted === 0) isRevealing = false;
    revealBtn.disabled       = room.revealed || isRevealing || voted === 0;
    mobileRevealBtn.disabled = revealBtn.disabled;
    resetBtn.disabled = mobileResetBtn.disabled = !room.revealed && voted === 0;
    revealBtn.textContent = mobileRevealBtn.textContent = revealLabel(voted, total);
    revealBtn.classList.toggle('is-ready', !room.revealed && total > 0 && voted === total);
    showNextStep(revealBtn, resetBtn, room.revealed);
    showNextStep(mobileRevealBtn, mobileResetBtn, room.revealed);
  }

  function render(room, isMaster) {
    panel.classList.toggle('hidden', !isMaster);
    mobileBar.classList.toggle('hidden', !isMaster);
    headerQrBtn.classList.toggle('hidden', !isMaster);
    headerDeckBtn.classList.add('hidden');

    // The server draws the QR code, so fetch it once on becoming host rather
    // than on every room-state.
    if (isMaster && !isVisible) qr.loadQR();
    isVisible = isMaster;
    if (!isMaster) return;

    currentDeck.textContent = getDeckLabel(room.deckType);
    autoRevealChk.checked   = Boolean(room.autoReveal);
    renderProgress(room);
  }

  return { render };
}

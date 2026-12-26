/**
 * Shared UI wiring used by both `room-page.js` and `presenter-page.js`:
 *   - Per-device preference toggles (confetti, disagreement alarm, Australia mode) + app version
 *   - Deck selector modal + short deck label helper
 *   - One-shot reveal celebrations (unanimous consensus / total disagreement)
 *   - Facilitator keyboard shortcuts (R = Reveal, N = New round)
 */

import {
  getConfettiEnabled, setConfettiEnabled,
  getChaosEnabled, setChaosEnabled,
  getAustraliaModeEnabled, setAustraliaModeEnabled, applyAustraliaMode,
} from '../utils/preferences.js';
import { t } from '../utils/i18n.js';
import { toast } from '../utils/toast.js';
import { showFieldError } from '../utils/fieldError.js';
import { computeVoteStats, isUnanimousConsensus, isTotalDisagreement, eligibleVoters } from '../utils/stats.js';
import { celebrateConsensus, celebrateChaos } from '../utils/confetti.js';
import { parseCardList, MIN_CUSTOM_CARDS } from '../utils/customDeck.js';
import { openModal, closeModal, getOpenModal } from '../utils/modal.js';

/**
 * Short translated name for a deck type (used in the SM panel and presenter options).
 * @param {string} type
 * @returns {string}
 */
export function getDeckLabel(type) {
  const labels = {
    standard:  t('deck-standard').split(' — ')[0],
    fibonacci: t('deck-fibonacci').split(' — ')[0],
    tshirt:    t('deck-tshirt').split(' — ')[0],
    custom:    t('deck-custom').replace('…', ''),
  };
  return labels[type] || type;
}

/**
 * Wire the shared per-device options (confetti, chaos alarm, Australia mode)
 * and the app version label inside `#options-modal`.
 *
 * @returns {{ refresh: () => void }}
 */
export function initSharedOptions() {
  const optionsVersion  = document.getElementById('options-version');
  const confettiToggle  = document.getElementById('confetti-toggle');
  const confettiLabel   = document.getElementById('confetti-label');
  const chaosToggle     = document.getElementById('chaos-toggle');
  const chaosLabel      = document.getElementById('chaos-label');
  const australiaToggle = document.getElementById('australia-toggle');
  const australiaLabel  = document.getElementById('australia-label');

  let appVersion = null;
  function renderVersion() {
    if (optionsVersion && appVersion) {
      optionsVersion.textContent = `${t('options-version-label')} ${appVersion}`;
    }
  }
  if (optionsVersion) {
    fetch('/api/config')
      .then(r => r.json())
      .then(data => {
        if (data.version) { appVersion = data.version; renderVersion(); }
      })
      .catch(() => {});
  }

  function renderConfettiToggle() {
    if (!confettiLabel) return;
    const enabled = getConfettiEnabled();
    confettiLabel.textContent = enabled ? t('confetti-on') : t('confetti-off');
    confettiToggle?.setAttribute('aria-pressed', String(enabled));
  }
  confettiToggle?.addEventListener('click', () => {
    setConfettiEnabled(!getConfettiEnabled());
    renderConfettiToggle();
  });

  function renderChaosToggle() {
    if (!chaosLabel) return;
    const enabled = getChaosEnabled();
    chaosLabel.textContent = enabled ? t('confetti-on') : t('confetti-off');
    chaosToggle?.setAttribute('aria-pressed', String(enabled));
  }
  chaosToggle?.addEventListener('click', () => {
    setChaosEnabled(!getChaosEnabled());
    renderChaosToggle();
  });

  function renderAustraliaToggle() {
    if (!australiaLabel) return;
    const enabled = getAustraliaModeEnabled();
    australiaLabel.textContent = enabled ? t('confetti-on') : t('confetti-off');
    australiaToggle?.setAttribute('aria-pressed', String(enabled));
  }
  australiaToggle?.addEventListener('click', () => {
    const enabled = !getAustraliaModeEnabled();
    setAustraliaModeEnabled(enabled);
    applyAustraliaMode(enabled);
    renderAustraliaToggle();
  });

  function refresh() {
    renderVersion();
    renderConfettiToggle();
    renderChaosToggle();
    renderAustraliaToggle();
  }

  refresh();
  return { refresh };
}

/**
 * Wire `#deck-modal` (shared between room and presenter pages).
 *
 * @param {{ getRoom: () => object|null, onSave: (deckType: string, customCards: string[]) => void }} opts
 * @returns {{ open: () => void, close: () => void }}
 */
export function initDeckModal({ getRoom, onSave }) {
  const deckModal       = document.getElementById('deck-modal');
  const deckModalType   = document.getElementById('deck-modal-type');
  const deckModalCustom = document.getElementById('deck-modal-custom');
  const deckCustomField = document.getElementById('deck-modal-custom-field');
  const deckModalSave   = document.getElementById('deck-modal-save');
  const deckModalCancel = document.getElementById('deck-modal-cancel');

  if (!deckModal) return { open() {}, close() {} };

  const close = () => closeModal(deckModal);
  const open = () => {
    const room = getRoom();
    if (!room) return;
    deckModalType.value = room.deckType || 'standard';
    deckCustomField.classList.toggle('hidden', deckModalType.value !== 'custom');
    openModal(deckModal, { initialFocus: deckModalType });
  };

  deckModalCancel?.addEventListener('click', close);
  deckModal.addEventListener('click', (e) => { if (e.target === deckModal) close(); });
  deckModalType?.addEventListener('change', () => {
    deckCustomField.classList.toggle('hidden', deckModalType.value !== 'custom');
  });

  deckModalSave?.addEventListener('click', () => {
    const deckType = deckModalType.value;
    let customCards = [];
    if (deckType === 'custom') {
      customCards = parseCardList(deckModalCustom.value);
      if (customCards.length < MIN_CUSTOM_CARDS) { showFieldError(deckModalCustom, t('toast-min-cards')); return; }
    }
    onSave(deckType, customCards);
    close();
  });

  return { open, close };
}

/**
 * Trigger the unanimous consensus confetti or total disagreement alarm once
 * for a revealed round.
 *
 * @param {object} round
 * @param {{ chaosToastDuration?: number }} [opts]
 */
export function maybeCelebrateReveal(round, { chaosToastDuration } = {}) {
  const eligible = eligibleVoters(round.participants);
  const stats    = computeVoteStats(round.participants);
  // Not before the cards have turned. A new round in the meantime cancels them,
  // and this with it.
  const cards      = document.getElementById('results-cards-grid').getAnimations({ subtree: true });
  const afterCards = celebrate => Promise.all(cards.map(a => a.finished)).then(celebrate, () => {});

  if (isUnanimousConsensus(stats.votes, eligible.length)) {
    if (getConfettiEnabled()) afterCards(celebrateConsensus);
  } else if (isTotalDisagreement(stats.votes, eligible.length) && getChaosEnabled()) {
    afterCards(() => {
      celebrateChaos();
      toast(t('toast-total-disagreement'), 'info', chaosToastDuration);
    });
  }
}

/**
 * Tell whoever runs the room that a new round started, with a button to take it
 * back.
 * @param {{ socket: import('socket.io-client').Socket, onUndo: () => void }} opts
 */
export function initUndoRound({ socket, onUndo }) {
  let shown;
  socket.on('round-started', ({ by }) => {
    shown?.remove();
    shown = toast(by ? t('toast-new-round-by', { name: by }) : t('toast-new-round'), 'info', 10000,
      { label: t('undo-btn'), onClick: onUndo });
  });
  // Somebody else undid it, or there is a newer round to protect.
  socket.on('room-state', ({ room }) => { if (!room.canUndo) shown?.remove(); });
}

/** Reveal says how many are in, as long as someone is missing. */
export function revealLabel(voted, total) {
  return voted > 0 && voted < total ? t('sm-reveal-partial', { voted, total }) : t('sm-reveal-label');
}

/**
 * After the reveal a new round is the only step left, so that button takes the
 * accent colour and Reveal steps aside.
 * @param {HTMLElement} revealBtn
 * @param {HTMLElement} resetBtn
 * @param {boolean}     revealed
 */
export function showNextStep(revealBtn, resetBtn, revealed) {
  revealBtn.classList.toggle('hidden', revealed);
  resetBtn.classList.toggle('btn-primary', revealed);
  resetBtn.classList.toggle('btn-secondary', !revealed);
}

/**
 * Keyboard shortcuts for facilitators (Scrum Master on the room page, or
 * anyone at the presenter screen):
 *   - `R`: Reveal votes
 *   - `N`: Start a new round
 *
 * Ignored while typing in an input/textarea/select, when Ctrl/Cmd/Alt is
 * held, on key repeat, or while a modal is open.
 *
 * @param {{ canAct: () => boolean, onReveal: () => void, onReset: () => void }} opts
 */
export function initFacilitatorShortcuts({ canAct, onReveal, onReset }) {
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (getOpenModal()) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (!canAct()) return;

    const key = e.key.toLowerCase();
    if (key === 'r') {
      e.preventDefault();
      onReveal();
    } else if (key === 'n') {
      e.preventDefault();
      onReset();
    }
  });
}

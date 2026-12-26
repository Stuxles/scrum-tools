/** The voting phase: the card deck and the line that says what you picked. */

import { t, getLang } from '../utils/i18n.js';

/** What the cards without a number mean. */
const SPECIAL_CARDS = { '♾️': 'card-infinite', '∞': 'card-infinite', '❓': 'card-unknown', '?': 'card-unknown', '☕': 'card-break' };

/**
 * Renders the voting card deck for participants.
 *
 * @param {HTMLElement}                    cardDeck
 * @param {string[]}                       deck
 * @param {string|null}                    myVote
 * @param {boolean}                        revealed
 * @param {(card: string|null) => void}    onVote  Called with the chosen card, or null to take it back.
 */
export function renderCardDeck(cardDeck, deck, myVote, revealed, onVote) {
  // Keep latest state on the container and handle clicks via delegation so
  // reused buttons never close over a stale `revealed`.
  cardDeck._voteState = { revealed, onVote };
  if (!cardDeck._voteClickBound) {
    cardDeck._voteClickBound = true;
    cardDeck.addEventListener('click', (e) => {
      const btn = e.target.closest('.vote-card');
      if (!btn || !cardDeck.contains(btn) || btn.disabled) return;
      const state = cardDeck._voteState;
      if (!state || state.revealed) return;
      const isAlreadySelected = btn.classList.contains('selected');
      state.onVote(isAlreadySelected ? null : btn.dataset.val);
    });
  }

  // Only rebuild when the deck itself changed. This runs on every room-state,
  // and a tap would miss a card that was replaced in the same frame.
  const signature = JSON.stringify([deck, getLang()]);
  if (cardDeck.dataset.deck === signature && cardDeck.children.length === deck.length) {
    selectVoteCard(cardDeck, revealed ? null : myVote);
    for (const btn of cardDeck.children) {
      btn.classList.toggle('disabled', revealed);
      btn.disabled = revealed;
    }
    return;
  }

  cardDeck.innerHTML = '';
  cardDeck.dataset.deck = signature;

  for (const val of deck) {
    const btn = document.createElement('button');
    btn.className = 'vote-card';
    btn.dataset.val = val;
    // A toggle, not a radio: picking the same card again takes the vote back.
    btn.setAttribute('aria-pressed', String(myVote === val));
    const span = document.createElement('span');
    span.textContent = val;
    btn.appendChild(span);
    if (Object.hasOwn(SPECIAL_CARDS, val)) {
      const meaning = document.createElement('small');
      meaning.textContent = t(SPECIAL_CARDS[val]);
      btn.appendChild(meaning);
      btn.setAttribute('aria-label', t('aria-vote-special', { val, meaning: meaning.textContent }));
    } else {
      btn.setAttribute('aria-label', t('aria-vote-card', { val }));
    }

    if (revealed) {
      btn.classList.add('disabled');
      btn.disabled = true;
    } else if (myVote === val) {
      btn.classList.add('selected');
    }

    cardDeck.appendChild(btn);
  }
}

/**
 * Selects a specific card inside the given card deck and deselects all others.
 * @param {HTMLElement} cardDeck
 * @param {string|null} val
 */
export function selectVoteCard(cardDeck, val) {
  if (!cardDeck) return;
  cardDeck.querySelectorAll('.vote-card').forEach(c => {
    const isChosen = val !== null && val !== undefined && c.dataset.val === String(val);
    c.classList.toggle('selected', isChosen);
    c.setAttribute('aria-pressed', String(isChosen));
  });
}

/**
 * The line under the deck that says what you picked.
 * @param {{ voteStatusBar: HTMLElement, voteStatusText: HTMLElement }} els
 * @param {string|null} myVote
 * @param {boolean} [isWaiting]  Picked while offline, so nobody else can see it yet.
 */
export function renderVoteStatus({ voteStatusBar, voteStatusText }, myVote, isWaiting = false) {
  if (isWaiting) {
    voteStatusBar.className    = 'vote-status-bar';
    voteStatusText.textContent = t('vote-status-waiting');
  } else if (myVote) {
    voteStatusBar.className    = 'vote-status-bar voted-state';
    voteStatusText.textContent = t('vote-status-picked', { card: `"${myVote}"` });
  } else {
    voteStatusBar.className    = 'vote-status-bar';
    voteStatusText.textContent = t('vote-status-text-init');
  }
}

/**
 * Renders the voting phase view. The host sees the same as every other voter.
 *
 * @param {object}  ctx
 * @param {object}  room
 * @param {string|null} myVote
 * @param {boolean} [isSpectator]
 */
export function renderVoting(ctx, room, myVote, isSpectator = false) {
  const {
    votingPhase, resultsPhase, votingPhaseTitle, votingPhaseSub,
    voteStatusBar, cardDeck, deckWrapper,
    onVote, isWaiting,
  } = ctx;

  const switchToVoterBtn = document.getElementById('btn-switch-to-voter');
  const hadFocus = resultsPhase.contains(document.activeElement);
  votingPhase.classList.remove('hidden');
  resultsPhase.classList.add('hidden');
  if (hadFocus) votingPhaseTitle.focus({ preventScroll: true });

  if (isSpectator) {
    switchToVoterBtn?.classList.remove('hidden');
    deckWrapper?.classList.add('hidden');
    voteStatusBar.classList.add('hidden');
    votingPhaseTitle.textContent = t('spectator-banner-title');
    votingPhaseSub.textContent   = t('spectator-banner-sub');
  } else {
    switchToVoterBtn?.classList.add('hidden');
    deckWrapper?.classList.remove('hidden');
    voteStatusBar.classList.remove('hidden');

    renderVoteStatus(ctx, myVote, isWaiting);
    votingPhaseTitle.textContent = t('voting-phase-title');
    votingPhaseSub.textContent   = t('voting-phase-subtitle');

    renderCardDeck(cardDeck, room.deck, myVote, room.revealed, onVote);
  }
}

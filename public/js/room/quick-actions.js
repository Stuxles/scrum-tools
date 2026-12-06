import { copyToClipboard } from '../utils/helpers.js';
import { t }               from '../utils/i18n.js';
import { toast }           from '../utils/toast.js';
import {
  DEFAULT_QUICK_ACTION_TEMPLATE,
  cleanQuickActionTemplate,
  estimateCards,
  fillQuickActionTemplate,
  suggestQuickActionValue,
} from '../utils/quickActions.js';

/**
 * localStorage key for the host's quick-action template. Per device, not per
 * room: rooms are short-lived, while the person who updates the tracker after
 * each round is the same one sprint after sprint.
 */
const LS_TEMPLATE = 'scrum_quick_action_template';

function getTemplate() {
  return cleanQuickActionTemplate(localStorage.getItem(LS_TEMPLATE)) || DEFAULT_QUICK_ACTION_TEMPLATE;
}

function setTemplate(template) {
  const clean = cleanQuickActionTemplate(template);
  if (!clean || clean === DEFAULT_QUICK_ACTION_TEMPLATE) localStorage.removeItem(LS_TEMPLATE);
  else localStorage.setItem(LS_TEMPLATE, clean);
}

/**
 * The host's "copy for the issue" section in the sidebar after a reveal: a card
 * picker (preset to the card picked most), the filled template as a preview,
 * and a copy button.
 *
 * `render()` runs on every room-state while a round sits revealed, so the
 * picker keeps the host's choice until the next reveal (`reset()`), and its
 * options are only rebuilt when the deck changes.
 */
export function initQuickActions() {
  const box       = document.getElementById('quick-actions');
  const select    = document.getElementById('qa-value');
  const preview   = document.getElementById('qa-preview');
  const copyBtn   = document.getElementById('qa-copy-btn');
  const editBtn   = document.getElementById('qa-edit-btn');
  const editor    = document.getElementById('qa-editor');
  const input     = document.getElementById('qa-template-input');
  const saveBtn   = document.getElementById('qa-template-save');
  const resetBtn  = document.getElementById('qa-template-reset');

  if (!box) return { render() {}, reset() {}, refresh() {} };

  let deckKey = null;     // the deck the options were built for
  let chosen  = null;     // the host's pick for this reveal; null = not yet

  function updatePreview() {
    const value = select.value;
    preview.textContent = value ? fillQuickActionTemplate(getTemplate(), value) : '';
    copyBtn.disabled = !value;
  }

  function buildOptions(cards) {
    select.textContent = '';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = t('qa-no-value');
    select.append(none);
    for (const card of cards) {
      const opt = document.createElement('option');
      opt.value = card;
      opt.textContent = card;
      select.append(opt);
    }
  }

  /**
   * @param {object}  round     The revealed round (participants = results).
   * @param {boolean} isMaster  Only the host sees this.
   */
  function render(round, isMaster) {
    if (!isMaster) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');

    const cards = estimateCards(round.deck);
    const key   = cards.join('\u0000');
    if (key !== deckKey) {
      buildOptions(cards);
      deckKey = key;
      if (chosen !== null && !cards.includes(chosen)) chosen = null;
    }

    if (chosen === null) chosen = suggestQuickActionValue(round.participants, round.deck) ?? '';
    if (document.activeElement !== select) select.value = chosen;
    updatePreview();
  }

  /** A new round: the next reveal gets a fresh suggestion. */
  function reset() {
    chosen = null;
    box.classList.add('hidden');
  }

  /** Re-translate the "no estimate" option after a language switch. */
  function refresh() {
    if (select.options[0]) select.options[0].textContent = t('qa-no-value');
  }

  select.addEventListener('change', () => {
    chosen = select.value;
    updatePreview();
  });

  copyBtn.addEventListener('click', () => {
    if (!preview.textContent) return;
    copyToClipboard(preview.textContent, () => toast(t('toast-qa-copied'), 'success'));
  });

  function closeEditor() {
    editor.classList.add('hidden');
    editBtn.setAttribute('aria-expanded', 'false');
  }

  editBtn.addEventListener('click', () => {
    const open = editor.classList.contains('hidden');
    if (!open) { closeEditor(); return; }
    input.value = getTemplate();
    editor.classList.remove('hidden');
    editBtn.setAttribute('aria-expanded', 'true');
    input.focus();
  });

  function save() {
    setTemplate(input.value);
    closeEditor();
    updatePreview();
    toast(t('toast-qa-template-saved'), 'success');
  }

  saveBtn.addEventListener('click', save);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); }  // Shift+Enter for a new line
    if (e.key === 'Escape') { e.stopPropagation(); closeEditor(); }
  });
  resetBtn.addEventListener('click', () => {
    input.value = DEFAULT_QUICK_ACTION_TEMPLATE;
    input.focus();
  });

  return { render, reset, refresh };
}

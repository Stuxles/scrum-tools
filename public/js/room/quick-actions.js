import { copyToClipboard } from '../utils/clipboard.js';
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
 * The host's "copy for the issue" controls after a reveal — in the room's
 * sidebar, and in the presenter screen's header, which the SM often has open
 * on their own laptop. Both pages use the same element ids. A
 * card picker (preset to the card picked most) and a copy button. The filled
 * line shows as the button's tooltip and in the toast after copying; the
 * template itself is edited in the options modal, to keep the sidebar calm.
 *
 * `render()` runs on every room-state while a round sits revealed, so the
 * picker keeps the host's choice until the next reveal (`reset()`), and its
 * options are only rebuilt when the deck changes.
 */
export function initQuickActions() {
  const box        = document.getElementById('quick-actions');
  const select     = document.getElementById('qa-value');
  const copyBtn    = document.getElementById('qa-copy-btn');
  const optionsRow = document.getElementById('options-row-qa');
  const current    = document.getElementById('qa-template-current');
  const editBtn    = document.getElementById('qa-edit-btn');
  const editor     = document.getElementById('qa-editor');
  const input      = document.getElementById('qa-template-input');
  const saveBtn    = document.getElementById('qa-template-save');
  const resetBtn   = document.getElementById('qa-template-reset');

  if (!box) return { render() {}, reset() {}, refresh() {}, setHost() {} };

  let deckKey = null;     // the deck the options were built for
  let chosen  = null;     // the host's pick for this reveal; null = not yet

  const line = () => (select.value ? fillQuickActionTemplate(getTemplate(), select.value) : '');

  function updateCopy() {
    const text = line();
    copyBtn.disabled = !text;
    copyBtn.title    = text;
  }

  function showTemplate() {
    if (current) current.textContent = getTemplate();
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
    updateCopy();
  }

  /** A new round: the next reveal gets a fresh suggestion. */
  function reset() {
    chosen = null;
    box.classList.add('hidden');
  }

  /** The template row in the options modal is for the host only. */
  function setHost(isMaster) {
    optionsRow?.classList.toggle('hidden', !isMaster);
    if (!isMaster) closeEditor();
  }

  /** Re-translate the "no estimate" option after a language switch. */
  function refresh() {
    if (select.options[0]) select.options[0].textContent = t('qa-no-value');
  }

  select.addEventListener('change', () => {
    chosen = select.value;
    updateCopy();
  });

  copyBtn.addEventListener('click', () => {
    const text = line();
    if (!text) return;
    copyToClipboard(text, () => toast(`${t('toast-qa-copied')} ${text.replace(/\n/g, ' · ')}`, 'success', 4000));
  });

  function closeEditor() {
    editor.classList.add('hidden');
    editBtn.setAttribute('aria-expanded', 'false');
  }

  editBtn.addEventListener('click', () => {
    if (!editor.classList.contains('hidden')) { closeEditor(); return; }
    input.value = getTemplate();
    editor.classList.remove('hidden');
    editBtn.setAttribute('aria-expanded', 'true');
    input.focus();
  });

  function save() {
    setTemplate(input.value);
    closeEditor();
    showTemplate();
    updateCopy();
    toast(t('toast-qa-template-saved'), 'success');
  }

  saveBtn.addEventListener('click', save);
  input.addEventListener('keydown', (e) => {
    // Enter is a new line: GitLab wants one quick action per line.
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    if (e.key === 'Escape') { e.stopPropagation(); closeEditor(); }
  });
  resetBtn.addEventListener('click', () => {
    input.value = DEFAULT_QUICK_ACTION_TEMPLATE;
    input.focus();
  });

  showTemplate();
  return { render, reset, refresh, setHost };
}

/**
 * Accessible modal helpers: focus management, Tab focus-trap, Escape closing,
 * and a themed async `confirmDialog()` that replaces native `window.confirm()`.
 */

import { t } from './i18n.js';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Return visible, keyboard-focusable elements inside a container.
 * @param {HTMLElement} container
 * @returns {HTMLElement[]}
 */
function getFocusable(container) {
  return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((el) => {
    if (el.closest('.hidden')) return false;
    return el.offsetParent !== null || el === document.activeElement;
  });
}

/**
 * Return the topmost visible modal overlay, if any.
 * @returns {HTMLElement|null}
 */
export function getOpenModal() {
  const open = [...document.querySelectorAll('.modal-overlay:not(.hidden)')];
  return open.length ? open[open.length - 1] : null;
}

/**
 * Open a modal overlay, remembering the element that had focus so closing
 * restores focus to it.
 *
 * @param {HTMLElement|null} modal
 * @param {{ initialFocus?: HTMLElement|null }} [opts]
 */
export function openModal(modal, { initialFocus = null } = {}) {
  if (!modal) return;
  if (modal.classList.contains('hidden')) {
    modal._previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  modal.classList.remove('hidden');
  const target = initialFocus || getFocusable(modal)[0];
  target?.focus();
}

/**
 * Close a modal overlay and restore focus to the trigger that opened it.
 *
 * @param {HTMLElement|null} modal
 */
export function closeModal(modal) {
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  const prev = modal._previousFocus;
  modal._previousFocus = null;
  if (prev && prev.isConnected && typeof prev.focus === 'function') {
    prev.focus();
  }
}

/**
 * Wire global keyboard handling for all modals:
 * - Escape closes the topmost dismissible modal (not `#join-modal`, since
 *   there is no room behind it until a name is entered).
 * - Tab / Shift+Tab wraps focus inside the topmost open modal.
 */
export function initModalA11y() {
  document.addEventListener('keydown', (e) => {
    const modal = getOpenModal();
    if (!modal) return;

    if (e.key === 'Escape') {
      if (modal.id === 'join-modal') return;
      if (typeof modal._onCancel === 'function') {
        modal._onCancel();
      } else {
        closeModal(modal);
      }
      return;
    }

    if (e.key !== 'Tab') return;
    const focusable = getFocusable(modal);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last  = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !modal.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !modal.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  });
}

// ── Themed confirm dialog ─────────────────────────────────────────────────────
let confirmModalEl = null;
let pendingResolve = null;

function ensureConfirmModal() {
  if (confirmModalEl) return confirmModalEl;

  const overlay = document.createElement('div');
  overlay.id = 'confirm-modal';
  overlay.className = 'modal-overlay hidden';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'confirm-modal-title');
  overlay.setAttribute('aria-describedby', 'confirm-modal-message');

  const box = document.createElement('div');
  box.className = 'modal-box';
  box.style.maxWidth = '400px';

  const title = document.createElement('h2');
  title.className = 'modal-title';
  title.id = 'confirm-modal-title';

  const message = document.createElement('p');
  message.className = 'modal-subtitle';
  message.id = 'confirm-modal-message';

  const actions = document.createElement('div');
  actions.className = 'modal-actions';

  const okBtn = document.createElement('button');
  okBtn.className = 'btn btn-primary';
  okBtn.id = 'confirm-modal-ok';
  okBtn.style.flex = '1';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn btn-secondary';
  cancelBtn.id = 'confirm-modal-cancel';

  actions.append(okBtn, cancelBtn);
  box.append(title, message, actions);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const settle = (value) => {
    const resolve = pendingResolve;
    pendingResolve = null;
    closeModal(overlay);
    resolve?.(value);
  };

  okBtn.addEventListener('click', () => settle(true));
  cancelBtn.addEventListener('click', () => settle(false));
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) settle(false);
  });
  overlay._onCancel = () => settle(false);

  confirmModalEl = overlay;
  return overlay;
}

/**
 * Show a themed confirmation dialog matching the active app theme.
 * Replaces blocking native `window.confirm()` dialogs.
 *
 * @param {string} message
 * @param {{ title?: string, confirmText?: string, cancelText?: string, danger?: boolean }} [opts]
 * @returns {Promise<boolean>}
 */
export function confirmDialog(message, opts = {}) {
  const overlay = ensureConfirmModal();

  // If another confirm was somehow open, cancel it cleanly first.
  if (pendingResolve) {
    const prev = pendingResolve;
    pendingResolve = null;
    prev(false);
  }

  const titleEl   = overlay.querySelector('#confirm-modal-title');
  const messageEl = overlay.querySelector('#confirm-modal-message');
  const okBtn     = overlay.querySelector('#confirm-modal-ok');
  const cancelBtn = overlay.querySelector('#confirm-modal-cancel');

  titleEl.textContent   = opts.title       || t('confirm-modal-title');
  messageEl.textContent = message;
  okBtn.textContent     = opts.confirmText || t('confirm-modal-ok');
  cancelBtn.textContent = opts.cancelText  || t('confirm-modal-cancel');
  okBtn.className       = opts.danger ? 'btn btn-danger' : 'btn btn-primary';

  return new Promise((resolve) => {
    pendingResolve = resolve;
    openModal(overlay, { initialFocus: okBtn });
  });
}

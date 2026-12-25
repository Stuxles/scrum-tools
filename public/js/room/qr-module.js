/** The room's QR code: in the host's sidebar and in the share modal. */

import { toast }           from '../utils/toast.js';
import { copyToClipboard } from '../utils/clipboard.js';
import { t }               from '../utils/i18n.js';
import { openModal, closeModal } from '../utils/modal.js';

/**
 * Fetch the room's QR code, drawn in the colours of the current theme.
 * @param {string} roomId
 * @returns {Promise<{ qr?: string, url?: string }>}
 */
export async function fetchQr(roomId) {
  const baseUrl = encodeURIComponent(window.location.origin);
  const theme   = document.documentElement.getAttribute('data-theme') || 'dark';
  const res     = await fetch(`/api/rooms/${roomId}/qr?baseUrl=${baseUrl}&theme=${theme}`);
  return res.json();
}

/**
 * Wire the QR code in the host's sidebar and the share modal.
 * @param {string} roomId
 * @returns {{ loadQR: () => Promise<void> }}
 */
export function initQrModule(roomId) {
  const smQrImg         = document.getElementById('sm-qr-img');
  const smQrPlaceholder = document.getElementById('qr-placeholder');
  const smQrUrl         = document.getElementById('sm-qr-url');
  const smCopyLinkBtn   = document.getElementById('sm-copy-link-btn');
  const qrModal         = document.getElementById('qr-modal');
  const qrModalImg      = document.getElementById('qr-modal-img');
  const qrModalUrl      = document.getElementById('qr-modal-url');
  const qrCopyBtn       = document.getElementById('qr-copy-btn');
  const qrCloseBtn      = document.getElementById('qr-close-btn');
  const headerQrBtn     = document.getElementById('header-qr-btn');
  const mobileQrBtn     = document.getElementById('mobile-qr-btn');

  let qrUrl = null;

  // ── Load QR from server ───────────────────────────────────────────────────
  async function loadQR() {
    try {
      const data = await fetchQr(roomId);
      qrUrl = data.url;

      smQrImg.src = data.qr;
      smQrImg.classList.remove('hidden');
      smQrPlaceholder.classList.add('hidden');
      smQrUrl.textContent = data.url;
    } catch {
      smQrPlaceholder.textContent = t('qr-not-available');
    }
  }

  // ── Share modal ───────────────────────────────────────────────────────────
  function openQrModal() {
    if (!qrUrl) { toast(t('toast-qr-loading'), 'info'); return; }
    qrModalImg.src       = smQrImg.src;
    qrModalUrl.textContent = qrUrl;
    openModal(qrModal, { initialFocus: qrCopyBtn });
  }

  const closeQrModal = () => closeModal(qrModal);

  function toggleQrModal() {
    if (qrModal.classList.contains('hidden')) {
      openQrModal();
    } else {
      closeQrModal();
    }
  }

  headerQrBtn.addEventListener('click', openQrModal);
  mobileQrBtn.addEventListener('click', openQrModal);
  smQrImg.addEventListener('click',     toggleQrModal);
  qrModalImg.addEventListener('click',  closeQrModal);
  qrCloseBtn.addEventListener('click',  closeQrModal);
  qrModal.addEventListener('click', e => { if (e.target === qrModal) closeQrModal(); });

  // ── Copy link ─────────────────────────────────────────────────────────────
  function copyLink() {
    if (!qrUrl) { toast(t('toast-link-not-ready'), 'error'); return; }
    copyToClipboard(
      qrUrl,
      () => toast(t('toast-link-copied'), 'success'),
    );
  }

  smCopyLinkBtn.addEventListener('click', copyLink);
  qrCopyBtn.addEventListener('click',    copyLink);

  return { loadQR };
}

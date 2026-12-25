import { t } from './i18n.js';

/**
 * Copy text to clipboard. Prefers the modern Clipboard API and falls back
 * to a hidden textarea (then a prompt) for insecure HTTP contexts like LAN IPs.
 *
 * @param {string}   text
 * @param {Function} onSuccess  Called with no args on success.
 * @param {Function} onFallback Called with no args when prompt is shown.
 */
export async function copyToClipboard(text, onSuccess, onFallback) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      onSuccess?.();
      return;
    }
    throw new Error('Fallback');
  } catch {
    const ta = document.createElement('textarea');
    ta.value           = text;
    ta.style.position  = 'fixed';
    ta.style.left      = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onSuccess?.();
    } catch {
      prompt(t('prompt-copy-manual') || 'Kopieer handmatig:', text);
      onFallback?.();
    }
    ta.remove();
  }
}

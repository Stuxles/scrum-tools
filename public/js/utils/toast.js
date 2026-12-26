/**
 * Toast notification system.
 * Appends a self-removing toast to #toast-container.
 *
 * @param {string} msg
 * @param {'info'|'success'|'error'} [type='info']
 * @param {number} [duration=3000]
 * @param {{ label: string, onClick: () => void }} [action]  A button that also closes the toast.
 * @returns {HTMLElement|undefined}
 */
import { translateServerMsg } from './i18n.js';

export function toast(msg, type = 'info', duration = 3000, action) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className   = `toast toast-${type}`;
  el.textContent = translateServerMsg(msg);
  el.style.setProperty('--toast-life', `${duration}ms`);
  if (action) {
    const btn = document.createElement('button');
    btn.className   = 'btn btn-secondary btn-sm';
    btn.textContent = action.label;
    btn.addEventListener('click', () => { el.remove(); action.onClick(); });
    el.append(btn);
  }
  container.appendChild(el);
  setTimeout(() => el.remove(), duration);
  return el;
}

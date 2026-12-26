/** Getting into the room: the join modal, the skip-the-modal link, and rejoining after a drop. */

import { applyRoomTheme } from '../theme.js';
import { t }              from '../utils/i18n.js';
import {
  getSavedName, saveName, getSessionToken, getSpectatorPref, setSpectatorPref,
} from '../utils/preferences.js';
import { toast }          from '../utils/toast.js';
import { showFieldError } from '../utils/fieldError.js';
import { closeModal }     from '../utils/modal.js';

/**
 * @param {import('socket.io-client').Socket} socket
 * @param {string} roomId
 * @returns {{ rejoin: () => void, showClosed: () => void }}
 */
export function initJoinFlow(socket, roomId) {
  const roomLabel    = document.getElementById('join-modal-room');
  const nameInput    = document.getElementById('modal-name');
  const spectatorChk = document.getElementById('modal-spectator-chk');
  const joinBtn      = document.getElementById('modal-join-btn');

  function emitJoin(name, isSpectator) {
    socket.emit('join-room', { roomId, name, isSpectator, sessionToken: getSessionToken(roomId) });
  }

  function join(rawName, isSpectator) {
    const name = rawName.trim();
    if (!name) { showFieldError(nameInput, t('toast-enter-name')); return; }
    saveName(name);
    setSpectatorPref(roomId, isSpectator);
    emitJoin(name, isSpectator);
  }

  const submit = () => join(nameInput.value, spectatorChk.checked);

  /** Take the seat back over a new connection, without asking anything again. */
  function rejoin() {
    emitJoin(getSavedName() || t('name-anonymous'), getSpectatorPref(roomId));
  }

  /** An old link or QR code, or the server restarted: say so instead of asking for a name. */
  function showClosed() {
    const title = document.getElementById('join-modal-title');
    title.dataset.i18n     = 'presenter-closed';
    roomLabel.dataset.i18n = 'join-closed-sub';
    title.textContent      = t('presenter-closed');
    roomLabel.textContent  = t('join-closed-sub');
    document.getElementById('join-modal-field').classList.add('hidden');
    joinBtn.classList.add('hidden');
    const backBtn = document.getElementById('modal-back-btn');
    backBtn.classList.replace('btn-secondary', 'btn-primary');
    document.getElementById('room-ui').classList.add('hidden');
    document.querySelectorAll('.modal-overlay').forEach(closeModal);
    document.getElementById('join-modal').classList.remove('hidden');
    backBtn.focus();
  }

  // `?autojoin=1` comes from the start page, by creating a room to play on this
  // device or by joining with a code: the name was asked there. It is in the URL
  // and not stored, so it cannot skip the modal on a later visit.
  const wantsAutoJoin = new URLSearchParams(window.location.search).get('autojoin') === '1';

  fetch(`/api/rooms/${roomId}`)
    .then(async (r) => {
      if (r.status === 404) { showClosed(); return; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      applyRoomTheme(data.theme, roomId);
      roomLabel.textContent = data.name || roomId;
      spectatorChk.checked  = getSpectatorPref(roomId);
      nameInput.value       = getSavedName();

      if (wantsAutoJoin && getSavedName()) {
        join(getSavedName(), spectatorChk.checked);
        return;
      }
      // With a known name one tap is enough. Focusing the field would open the
      // keyboard over the button on a phone.
      (nameInput.value ? joinBtn : nameInput).focus();
    })
    .catch(() => {
      toast(t('toast-server-offline'), 'error');
      nameInput.value = getSavedName();
    });

  joinBtn.addEventListener('click', submit);
  nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });

  return { rejoin, showClosed };
}

/** Getting into the room: the join modal, the skip-the-modal link, and rejoining after a drop. */

import { applyRoomTheme } from '../theme.js';
import { t }              from '../utils/i18n.js';
import {
  getSavedName, saveName, getSessionToken, getSpectatorPref, setSpectatorPref,
} from '../utils/preferences.js';
import { toast }          from '../utils/toast.js';

/**
 * @param {import('socket.io-client').Socket} socket
 * @param {string} roomId
 * @returns {{ rejoin: () => void }}
 */
export function initJoinFlow(socket, roomId) {
  const roomLabel    = document.getElementById('join-modal-room');
  const nameInput    = document.getElementById('modal-name');
  const spectatorChk = document.getElementById('modal-spectator-chk');

  function emitJoin(name, isSpectator) {
    socket.emit('join-room', { roomId, name, isSpectator, sessionToken: getSessionToken(roomId) });
  }

  function join(rawName, isSpectator) {
    const name = rawName.trim();
    if (!name) { toast(t('toast-enter-name'), 'error'); nameInput.focus(); return; }
    saveName(name);
    setSpectatorPref(roomId, isSpectator);
    emitJoin(name, isSpectator);
  }

  const submit = () => join(nameInput.value, spectatorChk.checked);

  /** Take the seat back over a new connection, without asking anything again. */
  function rejoin() {
    emitJoin(getSavedName() || 'Anoniem', getSpectatorPref(roomId));
  }

  // `?autojoin=1` comes from creating a room to play on this device: the name
  // was asked there. In the URL rather than stored, so it cannot go stale and
  // skip the modal on a later visit.
  const wantsAutoJoin = new URLSearchParams(window.location.search).get('autojoin') === '1';

  fetch(`/api/rooms/${roomId}`)
    .then(r => r.json())
    .then(data => {
      if (!data.exists) {
        toast(t('toast-room-not-found', { id: roomId }), 'error');
        setTimeout(() => { window.location.href = '/'; }, 2500);
        return;
      }
      applyRoomTheme(data.theme, roomId);
      roomLabel.textContent = `📍 ${data.name || roomId}`;
      spectatorChk.checked  = getSpectatorPref(roomId);
      nameInput.value       = getSavedName();

      if (wantsAutoJoin && getSavedName()) {
        join(getSavedName(), false);
        return;
      }
      nameInput.focus();
    })
    .catch(() => {
      nameInput.value = getSavedName();
    });

  document.getElementById('modal-join-btn').addEventListener('click', submit);
  nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });

  return { rejoin };
}

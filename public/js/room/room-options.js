/** The options modal of the room page: your name, your role, claiming the host role, leaving. */

import { t }     from '../utils/i18n.js';
import { openModal, closeModal, confirmDialog } from '../utils/modal.js';
import { getSavedName, saveName, setSpectatorPref } from '../utils/preferences.js';
import { toast } from '../utils/toast.js';
import { showFieldError } from '../utils/fieldError.js';

/**
 * @param {object} opts
 * @param {import('socket.io-client').Socket} opts.socket
 * @param {string}            opts.roomId
 * @param {() => object|null} opts.getRoom
 * @returns {{ render: (me: object|undefined, isMaster: boolean) => void }}
 */
export function initRoomOptions({ socket, roomId, getRoom }) {
  const optionsModal = document.getElementById('options-modal');
  const currentName  = document.getElementById('options-current-name');
  const currentRole  = document.getElementById('options-current-role');
  const spectatorRow = document.getElementById('options-row-spectator');
  const roleBtn      = document.getElementById('options-role-btn');
  const roleText     = document.getElementById('options-role-text');
  const roleIcon     = document.getElementById('options-role-icon');
  const claimRow     = document.getElementById('options-row-claim-sm');
  const claimBtn     = document.getElementById('btn-claim-sm');
  const claimSub     = document.getElementById('claim-sm-sub');
  const claimText    = document.getElementById('claim-sm-text');

  document.getElementById('header-options-btn').addEventListener('click', () => openModal(optionsModal));
  document.getElementById('options-close-btn').addEventListener('click', () => closeModal(optionsModal));
  optionsModal.addEventListener('click', e => { if (e.target === optionsModal) closeModal(optionsModal); });

  initNameModal({ socket, getRoom, optionsModal });

  /** @param {boolean} [wanted] Left out: switch to the other role. */
  function toggleSpectator(wanted) {
    const room = getRoom();
    if (!room) return;
    const me          = room.participants.find(p => p.id === socket.id);
    const isSpectator = wanted ?? !me?.isSpectator;
    setSpectatorPref(roomId, isSpectator);
    socket.emit('toggle-spectator', { roomId: room.id, isSpectator });
    toast(isSpectator ? t('toast-spectator-on') : t('toast-spectator-off'), 'info');
  }

  roleBtn.addEventListener('click', () => toggleSpectator());
  document.getElementById('btn-switch-to-voter').addEventListener('click', () => toggleSpectator(false));

  document.getElementById('header-leave-btn').addEventListener('click', async () => {
    if (!await confirmDialog(t('confirm-leave-room'), { title: t('confirm-leave-title'), confirmText: t('confirm-leave-ok'), danger: true })) return;
    socket.disconnect();
    window.location.href = '/';
  });

  claimBtn.addEventListener('click', async () => {
    if (!getRoom()) return;
    if (!await confirmDialog(t('confirm-claim-sm'), { title: t('confirm-claim-title'), confirmText: claimText.textContent })) return;
    closeModal(optionsModal);
    socket.emit('claim-master', { roomId: getRoom().id });
  });

  function render(me, isMaster) {
    if (me) currentName.textContent = me.name;

    // Everyone gets the role switch, the host included: sitting out is the only way not to vote.
    const isSpectator = Boolean(me?.isSpectator);
    roleBtn.classList.remove('hidden');
    spectatorRow.classList.remove('hidden');
    currentRole.textContent = t(isSpectator ? 'role-spectator' : 'role-voter');
    // The button says what it does, the line next to it what you are now.
    roleText.textContent    = t(isSpectator ? 'btn-switch-to-voter' : 'btn-switch-to-spectator');
    roleIcon.setAttribute('href', `/icons.svg#${isSpectator ? 'vote' : 'eye'}`);

    claimBtn.classList.toggle('hidden', isMaster);
    claimRow.classList.toggle('hidden', isMaster);
    // "Take over" only makes sense when there is somebody to take over from.
    const isTaken = Boolean(getRoom()?.masterId);
    claimSub.dataset.i18n  = isTaken ? 'options-sub-claim' : 'options-sub-claim-free';
    claimText.dataset.i18n = isTaken ? 'claim-sm-btn-text' : 'claim-sm-btn-free';
    claimSub.textContent   = t(claimSub.dataset.i18n);
    claimText.textContent  = t(claimText.dataset.i18n);
  }

  return { render };
}

function initNameModal({ socket, getRoom, optionsModal }) {
  const modal = document.getElementById('name-modal');
  const input = document.getElementById('name-modal-input');

  function open() {
    closeModal(optionsModal);
    input.value = getSavedName();
    openModal(modal, { initialFocus: input });
    input.select();
  }

  function save() {
    const name = input.value.trim();
    if (!name) { showFieldError(input, t('toast-name-empty')); return; }
    saveName(name);
    const room = getRoom();
    if (room) socket.emit('update-name', { roomId: room.id, name });
    closeModal(modal);
    toast(t('toast-name-updated'), 'success');
  }

  document.getElementById('header-name-btn').addEventListener('click', open);
  document.getElementById('name-modal-save').addEventListener('click', save);
  document.getElementById('name-modal-cancel').addEventListener('click', () => closeModal(modal));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(modal); });
}

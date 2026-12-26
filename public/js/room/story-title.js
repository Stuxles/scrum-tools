/** The story title above the cards: the host edits it, everyone else reads it. */

import { t }     from '../utils/i18n.js';
import { toast } from '../utils/toast.js';

/**
 * @param {{ socket: import('socket.io-client').Socket, getRoom: () => object|null }} opts
 * @returns {{ render: (room: object, isMaster: boolean) => void }}
 */
export function initStoryTitle({ socket, getRoom }) {
  const banner   = document.getElementById('story-banner');
  const editor   = document.getElementById('story-banner-editor');
  const display  = document.getElementById('story-title-display');
  const input    = document.getElementById('story-title-input');
  const saveBtn  = document.getElementById('story-btn-save');
  const clearBtn = document.getElementById('story-btn-clear');
  const phone    = document.getElementById('phone-story');

  let unsaved = null; // sent, but not yet seen in a room-state

  function send(storyTitle) {
    const room = getRoom();
    if (!room) return;
    if (!socket.connected) { toast(t('toast-disconnect'), 'error'); return; }
    unsaved = storyTitle;
    socket.emit('update-story-title', { roomId: room.id, storyTitle });
  }

  const save  = () => send(input.value.trim());
  const clear = () => send('');

  saveBtn.addEventListener('click', save);
  clearBtn.addEventListener('click', clear);
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    save();
    input.blur();
  });

  function render(room, isMaster) {
    const title = (room.storyTitle || '').trim();
    if (unsaved === title) {
      toast(t(title ? 'story-saved' : 'story-cleared'), 'success');
      unsaved = null;
    }

    phone.textContent = title;
    phone.classList.toggle('hidden', !title);

    banner.classList.remove('hidden');
    editor.classList.toggle('hidden', !isMaster);
    display.classList.toggle('hidden', isMaster);
    display.textContent = title || t('story-empty');
    display.classList.toggle('has-title', Boolean(title));
    // Leave the field alone while the host is typing in it.
    if (document.activeElement !== input) input.value = title;
  }

  return { render };
}

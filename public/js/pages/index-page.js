/**
 * Index page logic — create-room and join-room forms.
 *
 * @param {import('socket.io-client').Socket} socket
 * @param {string} urlRoomId  Pre-filled room code from URL (may be empty).
 */

import { toast }                    from '../utils/toast.js';
import { getSavedName, saveName }   from '../utils/preferences.js';
import { t }                        from '../utils/i18n.js';
import { roomThemeKey }             from '../theme.js';
import { parseCardList, MIN_CUSTOM_CARDS } from '../utils/customDeck.js';

export function initIndexPage(socket, urlRoomId) {
  const joinName       = document.getElementById('join-name');
  const roomNameInput  = document.getElementById('room-name');
  const createName     = document.getElementById('create-name');
  const createNameField = document.getElementById('create-name-field');
  const modeHere       = document.getElementById('mode-here');
  const deckTypeSelect = document.getElementById('deck-type');
  const customField    = document.getElementById('custom-cards-field');
  const customCards    = document.getElementById('custom-cards');
  const createBtn      = document.getElementById('create-room-btn');
  const joinCodeInput  = document.getElementById('join-code');
  const joinBtn        = document.getElementById('join-room-btn');
  const presentCode    = document.getElementById('present-code');
  const presentBtn     = document.getElementById('present-room-btn');
  const createTab      = document.getElementById('create-tab');
  const joinTab        = document.getElementById('join-tab');
  const presentTab     = document.getElementById('present-tab');
  const createPanel    = document.getElementById('create-panel');
  const joinPanel      = document.getElementById('join-panel');
  const presentPanel   = document.getElementById('present-panel');

  const saved = getSavedName();
  if (saved) { joinName.value = saved; createName.value = saved; }

  // A name is only needed when the creator is taking a seat on this device;
  // a presenter screen has no name.
  function renderCreateMode() {
    createNameField.classList.toggle('hidden', !modeHere.checked);
  }
  document.querySelectorAll('input[name="create-mode"]')
    .forEach(radio => radio.addEventListener('change', renderCreateMode));
  renderCreateMode();

  // ── Tabs ──────────────────────────────────────────────────────────────────
  const TABS = {
    create:  { tab: createTab,  panel: createPanel },
    join:    { tab: joinTab,    panel: joinPanel },
    present: { tab: presentTab, panel: presentPanel },
  };

  function switchTab(name) {
    for (const [key, { tab, panel }] of Object.entries(TABS)) {
      const active = key === name;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      panel.classList.toggle('hidden', !active);
    }
  }
  for (const [name, { tab }] of Object.entries(TABS)) {
    tab.addEventListener('click', () => switchTab(name));
  }

  // Pre-fill join tab when room code is in URL
  if (urlRoomId) {
    if (joinCodeInput) joinCodeInput.value = urlRoomId;
    switchTab('join');
    joinName.focus();
  }

  // ── Custom deck field toggle ───────────────────────────────────────────────
  deckTypeSelect.addEventListener('change', () => {
    customField.classList.toggle('hidden', deckTypeSelect.value !== 'custom');
  });

  // ── Create room ───────────────────────────────────────────────────────────
  // Where the creator lands after `room-created`, decided at submit time.
  let createMode      = 'elsewhere';
  let pendingConnect  = null;
  let createTimeoutId = null;

  function clearPendingCreate() {
    if (createTimeoutId) { clearTimeout(createTimeoutId); createTimeoutId = null; }
    if (pendingConnect)  { socket.off('connect', pendingConnect); pendingConnect = null; }
  }

  function doCreate() {
    if (createBtn.disabled) return; // Enter bypasses the disabled button
    const deckType = deckTypeSelect.value;
    const roomName = roomNameInput.value.trim();

    if (!roomName) { toast(t('toast-enter-room-name'), 'error'); roomNameInput.focus(); return; }

    const seatMeHere = modeHere.checked;
    if (seatMeHere && !createName.value.trim()) {
      toast(t('toast-enter-name'), 'error');
      createName.focus();
      return;
    }

    let custom = [];
    if (deckType === 'custom') {
      custom = parseCardList(customCards.value);
      if (custom.length < MIN_CUSTOM_CARDS) {
        toast(t('toast-min-cards'), 'error');
        customCards.focus();
        return;
      }
    }

    clearPendingCreate();
    createBtn.disabled    = true;
    createBtn.textContent = t('btn-creating');
    // Remembered here so the room page can seat you without asking again.
    if (seatMeHere) saveName(createName.value.trim());
    createMode = seatMeHere ? 'here' : 'elsewhere';

    // The socket is created with autoConnect:false on this page (see main.js),
    // so open it here and send once it is actually up. Emitting straight away
    // would rely on socket.io's internal buffering; waiting for `connect` is
    // explicit and cannot silently drop the packet.
    // The creator's look becomes the room's, until a presenter screen
    // attaches with its own.
    const theme   = document.documentElement.getAttribute('data-theme') || 'dark';
    const payload = { deckType, customCards: custom, roomName, theme };
    if (socket.connected) {
      socket.emit('create-room', payload);
    } else {
      pendingConnect = () => {
        pendingConnect = null;
        socket.emit('create-room', payload);
      };
      socket.once('connect', pendingConnect);
      socket.connect();
    }

    createTimeoutId = setTimeout(() => {
      createTimeoutId = null;
      if (createBtn.disabled) {
        clearPendingCreate();
        if (!socket.connected) socket.disconnect();
        createBtn.disabled    = false;
        createBtn.textContent = t('btn-create');
        toast(t('toast-server-offline'), 'error');
      }
    }, 10_000);
  }

  createBtn.addEventListener('click', doCreate);
  roomNameInput.addEventListener('keydown', e => { if (e.key === 'Enter') doCreate(); });
  createName.addEventListener('keydown',    e => { if (e.key === 'Enter') doCreate(); });
  customCards.addEventListener('keydown',   e => { if (e.key === 'Enter') doCreate(); });

  // ── Join room ─────────────────────────────────────────────────────────────
  function doJoin() {
    const name = joinName.value.trim();
    const code = joinCodeInput.value.trim().toUpperCase();

    if (!name) { toast(t('toast-enter-name'), 'error'); joinName.focus();      return; }
    if (!code) { toast(t('toast-enter-code'), 'error'); joinCodeInput.focus(); return; }

    saveName(name);
    joinBtn.disabled    = true;
    joinBtn.textContent = t('btn-continuing');
    window.location.href = `/room.html?id=${encodeURIComponent(code)}`;
  }

  joinBtn.addEventListener('click', doJoin);
  joinCodeInput.addEventListener('keydown', e => { if (e.key === 'Enter') doJoin(); });
  joinName.addEventListener('keydown',      e => { if (e.key === 'Enter') doJoin(); });
  joinCodeInput.addEventListener('input',   () => { joinCodeInput.value = joinCodeInput.value.toUpperCase(); });

  // ── Present an existing room ──────────────────────────────────────────────
  async function doPresent() {
    const code = presentCode.value.trim().toUpperCase();
    if (!code) { toast(t('toast-enter-code'), 'error'); presentCode.focus(); return; }

    presentBtn.disabled    = true;
    presentBtn.textContent = t('btn-continuing');

    // Check the room exists before navigating, so a typo is caught here rather
    // than on a presenter screen someone already pointed at a projector.
    try {
      const res  = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!data.exists) throw new Error('not found');
      window.location.href = `/presenter.html?id=${encodeURIComponent(code)}`;
    } catch {
      toast(t('toast-room-not-found', { id: code }), 'error');
      presentBtn.disabled    = false;
      presentBtn.textContent = t('btn-present');
      presentCode.focus();
    }
  }

  presentBtn.addEventListener('click', doPresent);
  presentCode.addEventListener('keydown', e => { if (e.key === 'Enter') doPresent(); });
  presentCode.addEventListener('input',   () => { presentCode.value = presentCode.value.toUpperCase(); });

  // ── Socket events ─────────────────────────────────────────────────────────
  // Two ways out, chosen on the form. Voting elsewhere makes this screen a
  // presenter display; voting here seats you straight away, so the room page
  // is told to skip the join modal — it already has your name.
  socket.on('room-created', ({ roomId }) => {
    clearPendingCreate();
    // So the next page paints the room's theme straight away.
    try {
      sessionStorage.setItem(roomThemeKey(roomId), document.documentElement.getAttribute('data-theme') || 'dark');
    } catch { /* private mode */ }
    window.location.href = createMode === 'here'
      ? `/room.html?id=${roomId}&autojoin=1`
      : `/presenter.html?id=${roomId}`;
  });

  socket.on('error', ({ message }) => {
    clearPendingCreate();
    toast(message, 'error');
    createBtn.disabled    = false;
    createBtn.textContent = t('btn-create');
    joinBtn.disabled      = false;
    joinBtn.textContent   = t('btn-join');
  });
}

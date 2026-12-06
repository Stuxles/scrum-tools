/**
 * Theme picker.
 *
 * Themes come in groups. Dark and light are one look — the original glass
 * design — in two variants, so they form one group ("Classic") and the
 * pickers show them that way. Flow is a group of two the same way: light
 * ('flow') and dark ('flow-dark'). The other themes are a group of one.
 *
 * There used to be a coral variant of Classic. The Flow theme replaces it, so a stored 'coral' reads as
 * 'flow' (LEGACY_THEMES below and in each page-head bootstrap).
 * What is stored and what lands on <html data-theme> is still the single
 * theme name, so existing stored choices keep working.
 *
 * Two values are in play. The *choice* is what the user picked and what
 * localStorage keeps: one of the themes, or 'random'. The *theme* is what is
 * actually on <html data-theme> — for 'random' that is a theme rolled once
 * per browser session and kept in sessionStorage, so it holds still while
 * you move between pages and changes the next time you open the app.
 *
 * The inline bootstrap in each page head does the same resolution before
 * first paint, with its own copies of ORDER and RANDOM_POOL (a module would
 * load too late and flash the default). tests/theme.test.js keeps those
 * copies in step.
 *
 * A room has a theme too: the presenter screen's (or, without a screen, the
 * host's), carried in the room state. A device that never picked a theme by
 * hand follows it on the room page; one that did keeps its own. See
 * applyRoomTheme and the set-room-theme socket event.
 *
 * Exposes a callback hook so QR code can reload when theme changes.
 */

import { t } from './utils/i18n.js';

/** The theme groups, in the order the pickers list them. The first theme of
    the first group is the default: it is what `normalizeTheme` falls back to
    and what the inline bootstrap in each page head applies when nothing is
    stored. Changing the order changes the default — keep them in step. */
export const GROUPS = [
  ['dark', 'light'],
  ['flow', 'flow-dark'],
  ['table'],
  ['paper'],
  ['blueprint'],
];
export const ORDER = GROUPS.flat();
export const RANDOM = 'random';

/** What Random can land on: one theme per group. Random picks a look, not an
    accent, so the classic group always comes up as dark. */
export const RANDOM_POOL = ['dark', 'flow', 'table', 'paper', 'blueprint'];

/** Themes that were removed, and what a stored choice of one reads as. */
export const LEGACY_THEMES = { coral: 'flow' };

const THEMES = {
  // `short` is the variant's name inside its group's picker (Light, Dark);
  // `label` is the full name, used where the theme stands alone.
  flow:        { label: 'theme-flow',      sub: 'theme-mode-flow',      short: 'theme-light' },
  'flow-dark': { label: 'theme-flow-dark', sub: 'theme-mode-flow-dark', short: 'theme-dark' },
  dark:  { label: 'theme-dark',  sub: 'theme-mode-dark'  },
  light: { label: 'theme-light', sub: 'theme-mode-light' },
  // These live in themes.css rather than style.css.
  table:     { label: 'theme-table',     sub: 'theme-mode-table'     },
  paper:     { label: 'theme-paper',     sub: 'theme-mode-paper'     },
  blueprint: { label: 'theme-blueprint', sub: 'theme-mode-blueprint' },
  [RANDOM]:  { label: 'theme-random',    sub: 'theme-mode-random'    },
};
/** Display name of a group of more than one theme, by its first theme. */
const GROUP_LABEL = { dark: 'theme-classic', flow: 'theme-flow' };

const CHOICE_KEY = 'scrumpoker_theme';
const LEGACY_CHOICE_KEY = 'stuxpoker_theme';
const ROLL_KEY = 'scrumpoker_random_theme';
/** sessionStorage: the theme picked on the start or presenter screen. That is
    a pick for a room, not for you, so it never reaches CHOICE_KEY. */
const PREVIEW_KEY = 'scrumpoker_preview_theme';

/** Does the picker on this page set your own theme? Only on the room page.
    On the start screen it picks the next room's look, and on the presenter
    screen the current room's; browsing the tiles must not pin you to one. */
let _personal = true;

/** The stored theme is user-writable, so anything unknown reads as the first.
    Tested against ORDER, not THEMES: `THEMES['constructor']` is truthy. */
export function normalizeTheme(mode) {
  if (Object.hasOwn(LEGACY_THEMES, mode)) mode = LEGACY_THEMES[mode];
  return ORDER.includes(mode) ? mode : ORDER[0];
}

/** Like normalizeTheme, but 'random' is a valid choice too. */
export function normalizeChoice(choice) {
  return choice === RANDOM ? RANDOM : normalizeTheme(choice);
}

export function groupOf(theme) {
  return GROUPS.find((group) => group.includes(theme)) ?? GROUPS[0];
}

/**
 * Rolls a theme for 'random' from RANDOM_POOL. Skips the group of `avoid`
 * (the theme on screen), so choosing Random always visibly changes the look.
 *
 * @param {string} [avoid]
 * @param {() => number} [rand] Math.random, injectable for tests.
 */
export function rollTheme(avoid, rand = Math.random) {
  const skip = groupOf(avoid);
  const pool = RANDOM_POOL.filter((name) => !avoid || !skip.includes(name));
  return pool[Math.floor(rand() * pool.length)] ?? RANDOM_POOL[0];
}

function storedChoice() {
  return normalizeChoice(localStorage.getItem(CHOICE_KEY) || localStorage.getItem(LEGACY_CHOICE_KEY));
}

function currentTheme() {
  return normalizeTheme(document.documentElement.getAttribute('data-theme'));
}

/** @type {Function|null} */
let _onThemeChange = null;

/** @param {Function} cb  Called with the new theme string. */
export function onThemeChange(cb) {
  _onThemeChange = cb;
}

/** Put a theme on <html data-theme> and tell whoever listens. */
function showTheme(theme) {
  if (theme === currentTheme()) return;
  document.documentElement.setAttribute('data-theme', theme);
  _onThemeChange?.(theme);
  // A theme can carry its own wording (see t() in i18n.js), so the texts
  // on screen are redone too.
  window.dispatchEvent(new CustomEvent('theme-changed', { detail: theme }));
}

function applyChoice(choice) {
  choice = normalizeChoice(choice);
  let theme = choice;
  if (choice === RANDOM) {
    theme = rollTheme(currentTheme());
    sessionStorage.setItem(ROLL_KEY, theme);
  }
  if (_personal) localStorage.setItem(CHOICE_KEY, choice);
  else sessionStorage.setItem(PREVIEW_KEY, choice);
  showTheme(theme);
  // Only a pick by hand, never a room's default arriving: the presenter
  // screen and a lone host pass this on as the room's theme.
  window.dispatchEvent(new CustomEvent('theme-picked', { detail: theme }));
}

/** Has this device ever picked a theme by hand? Until it has, it follows the
    room's. Nothing writes the key except a pick in the picker. */
export function hasOwnChoice() {
  return Boolean(localStorage.getItem(CHOICE_KEY) || localStorage.getItem(LEGACY_CHOICE_KEY));
}

/** sessionStorage key under which the room page remembers a room's theme, so
    the bootstrap in room.html can paint it on a reload without a flash. */
export const roomThemeKey = (roomId) => `scrumpoker_room_theme_${roomId}`;

/**
 * Follow the room's theme — the one on the presenter screen — unless this
 * device picked its own. Nothing is stored in localStorage, so the next room
 * gets its own look again, and picking in the picker still wins for good.
 *
 * @param {string} theme
 * @param {string} roomId
 */
export function applyRoomTheme(theme, roomId) {
  if (!ORDER.includes(theme)) return;
  const known = _room?.theme === theme;
  _room = { theme, roomId };
  // Known even with a pick of your own, so the picker can offer to follow it.
  if (!known) window.dispatchEvent(new CustomEvent('room-theme-known', { detail: theme }));
  if (hasOwnChoice()) return;
  try { sessionStorage.setItem(roomThemeKey(roomId), theme); } catch { /* private mode */ }
  showTheme(theme);
}

/**
 * The presenter screen *is* the room's look, so it wears the room's theme
 * whatever this browser picked for itself.
 *
 * @param {string} theme
 * @param {string} roomId
 */
export function wearRoomTheme(theme, roomId) {
  if (!ORDER.includes(theme)) return;
  try { sessionStorage.setItem(roomThemeKey(roomId), theme); } catch { /* private mode */ }
  showTheme(theme);
}

/** The picker value for "follow the room", offered only on a room page once
    the room's theme is known. Never stored: picking it clears your own. */
export const FOLLOW_ROOM = 'room';

/** @type {{ theme: string, roomId: string } | null} */
let _room = null;

/** Drop your own pick and go back to the room's theme. */
function followRoom() {
  if (!_room) return;
  localStorage.removeItem(CHOICE_KEY);
  localStorage.removeItem(LEGACY_CHOICE_KEY);
  applyRoomTheme(_room.theme, _room.roomId);
}

function option(value, text) {
  const opt = document.createElement('option');
  opt.value = value;
  opt.textContent = text;
  return opt;
}

function swatch(name, text) {
  const el = document.createElement('span');
  el.className = 'theme-swatch';
  el.dataset.swatch = name;
  el.setAttribute('aria-hidden', 'true');
  const card = document.createElement('span');
  card.className = 'theme-swatch-card';
  card.textContent = text;
  el.append(card);
  return el;
}

/** @param {{ personal?: boolean }} [opts] personal: false on the start and
    presenter screens, where a pick is for the room. */
export function initThemePicker({ personal = true } = {}) {
  _personal = personal;
  const select  = document.getElementById('theme-select');
  const gallery = document.getElementById('theme-gallery');
  if (!select && !gallery) return;

  const label = (name) => t(THEMES[name].label);
  const short = (name) => t(THEMES[name].short ?? THEMES[name].label);

  // Options and tiles are built here rather than written out in all three
  // pages: the list and the labels then have one source, and the
  // labels have to be re-rendered on a language switch anyway.
  const render = () => {
    const theme  = currentTheme();
    // Without a pick of your own you are on the room's theme (or the
    // default), and the picker shows what is on screen.
    const own    = _personal && hasOwnChoice();
    const random = !_personal && sessionStorage.getItem(PREVIEW_KEY) === RANDOM;
    const choice = own ? storedChoice() : random ? RANDOM : theme;
    const pick = (name) => { applyChoice(name); render(); };

    if (select) {
      select.replaceChildren(
        ...GROUPS.map((group) => {
          if (group.length === 1) return option(group[0], label(group[0]));
          const optgroup = document.createElement('optgroup');
          optgroup.label = t(GROUP_LABEL[group[0]]);
          optgroup.append(...group.map((name) => option(name, short(name))));
          return optgroup;
        }),
        option(RANDOM, label(RANDOM)),
      );
      if (_room) {
        // First in the list: on a room page this is the default.
        select.prepend(option(FOLLOW_ROOM, t('theme-follow-room', { theme: label(_room.theme) })));
      }
      select.value = _room && !own ? FOLLOW_ROOM : choice;
    }

    if (gallery) {
      const tiles = [...GROUPS, [RANDOM]].map((group) => {
        const first  = group[0];
        const active = group.includes(choice);
        // A group's tile shows, and re-picks, the accent you have in it.
        const shown  = active ? choice : first;

        const tile = document.createElement('div');
        tile.className = 'theme-tile';
        tile.classList.toggle('is-active', active);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'theme-tile-btn';
        // Not data-theme: themes.css matches that attribute on any ancestor.
        btn.dataset.choice = shown;
        btn.setAttribute('aria-pressed', String(active));
        const name = document.createElement('span');
        name.className = 'theme-tile-label';
        name.textContent = group.length > 1 ? t(GROUP_LABEL[first]) : label(first);
        btn.append(swatch(shown, first === RANDOM ? '?' : '5'), name);
        // Random re-rolls on every click, so it doubles as a shuffle.
        btn.addEventListener('click', () => pick(shown));
        tile.append(btn);

        if (group.length > 1) {
          const accents = document.createElement('div');
          accents.className = 'theme-accents';
          accents.setAttribute('role', 'group');
          accents.setAttribute('aria-label', t('theme-accent'));
          accents.append(...group.map((variant) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'theme-accent';
            dot.dataset.swatch = variant;
            dot.title = short(variant);
            dot.setAttribute('aria-label', short(variant));
            dot.setAttribute('aria-pressed', String(variant === choice));
            dot.addEventListener('click', () => pick(variant));
            return dot;
          }));
          tile.append(accents);
        }
        return tile;
      });
      gallery.replaceChildren(...tiles);
    }

    const rolled = groupOf(theme).length > 1 ? t(GROUP_LABEL[groupOf(theme)[0]]) : label(theme);
    const sub = _room && !own ? t('theme-mode-follow-room')
      : choice === RANDOM ? t('theme-random-now', { theme: rolled })
      : t(THEMES[choice].sub);
    for (const el of document.querySelectorAll('#options-sub-theme, #theme-gallery-sub')) {
      el.textContent = sub;
    }
  };
  render();

  select?.addEventListener('change', () => {
    if (select.value === FOLLOW_ROOM) { followRoom(); render(); return; }
    // Through normalizeChoice inside applyChoice, so a value that is not one
    // of ours cannot reach the attribute or localStorage.
    applyChoice(select.value);
    render();
  });

  window.addEventListener('lang-changed', render);
  // A room's theme can arrive after the picker was built.
  window.addEventListener('theme-changed', render);
  window.addEventListener('room-theme-known', render);
}

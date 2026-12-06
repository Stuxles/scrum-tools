/**
 * Centralized configuration — the single place to look for or change any
 * server-side setting: environment variables, rate limits, timers (grace
 * periods, cleanup intervals), QR code options, and deck definitions.
 * Nothing that's tunable should be hardcoded outside this file.
 */

import os from 'os';
import { APP_NAME as SHARED_APP_NAME } from '../public/js/config.js';
import pkg from '../package.json' with { type: 'json' };

export const APP_NAME    = process.env.APP_NAME || SHARED_APP_NAME;
export const APP_VERSION = pkg.version;
export const PORT       = Number(process.env.PORT) || 3000;
/**
 * Extra origins allowed to open a Socket.IO connection, on top of the app's
 * own pages (same host as the request, or the origin of PUBLIC_URL). Unset
 * means "own pages only", which is what a public server wants: with `*`, any
 * web page a team member had open could create rooms from their browser,
 * counted against their address. `CORS_ORIGIN=*` restores the old open setting.
 *
 * Enforced by `isOriginAllowed()` in `src/utils/requestOrigin.js`, through Socket.IO's
 * `allowRequest`, because browsers do not apply CORS to WebSocket upgrades.
 */
export function parseCorsOrigin(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return [];
  const list = String(raw).split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
  return list.includes('*') ? '*' : list;
}
export const CORS_ORIGIN = parseCorsOrigin(process.env.CORS_ORIGIN);

/**
 * How long a room with nobody attached is kept before it is deleted.
 * "Nobody attached" means no connected participant *and* no presenter screen
 * — a team at lunch with the screen still up has not abandoned the room.
 * Long enough to survive a coffee break or a lunch.
 */
export const RECONNECT_GRACE_PERIOD_MS = 30 * 60 * 1000; // 30 minutes (empty room)

/**
 * How long presenter screens alone keep a room alive, counted from the last
 * moment a participant was connected (or from creation, if nobody ever
 * joined). Covers a long lunch with the screen still up; without a bound, a
 * screen left open (or a script attaching one) held a room until the 24h
 * cleanup.
 */
export const SCREEN_ONLY_ROOM_MS = 2 * 60 * 60 * 1000; // 2 hours

/**
 * How long a disconnected participant's seat (vote, role, spectator state)
 * is kept before being fully removed from a room. Covers brief network
 * drops — e.g. a phone locking its screen suspends the tab/connection, but
 * the person is still "in" the session and picks up where they left off
 * if they reconnect (same display name) within this window.
 * Override via PARTICIPANT_GRACE_MINUTES (minutes). Default: 10 minutes.
 */
export function parseParticipantGraceMinutes(raw) {
  const n = Number(raw);
  return n > 0 ? n : 10;
}
export const PARTICIPANT_GRACE_MS = parseParticipantGraceMinutes(process.env.PARTICIPANT_GRACE_MINUTES) * 60 * 1000;

/**
 * Express `trust proxy` setting, off by default. Set the TRUST_PROXY env var
 * when the app sits behind a reverse proxy you control (nginx, Traefik, an
 * Unraid reverse proxy, Cloudflare Tunnel) so req.ip reflects the real
 * client IP from X-Forwarded-For — otherwise every client behind that proxy
 * (e.g. a whole office) looks like one IP to the REST rate limiter.
 *
 * Only enable this when a proxy you trust is actually stripping/overwriting
 * client-supplied X-Forwarded-For headers — otherwise a client can spoof
 * its own IP and dodge rate limiting entirely.
 *
 * Accepts: 'true' (trust the immediate hop), a hop count number (e.g. '1'
 * for exactly one proxy), or an Express-recognized value like 'loopback' or
 * a specific IP/CIDR. See https://expressjs.com/en/guide/behind-proxies.html
 */
export function parseTrustProxy(raw) {
  if (!raw) return false;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}
export const TRUST_PROXY = parseTrustProxy(process.env.TRUST_PROXY);

// ─── Capacity Ceilings ───────────────────────────────────────────────────────
/**
 * Hard caps on how much state one open server will hold. The rate limiters
 * cap events per second; nothing capped the totals, so a script that keeps
 * creating rooms (or sockets joining one room) could grow the in-memory
 * store until the process died.
 *
 * Override via MAX_ROOMS / MAX_PARTICIPANTS_PER_ROOM. `0` disables the cap,
 * which is the right setting for a trusted LAN and the wrong one for a box
 * on the open internet.
 */
export function parseLimit(raw, fallback) {
  // An empty value is an unset variable, not "no limit" — `MAX_ROOMS=` in a
  // compose file would otherwise silently uncap the server. Number('') is 0.
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}
export const MAX_ROOMS                 = parseLimit(process.env.MAX_ROOMS, 100);
export const MAX_PARTICIPANTS_PER_ROOM = parseLimit(process.env.MAX_PARTICIPANTS_PER_ROOM, 50);
/**
 * Rooms one client address may have open at once. MAX_ROOMS alone lets a
 * single visitor fill the whole server and lock everyone else out; this keeps
 * one address to a share of it. Behind a reverse proxy it needs TRUST_PROXY,
 * or every client counts as the proxy.
 */
export const MAX_ROOMS_PER_IP          = parseLimit(process.env.MAX_ROOMS_PER_IP, 20);
/**
 * Presenter screens attached to one room at once. A screen is a socket that
 * costs a broadcast per state change, and nothing counted them. A few is
 * normal (a beamer plus a laptop, a screen reconnecting before its old
 * socket has timed out), so the default leaves room for that.
 */
export const MAX_DISPLAYS_PER_ROOM     = parseLimit(process.env.MAX_DISPLAYS_PER_ROOM, 5);

// ─── Rate Limiting ────────────────────────────────────────────────────────────
/** Per-socket event limiter (src/socket/index.js). */
export const SOCKET_RATE_LIMIT_MAX       = 35;
export const SOCKET_RATE_LIMIT_WINDOW_MS = 1000;

/** REST per-IP ceiling across all endpoints (src/routes/api.js). */
export const REST_RATE_LIMIT_GLOBAL_MAX       = 300;
export const REST_RATE_LIMIT_GLOBAL_WINDOW_MS = 60_000;

/** REST per-(IP, room) budget on room-specific endpoints (src/routes/api.js). */
export const REST_RATE_LIMIT_ROOM_MAX       = 120;
export const REST_RATE_LIMIT_ROOM_WINDOW_MS = 60_000;

// ─── Timers ───────────────────────────────────────────────────────────────────
/** How long a departed Scrum Master's role stays reserved before falling to
 *  the next participant (connectionHandlers.js). */
export const MASTER_GRACE_MS = 30 * 1000;

/** Interval at which a still-occupied room's 24h hard cleanup is re-checked
 *  and extended (utils/broadcast.js). */
export const ROOM_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

// ─── QR Code ──────────────────────────────────────────────────────────────────
export const QR_CODE_SIZE_PX = 280;
export const QR_CODE_MARGIN  = 2;

// ─── Deck Definitions ────────────────────────────────────────────────────────

/** Shape limits for a custom deck. */
export const DECK_CARD_MAX_LENGTH = 10;
export const DECK_MAX_CARDS       = 30;
export const DECK_MIN_CARDS       = 2;

/**
 * Clean up a client-supplied custom deck: trim, cap each label, drop blanks,
 * drop duplicates, cap the count.
 *
 * Shared by `handleCreateRoom` and `handleChangeDeck` rather than written out
 * twice. The two had already drifted apart once — creating a room ran the
 * `DECKS` lookup before testing for `custom` and silently threw the supplied
 * cards away, while changing the deck did it right — so the way to keep them
 * honest is to give them nothing to disagree about.
 *
 * Duplicates are new here. Nothing rejected `['5', '5', '8']`, which built two
 * buttons carrying the same `data-val`: clicking either lit up both, because
 * `selectVoteCard()` matches on the value and a card value is the only handle
 * a vote has. Deduping at the door is cheaper than teaching the whole vote
 * path to tell two identical cards apart.
 *
 * @param {unknown} cards
 * @returns {string[]} Cleaned cards; may be shorter than `DECK_MIN_CARDS`,
 *                     which callers must check and report.
 */
export function parseCustomDeck(cards) {
  const cleaned = (Array.isArray(cards) ? cards : [])
    .map(s => String(s).trim().slice(0, DECK_CARD_MAX_LENGTH))
    .filter(Boolean);
  return [...new Set(cleaned)].slice(0, DECK_MAX_CARDS);
}

export const DECKS = {
  standard:  ['0','1','2','3','4','5','6','8','12','16','24','32','40','♾️','❓','☕'],
  fibonacci: ['0','1','2','3','5','8','13','21','34','55','89','❓','☕'],
  tshirt:    ['XS','S','M','L','XL','XXL','❓','☕'],
};

// ─── Themes ──────────────────────────────────────────────────────────────────
/**
 * The themes a room can carry as its default look. Mirrors ORDER in
 * public/js/theme.js (tests/config.test.js keeps them in step). 'random' is
 * a per-device choice, never a room theme: the facilitator's screen sends the
 * theme it actually rolled.
 */
export const ROOM_THEMES = ['dark', 'light', 'flow', 'flow-dark', 'table', 'paper', 'blueprint'];

/**
 * A client-supplied theme name, or null when it is not one of ours.
 * @param {unknown} theme
 * @returns {string|null}
 */
export function parseRoomTheme(theme) {
  return typeof theme === 'string' && ROOM_THEMES.includes(theme) ? theme : null;
}

// ─── Network ─────────────────────────────────────────────────────────────────
function detectLocalIP() {
  const ifaces    = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(ifaces)) {
    const lower     = name.toLowerCase();
    const isVirtual = lower.includes('docker')   || lower.includes('veth')
                   || lower.includes('br-')      || lower.includes('vmnet')
                   || lower.includes('vbox')     || lower.includes('hyper-v')
                   || lower.includes('tailscale');

    for (const iface of ifaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        if (!isVirtual) return `http://${iface.address}:${PORT}`;
        candidates.push(`http://${iface.address}:${PORT}`);
      }
    }
  }
  return candidates.length > 0 ? candidates[0] : `http://localhost:${PORT}`;
}

export const PUBLIC_URL = (process.env.PUBLIC_URL || detectLocalIP()).replace(/\/$/, '');

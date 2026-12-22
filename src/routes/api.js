/**
 * REST API routes: room info, QR code, health check, 404 catch-all.
 */

import { Router } from 'express';
import QRCode     from 'qrcode';
import { rooms }  from '../store/rooms.js';
import {
  PUBLIC_URL, APP_NAME, APP_VERSION, TRUST_PROXY,
  REST_RATE_LIMIT_GLOBAL_MAX, REST_RATE_LIMIT_GLOBAL_WINDOW_MS,
  REST_RATE_LIMIT_ROOM_MAX, REST_RATE_LIMIT_ROOM_WINDOW_MS,
  QR_CODE_SIZE_PX, QR_CODE_MARGIN,
} from '../config.js';
import { createRateLimiter }    from '../utils/rateLimiter.js';
import { normalizeRoomId }      from '../utils/roomId.js';
import { error as logError }    from '../utils/logger.js';

const router = Router();

// ─── Health check ─────────────────────────────────────────────────────────────
// Registered before the rate limiter so Docker's HEALTHCHECK is never throttled.
router.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ─── Rate limiting ────────────────────────────────────────────────────────────
// Two layers, because many distinct users can present as a single IP (a
// shared office connection or a reverse proxy — see TRUST_PROXY):
//   1. A generous per-IP ceiling across all REST endpoints (broad abuse).
//   2. A tighter per-(IP, room) limit on the room-specific endpoints, so
//      unrelated rooms behind the same apparent IP don't share one budget,
//      while a single room/QR endpoint still can't be hammered.
router.use(createRateLimiter({ windowMs: REST_RATE_LIMIT_GLOBAL_WINDOW_MS, max: REST_RATE_LIMIT_GLOBAL_MAX }));

// Room codes are stored uppercase; the socket handlers already normalize what
// clients send, so do the same here or a lowercase code typed by hand 404s.
// Runs before roomLimiter so `abc123` and `ABC123` share one budget.
function normalizeRoomParam(req, _res, next) {
  req.params.id = normalizeRoomId(req.params.id);
  next();
}

const roomLimiter = createRateLimiter({
  windowMs: REST_RATE_LIMIT_ROOM_WINDOW_MS,
  max: REST_RATE_LIMIT_ROOM_MAX,
  keyFn: (req) => `${req.ip || req.socket?.remoteAddress || 'unknown'}:${req.params.id}`,
});

// ─── Config info ──────────────────────────────────────────────────────────────
router.get('/config', (_req, res) => res.json({ appName: APP_NAME, version: APP_VERSION }));

// ─── Room info ────────────────────────────────────────────────────────────────
router.get('/rooms/:id', normalizeRoomParam, roomLimiter, (req, res) => {
  const room = rooms[req.params.id];
  if (!room) return res.status(404).json({ error: 'Room not found' });
  // The theme too, so the room page can put on the room's look while the join
  // modal is still up, rather than after joining.
  res.json({ exists: true, name: room.name, theme: room.theme || 'dark' });
});

// ─── QR code ─────────────────────────────────────────────────────────────────

/**
 * Parse a value into a bare http(s) origin, or null if it isn't one.
 * Drops any path/query/hash, so nothing beyond scheme+host+port survives.
 *
 * @param {unknown} value
 * @returns {string|null}
 */
function toHttpOrigin(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Decide which origin the QR code should point at.
 *
 * `?baseUrl=` exists because the browser knows the origin it was actually
 * reached on (LAN IP, tunnel hostname, …) better than the server does. But
 * it's attacker-controllable, so it's honoured only when its host is one we
 * already trust for this request — otherwise anyone could have the server
 * mint a QR code aimed at a host of their choosing. The real client always
 * sends its own origin, so this never rejects a legitimate request.
 *
 * @param {import('express').Request} req
 * @returns {string}
 */
function resolveQrOrigin(req) {
  // Forwarded headers are attacker-controllable unless a trusted reverse proxy
  // strips/overwrites them. Mirror Express `trust proxy` / TRUST_PROXY so an
  // untrusted client cannot spoof X-Forwarded-Host to mint a phishing QR code.
  const trustProxy     = Boolean(req.app?.get('trust proxy')) || Boolean(TRUST_PROXY);
  const forwardedHost  = trustProxy ? req.headers['x-forwarded-host'] : undefined;
  const forwardedProto = (trustProxy && req.headers['x-forwarded-proto']) || req.protocol;

  const requestOrigin =
    toHttpOrigin(`${forwardedProto}://${forwardedHost || req.headers.host || ''}`)
    || toHttpOrigin(`${req.protocol}://${req.headers.host || ''}`)
    || toHttpOrigin(PUBLIC_URL)
    || PUBLIC_URL;

  const trustedHosts = new Set(
    [requestOrigin, toHttpOrigin(PUBLIC_URL)]
      .filter(Boolean)
      .map(origin => new URL(origin).host),
  );
  if (req.headers.host) trustedHosts.add(String(req.headers.host));
  if (forwardedHost)    trustedHosts.add(String(forwardedHost));

  const requested = toHttpOrigin(req.query.baseUrl);
  if (requested && trustedHosts.has(new URL(requested).host)) return requested;

  return requestOrigin;
}

router.get('/rooms/:id/qr', normalizeRoomParam, roomLimiter, async (req, res) => {
  const room = rooms[req.params.id];
  if (!room) return res.status(404).json({ error: 'Room not found' });

  const url   = `${resolveQrOrigin(req).replace(/\/$/, '')}/room.html?id=${room.id}`;
  // Every picker theme gets a code in its own colours; anything
  // unrecognised lands on dark. The character themes use dark modules on a
  // light ground: felt on card stock, ink on paper, a print of the
  // blueprint, dark grey on white for flow (light and dark).
  const QR_COLORS = {
    light:  { dark: '#0f172a', light: '#ffffff' },
    flow:  { dark: '#333840', light: '#ffffff' },
    // Dark Flow keeps a dark-on-white code too (it scans best that way),
    // in its header's deeper grey.
    'flow-dark': { dark: '#1f2226', light: '#ffffff' },
    dark:   { dark: '#2fb3a5', light: '#121215' },
    table:  { dark: '#173d2d', light: '#f8f2e2' },
    paper:  { dark: '#1d3a8a', light: '#fffdf7' },
    blueprint: { dark: '#163f73', light: '#f4f8ff' },
  };
  const theme = typeof req.query.theme === 'string' && Object.hasOwn(QR_COLORS, req.query.theme) ? req.query.theme : 'dark';
  const color = QR_COLORS[theme];

  try {
    const qr = await QRCode.toDataURL(url, { width: QR_CODE_SIZE_PX, margin: QR_CODE_MARGIN, color });
    res.json({ qr, url });
  } catch (err) {
    logError('qr', `QR generation failed for room ${room.id}`, err);
    res.status(500).json({ error: 'QR generation failed' });
  }
});

export default router;

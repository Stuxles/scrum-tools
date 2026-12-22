/**
 * Which web pages may open a Socket.IO connection to this server.
 *
 * Browsers do not apply CORS to a WebSocket upgrade, so Socket.IO's `cors`
 * option alone never stopped a foreign page from connecting: it only shapes
 * the headers on the HTTP long-polling transport. The check therefore runs in
 * `allowRequest`, which sees every handshake on both transports.
 *
 * Allowed:
 *   - no Origin header at all: not a browser page (a script, the test suite).
 *     Anything that is not a browser can send whatever Origin it likes, so
 *     refusing it would protect nothing;
 *   - the app's own pages: the Origin's host is the host the request came in
 *     on (Host, or X-Forwarded-Host when TRUST_PROXY is set), or the origin of
 *     PUBLIC_URL;
 *   - anything in CORS_ORIGIN, or everything when it is `*`.
 */

import { warn } from './logger.js';

/**
 * @param {string} url
 * @returns {string|null} scheme://host[:port], or null if it does not parse
 */
export function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * @param {{ origin?: string, host?: string, forwardedHost?: string }} request
 * @param {{ allowed: string[]|'*', publicUrl?: string }} config
 * @returns {boolean}
 */
export function isOriginAllowed({ origin, host, forwardedHost }, { allowed, publicUrl }) {
  if (!origin) return true;
  if (allowed === '*') return true;

  const normalized = originOf(origin);
  if (!normalized) return false;

  const ownHosts = [host, String(forwardedHost || '').split(',')[0].trim()].filter(Boolean);
  if (ownHosts.includes(new URL(normalized).host)) return true;

  if (publicUrl && normalized === originOf(publicUrl)) return true;

  return allowed.some(entry => originOf(entry) === normalized);
}

/**
 * `allowRequest` for the Socket.IO server.
 *
 * @param {{ allowed: string[]|'*', publicUrl?: string, trustProxy?: boolean }} config
 * @returns {(req: import('http').IncomingMessage, cb: (err: string|null, ok: boolean) => void) => void}
 */
export function originGuard(config) {
  return (req, callback) => {
    const ok = isOriginAllowed({
      origin:        req.headers.origin,
      host:          req.headers.host,
      forwardedHost: config.trustProxy ? req.headers['x-forwarded-host'] : undefined,
    }, config);
    if (!ok) {
      warn('origin', `refused socket handshake from ${req.headers.origin} (host: ${req.headers.host || 'unknown'})`);
    }
    callback(ok ? null : 'Origin not allowed', ok);
  };
}

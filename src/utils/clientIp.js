/**
 * The client address behind a chain of reverse proxies, read the way Express
 * reads it for `req.ip` with the same TRUST_PROXY value — so the per-IP room
 * cap (sockets) and the REST rate limiter (Express) agree on who a client is.
 *
 * X-Forwarded-For grows to the right: every proxy appends the address it got
 * the request from. Only the entries added by proxies you trust are real; the
 * rest can be anything the client sent. So:
 *
 *   - TRUST_PROXY off   → the direct connection, X-Forwarded-For ignored;
 *   - a hop count N     → the Nth entry from the right. Bunny CDN straight to
 *                         the container is 1; Bunny → a local reverse proxy →
 *                         the container is 2;
 *   - `true`            → the leftmost entry (trust every hop; only safe if
 *                         the first proxy overwrites the header);
 *   - any other value (`loopback`, a CIDR) → the rightmost entry, as before.
 *     Matching proxy addresses against a subnet list is what Express does for
 *     `req.ip`; the socket side does not, and a hop count is the right setting
 *     for a CDN anyway, whose edge addresses change.
 *
 * @param {string|undefined} forwardedFor  the X-Forwarded-For header
 * @param {string} remoteAddress           the direct connection's address
 * @param {boolean|number|string} trustProxy
 * @returns {string}
 */
export function forwardedClientIp(forwardedFor, remoteAddress, trustProxy) {
  if (!trustProxy) return remoteAddress;

  const chain = String(forwardedFor || '').split(',').map(s => s.trim()).filter(Boolean);
  if (chain.length === 0) return remoteAddress;

  if (trustProxy === true) return chain[0];
  if (typeof trustProxy === 'number') return chain[Math.max(0, chain.length - trustProxy)];
  return chain[chain.length - 1];
}

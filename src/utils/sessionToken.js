/**
 * Per-session reconnect tokens.
 *
 * A token is minted server-side on the first `join-room` and handed back to
 * that client in `room-joined`. The client stores it per room and replays it
 * on every subsequent join (page refresh, tab wake-up, socket reconnect).
 *
 * This identifies someone coming back, not the display name. Names are not
 * unique and anyone can type them, so matching on a name would mix up two
 * people called "Jan" and let anyone take the Scrum Master role by typing the
 * SM's name. See docs/wiki/roles.md.
 *
 * Like a session cookie, whoever holds the token owns that seat. It is never
 * included in `sanitizeRoom` output, so only its owner receives it.
 */

import { randomBytes } from 'crypto';

/** 128 bits of entropy, hex-encoded. */
const TOKEN_BYTES = 16;
const TOKEN_PATTERN = /^[0-9a-f]{32}$/;

/** @returns {string} */
export function generateSessionToken() {
  return randomBytes(TOKEN_BYTES).toString('hex');
}

/**
 * Accept a client-supplied token only if it has the exact shape we mint.
 * Anything else (missing, wrong type, wrong length, `__proto__`, …) becomes
 * null, which callers treat as "no token supplied".
 *
 * @param {unknown} token
 * @returns {string|null}
 */
export function normalizeSessionToken(token) {
  return typeof token === 'string' && TOKEN_PATTERN.test(token) ? token : null;
}

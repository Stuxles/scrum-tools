/**
 * Clean a user-supplied string: any type in, trimmed and capped text out.
 * Trims before falling back, so a name of only spaces gets the fallback too.
 *
 * @param {unknown} raw
 * @param {number}  maxLength
 * @param {string}  fallback
 * @returns {string}
 */
export function cleanText(raw, maxLength, fallback) {
  return String(raw ?? '').trim().slice(0, maxLength) || fallback;
}

/**
 * Trim first, then fall back to the default — `('   ' || 'Anoniem').trim()`
 * picks the whitespace string *before* trimming it and yields '', leaving a
 * participant with a blank display name.
 *
 * `String(raw ?? '')` before anything else is what makes this safe on a
 * payload field that is not text. `update-name` hand-rolled its own version
 * without it and threw a TypeError on `{ name: 42 }` — caught by the safe
 * dispatch, so the client just got "something went wrong". Exported so every
 * handler that cleans a user-supplied string shares one rule.
 *
 * @param {unknown} raw
 * @param {number}  maxLength
 * @param {string}  fallback
 * @returns {string}
 */
export function cleanText(raw, maxLength, fallback) {
  return String(raw ?? '').trim().slice(0, maxLength) || fallback;
}

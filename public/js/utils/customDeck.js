/** Fewest cards a custom deck needs; the server checks the same limit. */
export const MIN_CUSTOM_CARDS = 2;

/**
 * Read the comma-separated cards field of a custom deck.
 * @param {string} text
 * @returns {string[]}
 */
export function parseCardList(text) {
  return text.split(',').map(s => s.trim()).filter(Boolean);
}

/**
 * A room code as it is stored: trimmed, uppercase, and with the letters that
 * codes never contain read as the digits they were mistaken for. The server
 * imports this file too.
 * @param {unknown} code
 * @returns {string}
 */
export function normalizeRoomCode(code) {
  return String(code || '').trim().toUpperCase().replaceAll('O', '0').replace(/[IL]/g, '1');
}

/**
 * Screen Wake Lock API management.
 * Prevents mobile devices from going to sleep during active planning sessions.
 */
let wakeLock = null;

export async function requestWakeLock() {
  if ('wakeLock' in navigator) {
    try {
      if (wakeLock === null && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
        });
      }
    } catch (err) {
      // Wake lock request failed (e.g. low battery mode or tab not active)
    }
  }
}

export function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && window._isInScrumRoom) {
      requestWakeLock();
      // Only nudge a dropped connection back up. Do NOT re-join here: while
      // the socket is still connected the server has kept our seat (the
      // grace timer only starts on disconnect), so re-joining on every tab
      // focus was pure overhead — each one ran the full join handler and
      // broadcast room state to everyone in the room. Re-joining after a
      // connection is (re-)established is handled once, in room-page.js.
      if (window._scrumSocket?.disconnected) window._scrumSocket.connect();
    } else if (document.visibilityState === 'hidden') {
      releaseWakeLock();
    }
  });
}

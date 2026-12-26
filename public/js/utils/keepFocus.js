import { getOpenModal } from './modal.js';

const isLost = el => !el || el === document.body || el.disabled || el.getClientRects().length === 0;

/**
 * Runs a render. If that disabled, hid or removed the focused control, focus
 * goes to a heading instead of back to the top of the page. Not to the next
 * button: a second Enter would then skip the results.
 *
 * @param {() => void}        render
 * @param {() => HTMLElement} getHeading  Needs tabindex="-1".
 */
export function keepFocus(render, getHeading) {
  const before = document.activeElement;
  const hadFocus = before && before !== document.body;
  render();
  if (hadFocus && !getOpenModal() && isLost(document.activeElement)) {
    getHeading().focus({ preventScroll: true });
  }
}

import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { keepFocus } from '../public/js/utils/keepFocus.js';

describe('keepFocus', () => {
  const saved = globalThis.document;
  const element = () => ({
    disabled: false,
    isShown: true,
    getClientRects() { return this.isShown ? [{}] : []; },
    focus() { document.activeElement = this; },
  });
  let heading, button, modals;

  beforeEach(() => {
    modals  = [];
    globalThis.document = { body: element(), querySelectorAll: () => modals };
    heading = element();
    button  = element();
    button.focus();
  });
  after(() => { globalThis.document = saved; });

  const render = change => keepFocus(change, () => heading);

  test('moves to the heading when the focused button is disabled, hidden or removed', () => {
    for (const change of [
      () => { button.disabled = true; },
      () => { button.isShown = false; },
      () => { document.activeElement = document.body; },
    ]) {
      Object.assign(button, { disabled: false, isShown: true });
      button.focus();
      render(change);
      assert.strictEqual(document.activeElement, heading);
    }
  });

  test('leaves focus alone when the button still works or the render moved it', () => {
    render(() => {});
    assert.strictEqual(document.activeElement, button);

    const next = element();
    render(() => { button.isShown = false; next.focus(); });
    assert.strictEqual(document.activeElement, next);
  });

  test('takes no focus when nothing had it, or behind an open dialog', () => {
    document.activeElement = document.body;
    render(() => {});
    assert.strictEqual(document.activeElement, document.body);

    button.focus();
    modals = [element()];
    render(() => { button.disabled = true; });
    assert.strictEqual(document.activeElement, button);
  });
});

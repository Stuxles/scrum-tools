import { test, describe } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { DECKS } from '../src/config.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { cardHtml, cardCorner, cardMeaning } = await import('../public/js/utils/cardFace.js');

describe('card faces', () => {
  const icons = readFileSync(new URL('../public/icons.svg', import.meta.url), 'utf8');

  test('no card of a built-in deck is drawn as an emoji', () => {
    for (const val of Object.values(DECKS).flat()) {
      assert.doesNotMatch(cardHtml(val) + cardCorner(val), /[♾❓☕]/u, val);
    }
  });

  test('every drawn mark exists in icons.svg and says what it means', () => {
    for (const val of ['♾️', '∞', '☕']) {
      const id = cardHtml(val).match(/#([\w-]+)"/)[1];
      assert.ok(icons.includes(`id="${id}"`), id);
      assert.ok(cardHtml(val).includes(`aria-label="${cardMeaning(val)}"`));
    }
  });

  test('other cards keep their own text, escaped', () => {
    assert.strictEqual(cardHtml('13'), '13');
    assert.strictEqual(cardHtml('<b>'), '&lt;b&gt;');
    assert.strictEqual(cardMeaning('toString'), null);
  });
});

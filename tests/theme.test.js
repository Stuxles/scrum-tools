import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeTheme, normalizeChoice, rollTheme, groupOf, ORDER, GROUPS, RANDOM_POOL,
} from '../public/js/theme.js';

describe('theme picker', () => {
  // localStorage is user-writable, and the inline bootstrap in each page head
  // applies whatever it finds straight onto <html data-theme>. The picker
  // sends its <option> value back through here for the same reason.
  test('anything unknown reads as the Classic dark default rather than throwing', () => {
    for (const junk of ['bogus', '', null, undefined, 'constructor', '__proto__', 'hasOwnProperty']) {
      assert.strictEqual(normalizeTheme(junk), 'dark', `for ${String(junk)}`);
      assert.strictEqual(normalizeChoice(junk), 'dark', `for ${String(junk)}`);
    }
  });

  test('each theme reads as itself', () => {
    for (const mode of ['flow', 'flow-dark', 'dark', 'light', 'table', 'paper', 'blueprint']) {
      assert.strictEqual(normalizeTheme(mode), mode);
      assert.strictEqual(normalizeChoice(mode), mode);
    }
  });

  // 'random' is a choice, never a theme: it must not reach data-theme.
  test('random is a valid choice but not a theme', () => {
    assert.strictEqual(normalizeChoice('random'), 'random');
    assert.strictEqual(normalizeTheme('random'), 'dark');
  });

  // The Flow theme replaced coral: someone who had it saved should land on Flow, not on the
  // default by accident.
  test('a stored coral choice reads as Flow', () => {
    assert.strictEqual(normalizeTheme('coral'), 'flow');
    assert.strictEqual(normalizeChoice('coral'), 'flow');
  });

  test('Classic and Flow each come light and dark; the other themes stand alone', () => {
    assert.deepStrictEqual(groupOf('light'), ['dark', 'light']);
    assert.deepStrictEqual(groupOf('flow'), ['flow', 'flow-dark']);
    assert.deepStrictEqual(groupOf('flow-dark'), ['flow', 'flow-dark']);
    assert.deepStrictEqual(groupOf('paper'), ['paper']);
  });
});

describe('random theme', () => {
  // Random picks a look, not a variant: the classic group always lands on
  // dark, and Flow on its light original.
  test('only ever lands on one variant per group', () => {
    for (let i = 0; i < 40; i++) {
      const theme = rollTheme(undefined, () => i / 40);
      assert.ok(RANDOM_POOL.includes(theme), theme);
      assert.ok(theme !== 'light' && theme !== 'flow-dark', theme);
    }
  });

  test('never lands on the look that is already on screen', () => {
    for (const current of ORDER) {
      for (let i = 0; i < 20; i++) {
        const theme = rollTheme(current, () => i / 20);
        assert.ok(!groupOf(current).includes(theme), `${current} rolled ${theme}`);
      }
    }
  });

  test('every group can come up', () => {
    const seen = new Set();
    for (let i = 0; i < 40; i++) seen.add(groupOf(rollTheme(undefined, () => i / 40))[0]);
    assert.strictEqual(seen.size, GROUPS.length);
  });
});

describe('page bootstrap', () => {
  // Each page head resolves the theme before first paint with its own copy of
  // the lists, because the module loads too late. A theme added to theme.js
  // but not here would be stored fine and then reset to the default on reload.
  for (const page of ['index', 'room', 'presenter']) {
    test(`${page}.html carries the same theme lists as theme.js`, () => {
      const html = readFileSync(new URL(`../public/${page}.html`, import.meta.url), 'utf8');
      const list = (name) => JSON.parse(html.match(new RegExp(`var ${name} = (\\[[^\\]]*\\]);`))[1].replace(/'/g, '"'));
      assert.deepStrictEqual(list('THEMES'), ORDER);
      assert.deepStrictEqual(list('POOL'), RANDOM_POOL);
      // The head maps coral to Flow itself, before the module has loaded.
      assert.match(html, /if \(t === 'coral'\) t = 'flow';/);
      // With nothing stored, the head starts on the same default as theme.js.
      assert.match(html, new RegExp(`\\|\\| '${ORDER[0]}';`));
    });
  }
});

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, translateServerMsg, translations } from '../public/js/utils/i18n.js';

// t() reads the language from localStorage and the theme from <html
// data-theme>. Node has neither, so both are stubbed here.
describe('themed wording', () => {
  let theme = 'dark';
  let lang = 'nl';
  const saved = {};

  before(() => {
    saved.localStorage = globalThis.localStorage;
    saved.document = globalThis.document;
    globalThis.localStorage = { getItem: (k) => (k === 'scrum_lang' ? lang : null), setItem() {} };
    globalThis.document = { documentElement: { getAttribute: (n) => (n === 'data-theme' ? theme : null) } };
  });
  after(() => {
    globalThis.localStorage = saved.localStorage;
    globalThis.document = saved.document;
  });

  test('Flow rewords its own strings, other themes keep the plain ones', () => {
    for (const l of ['nl', 'en']) {
      lang = l;
      theme = 'flow';
      assert.strictEqual(t('results-phase-title'), translations[l]['flow:results-phase-title']);
      theme = 'dark';
      assert.strictEqual(t('results-phase-title'), translations[l]['results-phase-title']);
    }
  });

  test('a string Flow does not reword falls through to the plain one', () => {
    lang = 'en';
    theme = 'flow';
    assert.strictEqual(t('progress-text', { voted: 2, total: 3 }), '2 / 3 voted');
  });

  test('a $ in a name is shown as typed', () => {
    lang = 'en';
    theme = 'dark';
    assert.ok(t('confirm-kick', { name: 'Cash $$ $&' }).includes('Cash $$ $&'));
  });

  test('a theme name can never reach the prototype', () => {
    lang = 'nl';
    for (const junk of ['constructor', '__proto__', 'hasOwnProperty']) {
      theme = junk;
      assert.strictEqual(t('results-phase-title'), translations.nl['results-phase-title']);
    }
  });

  // A themed key that the base table lacks would be dead text: nothing
  // asks for it outside that theme, and a typo there would never show.
  test('every themed key rewords a real key, in both languages', () => {
    for (const l of ['nl', 'en']) {
      const themed = Object.keys(translations[l]).filter((k) => k.includes(':'));
      assert.ok(themed.length > 0);
      for (const k of themed) {
        const base = k.slice(k.indexOf(':') + 1);
        assert.ok(Object.hasOwn(translations[l], base), `${l}: ${k} has no ${base}`);
        assert.ok(Object.hasOwn(translations[l === 'nl' ? 'en' : 'nl'], k), `${k} missing in the other language`);
      }
    }
  });
});

// The participant list labels every row with one of these. A role without a key
// in both languages would show up untranslated or as the bare key.
describe('role labels', () => {
  test('every role the participant list shows has a key in both languages', () => {
    for (const l of ['nl', 'en']) {
      for (const k of ['role-master', 'role-spectator', 'role-participant']) {
        assert.ok(translations[l][k], `${l}: ${k} missing`);
      }
    }
  });
});

// Text in an attribute is easy to forget: nobody sees an aria-label, so a Dutch
// one goes unnoticed in the English UI.
describe('translated attributes in the HTML', () => {
  for (const page of ['index', 'room', 'presenter']) {
    const html = readFileSync(new URL(`../public/${page}.html`, import.meta.url), 'utf8');

    test(`${page}.html: every aria-label is translated`, () => {
      const labelled = (html.match(/<[a-z][^>]*>/g) || []).filter((tag) => / aria-label="/.test(tag));
      for (const tag of labelled) assert.match(tag, / data-i18n-aria-label="/, tag);
    });

    test(`${page}.html: every data-i18n key exists in both languages`, () => {
      for (const [, key] of html.matchAll(/ data-i18n(?:-[a-z-]+)?="([^"]+)"/g)) {
        for (const l of ['nl', 'en']) assert.ok(translations[l][key], `${l}: ${key} missing`);
      }
    });

    // The HTML text shows until the script runs, so a reworded string would
    // flash its old version on every load.
    test(`${page}.html: the text in the page is the Dutch translation`, () => {
      for (const [, key, text] of html.matchAll(/ data-i18n="([^"]+)"[^>]*>([^<]*)</g)) {
        assert.strictEqual(text.trim().replace(/\s+/g, ' '), translations.nl[key], key);
      }
    });
  }
});

// Every toast passes through translateServerMsg(), our own texts included. One
// that contains a phrase from a server error would be swapped for another text.
describe('our own messages survive the server message filter', () => {
  test('no toast text is mistaken for a server error', () => {
    const saved = globalThis.localStorage;
    try {
      for (const l of ['nl', 'en']) {
        globalThis.localStorage = { getItem: () => l };
        for (const [key, text] of Object.entries(translations[l])) {
          if (key.startsWith('toast-')) assert.strictEqual(translateServerMsg(text), text, `${l}: ${key}`);
        }
      }
    } finally {
      globalThis.localStorage = saved;
    }
  });
});

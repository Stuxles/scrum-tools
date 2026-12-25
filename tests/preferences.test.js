import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { escHtml } from '../public/js/utils/escHtml.js';
import { getConfettiEnabled, setConfettiEnabled, LS_CONFETTI, getChaosEnabled, setChaosEnabled, LS_CHAOS, getAustraliaModeEnabled, setAustraliaModeEnabled, LS_AUSTRALIA, getSpectatorPref, setSpectatorPref } from '../public/js/utils/preferences.js';

describe('escHtml (XSS-prevention HTML escaping)', () => {
  test('escapes all special characters', () => {
    assert.strictEqual(escHtml('&'), '&amp;');
    assert.strictEqual(escHtml('<'), '&lt;');
    assert.strictEqual(escHtml('>'), '&gt;');
    assert.strictEqual(escHtml('"'), '&quot;');
    assert.strictEqual(escHtml("'"), '&#039;');
    assert.strictEqual(escHtml('`'), '&#x60;');
  });

  test('neutralizes a script-tag injection attempt', () => {
    const out = escHtml('<script>alert(1)</script>');
    assert.strictEqual(out, '&lt;script&gt;alert(1)&lt;/script&gt;');
    assert.ok(!out.includes('<script>'), 'no raw <script> tag survives escaping');
  });

  test('neutralizes an attribute-breakout attempt', () => {
    const out = escHtml('" onerror="alert(1)');
    assert.ok(!out.includes('"'), 'double quotes are escaped so the attribute cannot be broken out of');
  });

  test('leaves plain text unchanged', () => {
    assert.strictEqual(escHtml('Alice'), 'Alice');
    assert.strictEqual(escHtml('Sprint 42 Planning'), 'Sprint 42 Planning');
  });

  test('coerces non-string input to a string first', () => {
    assert.strictEqual(escHtml(42), '42');
    assert.strictEqual(escHtml(null), 'null');
  });

  test('& is escaped first so entities are not double-escaped', () => {
    assert.strictEqual(escHtml('&lt;'), '&amp;lt;');
  });
});

describe('confetti "no fun mode" preference (getConfettiEnabled/setConfettiEnabled)', () => {
  let originalLocalStorage;
  let store;

  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
    store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  test('defaults to enabled (true) when never set', () => {
    assert.strictEqual(getConfettiEnabled(), true);
  });

  test('setConfettiEnabled(false) persists and getConfettiEnabled reflects it ("no fun mode")', () => {
    setConfettiEnabled(false);
    assert.strictEqual(store.get(LS_CONFETTI), 'false');
    assert.strictEqual(getConfettiEnabled(), false);
  });

  test('setConfettiEnabled(true) after being off turns it back on', () => {
    setConfettiEnabled(false);
    setConfettiEnabled(true);
    assert.strictEqual(getConfettiEnabled(), true);
  });

  test('only the literal string "false" disables it — any other stored value is treated as enabled', () => {
    store.set(LS_CONFETTI, 'true');
    assert.strictEqual(getConfettiEnabled(), true);
    store.set(LS_CONFETTI, 'garbage');
    assert.strictEqual(getConfettiEnabled(), true, 'defensive: unexpected stored value does not silently disable');
  });
});

describe('Australia mode preference (getAustraliaModeEnabled/setAustraliaModeEnabled)', () => {
  let originalLocalStorage;
  let store;

  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
    store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  test('defaults to disabled (false, right-side up) when never set', () => {
    assert.strictEqual(getAustraliaModeEnabled(), false);
  });

  test('setAustraliaModeEnabled(true) persists and getAustraliaModeEnabled reflects it', () => {
    setAustraliaModeEnabled(true);
    assert.strictEqual(store.get(LS_AUSTRALIA), 'true');
    assert.strictEqual(getAustraliaModeEnabled(), true);
  });

  test('setAustraliaModeEnabled(false) after being on turns it back off', () => {
    setAustraliaModeEnabled(true);
    setAustraliaModeEnabled(false);
    assert.strictEqual(getAustraliaModeEnabled(), false);
  });

  test('opt-in semantics: only the literal string "true" enables it — any other stored value stays disabled', () => {
    store.set(LS_AUSTRALIA, 'false');
    assert.strictEqual(getAustraliaModeEnabled(), false);
    store.set(LS_AUSTRALIA, 'garbage');
    assert.strictEqual(getAustraliaModeEnabled(), false, 'defensive: fail closed (right-side up) on an unexpected stored value');
  });
});

describe('Disagreement alarm preference (getChaosEnabled/setChaosEnabled)', () => {
  let originalLocalStorage;
  let store;

  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
    store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  test('defaults to disabled when never set \u2014 the opposite of the confetti', () => {
    assert.strictEqual(getChaosEnabled(), false);
    assert.strictEqual(getConfettiEnabled(), true, 'the two extremes do not share a default');
  });

  test('setChaosEnabled(true) persists and getChaosEnabled reflects it', () => {
    setChaosEnabled(true);
    assert.strictEqual(store.get(LS_CHAOS), 'true');
    assert.strictEqual(getChaosEnabled(), true);
  });

  test('setChaosEnabled(false) after being on turns it back off', () => {
    setChaosEnabled(true);
    setChaosEnabled(false);
    assert.strictEqual(getChaosEnabled(), false);
  });

  test('opt-in semantics: only the literal string "true" enables it', () => {
    store.set(LS_CHAOS, 'garbage');
    assert.strictEqual(getChaosEnabled(), false, 'defensive: fail closed (quiet) on an unexpected stored value');
  });

  test('it has a key of its own, so it cannot be flipped by the confetti toggle', () => {
    assert.notStrictEqual(LS_CHAOS, LS_CONFETTI);
    setChaosEnabled(true);
    setConfettiEnabled(false);
    assert.strictEqual(getChaosEnabled(), true);
  });
});

describe('spectator preference is scoped per room (getSpectatorPref/setSpectatorPref)', () => {
  let originalLocalStorage;
  let store;

  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
    store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    };
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
  });

  test('defaults to voting (false) in a room never seen before', () => {
    assert.strictEqual(getSpectatorPref('ABC123'), false);
  });

  test('persists under a room-specific key', () => {
    setSpectatorPref('ABC123', true);
    assert.strictEqual(store.get('scrum_spectator_ABC123'), 'true');
    assert.strictEqual(getSpectatorPref('ABC123'), true);
  });

  test('sitting out one room does not make you a spectator in the next', () => {
    setSpectatorPref('ABC123', true);
    assert.strictEqual(getSpectatorPref('ABC123'), true);
    assert.strictEqual(
      getSpectatorPref('XYZ789'), false,
      'a single global flag used to follow you into every later room — and, replayed on ' +
      'reconnect, wiped the vote the grace window had just restored',
    );
  });

  test('switching back to voter clears it for that room only', () => {
    setSpectatorPref('ABC123', true);
    setSpectatorPref('XYZ789', true);
    setSpectatorPref('ABC123', false);
    assert.strictEqual(getSpectatorPref('ABC123'), false);
    assert.strictEqual(getSpectatorPref('XYZ789'), true);
  });

  test('no room id reads as voting and writes nothing', () => {
    setSpectatorPref('', true);
    setSpectatorPref(undefined, true);
    assert.strictEqual(store.size, 0);
    assert.strictEqual(getSpectatorPref(''), false);
    assert.strictEqual(getSpectatorPref(undefined), false);
  });

  test('opt-in semantics: only the literal string "true" counts', () => {
    store.set('scrum_spectator_ABC123', 'garbage');
    assert.strictEqual(getSpectatorPref('ABC123'), false, 'defensive: fail closed (voting) on an unexpected stored value');
  });
});

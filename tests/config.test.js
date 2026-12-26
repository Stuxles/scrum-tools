import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOM_THEMES, parseRoomTheme,
  DECKS, APP_NAME, APP_VERSION, PORT, CORS_ORIGIN, RECONNECT_GRACE_PERIOD_MS, TRUST_PROXY, parseTrustProxy,
  PARTICIPANT_GRACE_MS, parseParticipantGraceMinutes,
  SOCKET_RATE_LIMIT_MAX, SOCKET_RATE_LIMIT_WINDOW_MS,
  REST_RATE_LIMIT_GLOBAL_MAX, REST_RATE_LIMIT_GLOBAL_WINDOW_MS,
  REST_RATE_LIMIT_ROOM_MAX, REST_RATE_LIMIT_ROOM_WINDOW_MS,
  MASTER_GRACE_MS, ROOM_CLEANUP_INTERVAL_MS,
  MAX_ROOMS, MAX_PARTICIPANTS_PER_ROOM, parseLimit,
  parseCustomDeck, DECK_CARD_MAX_LENGTH, DECK_MAX_CARDS, DECK_MIN_CARDS,
  QR_CODE_SIZE_PX, QR_CODE_MARGIN,
} from '../src/config.js';
import { translations } from '../public/js/utils/i18n.js';

describe('Config & i18n Dictionary verification', () => {
  test('DECKS should contain standard, fibonacci, and tshirt decks with valid card choices', () => {
    assert.ok(DECKS.standard, 'Standard deck must exist');
    assert.ok(DECKS.fibonacci, 'Fibonacci deck must exist');
    assert.ok(DECKS.tshirt, 'T-Shirt deck must exist');

    for (const [deckName, cards] of Object.entries(DECKS)) {
      assert.ok(Array.isArray(cards), `${deckName} deck must be an array`);
      assert.ok(cards.length >= 2, `${deckName} deck must have at least 2 cards`);
      assert.ok(cards.includes('❓'), `${deckName} deck must contain the '❓' card`);
      assert.ok(cards.includes('☕'), `${deckName} deck must contain the '☕' coffee break card`);
    }
  });

  test('Config constants should have sensible defaults', () => {
    assert.ok(APP_NAME, 'APP_NAME must be defined');
    assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/, 'APP_VERSION must be sourced from package.json and look like semver');
    assert.ok(typeof PORT === 'number' || typeof PORT === 'string', 'PORT must be set');
    assert.ok(CORS_ORIGIN, 'CORS_ORIGIN must be defined');
    assert.strictEqual(RECONNECT_GRACE_PERIOD_MS, 30 * 60 * 1000, 'Grace period must be 30 minutes');
    assert.strictEqual(TRUST_PROXY, false, 'TRUST_PROXY must default to false when the env var is unset');
    assert.strictEqual(PARTICIPANT_GRACE_MS, 10 * 60 * 1000, 'Participant grace must default to 10 minutes');
  });

  test('centralized rate-limit, timer, and QR settings have sensible values', () => {
    assert.strictEqual(SOCKET_RATE_LIMIT_MAX, 35);
    assert.strictEqual(SOCKET_RATE_LIMIT_WINDOW_MS, 1000);

    assert.strictEqual(REST_RATE_LIMIT_GLOBAL_MAX, 300);
    assert.strictEqual(REST_RATE_LIMIT_GLOBAL_WINDOW_MS, 60_000);

    assert.strictEqual(REST_RATE_LIMIT_ROOM_MAX, 120);
    assert.strictEqual(REST_RATE_LIMIT_ROOM_WINDOW_MS, 60_000);
    assert.ok(
      REST_RATE_LIMIT_ROOM_MAX < REST_RATE_LIMIT_GLOBAL_MAX,
      'the per-room budget must stay tighter than the global per-IP ceiling',
    );

    assert.strictEqual(MASTER_GRACE_MS, 30 * 1000, 'SM role grace must be 30 seconds');
    assert.strictEqual(ROOM_CLEANUP_INTERVAL_MS, 24 * 60 * 60 * 1000, 'Room cleanup check must be 24 hours');

    assert.strictEqual(QR_CODE_SIZE_PX, 280);
    assert.strictEqual(QR_CODE_MARGIN, 4);
  });

  test('parseParticipantGraceMinutes: safe default and env override forms', () => {
    assert.strictEqual(parseParticipantGraceMinutes(undefined), 10, 'unset -> 10 minute default');
    assert.strictEqual(parseParticipantGraceMinutes(''), 10);
    assert.strictEqual(parseParticipantGraceMinutes('0'), 10, 'zero is not a valid override, falls back to default');
    assert.strictEqual(parseParticipantGraceMinutes('-5'), 10, 'negative is not valid, falls back to default');
    assert.strictEqual(parseParticipantGraceMinutes('not-a-number'), 10);
    assert.strictEqual(parseParticipantGraceMinutes('5'), 5, 'valid override is honored');
    assert.strictEqual(parseParticipantGraceMinutes('30'), 30);
  });

  test('parseLimit: capacity ceilings default on, and only a whole count overrides', () => {
    assert.strictEqual(MAX_ROOMS, 100, 'rooms are capped by default');
    assert.strictEqual(MAX_PARTICIPANTS_PER_ROOM, 50, 'participants per room are capped by default');

    assert.strictEqual(parseLimit(undefined, 100), 100, 'unset -> default');
    assert.strictEqual(parseLimit('', 100), 100, 'an empty env var is unset, not "no limit"');
    assert.strictEqual(parseLimit('  ', 100), 100);
    assert.strictEqual(parseLimit('0', 100), 0, 'an explicit 0 disables the cap');
    assert.strictEqual(parseLimit('250', 100), 250);
    assert.strictEqual(parseLimit('-5', 100), 100, 'negative is not valid');
    assert.strictEqual(parseLimit('1.5', 100), 100, 'a fraction is not a count');
    assert.strictEqual(parseLimit('lots', 100), 100);
  });

  test('parseTrustProxy: safe default and Express-recognized value forms', () => {
    assert.strictEqual(parseTrustProxy(undefined), false, 'unset -> false (untrusted, safe default)');
    assert.strictEqual(parseTrustProxy(''), false);
    assert.strictEqual(parseTrustProxy('true'), true);
    assert.strictEqual(parseTrustProxy('false'), false);
    assert.strictEqual(parseTrustProxy('1'), 1, 'numeric hop count is parsed to a Number');
    assert.strictEqual(parseTrustProxy('2'), 2);
    assert.strictEqual(parseTrustProxy('loopback'), 'loopback', 'named/CIDR values pass through for Express to interpret');
    assert.strictEqual(parseTrustProxy('10.0.0.1/8'), '10.0.0.1/8');
  });

  test('i18n translations dictionary should have matching keys between NL and EN', () => {
    assert.ok(translations.nl, 'Dutch translations dictionary must exist');
    assert.ok(translations.en, 'English translations dictionary must exist');

    const nlKeys = Object.keys(translations.nl).sort();
    const enKeys = Object.keys(translations.en).sort();

    assert.strictEqual(nlKeys.length, enKeys.length, `NL dictionary has ${nlKeys.length} keys but EN has ${enKeys.length}`);

    // Find missing keys in EN
    const missingInEn = nlKeys.filter(k => !translations.en[k]);
    assert.strictEqual(missingInEn.length, 0, `Keys missing in EN dictionary: ${missingInEn.join(', ')}`);

    // Find missing keys in NL
    const missingInNl = enKeys.filter(k => !translations.nl[k]);
    assert.strictEqual(missingInNl.length, 0, `Keys missing in NL dictionary: ${missingInNl.join(', ')}`);
  });
});

describe('parseCustomDeck (shared custom-deck validation)', () => {
  test('trims, caps each label and drops blanks', () => {
    assert.deepStrictEqual(
      parseCustomDeck(['  1 ', '2', '', '   ', 'EENHEELLANGEKAART']),
      ['1', '2', 'EENHEELLAN'],
      'labels are capped at DECK_CARD_MAX_LENGTH',
    );
    assert.strictEqual(parseCustomDeck(['EENHEELLANGEKAART'])[0].length, DECK_CARD_MAX_LENGTH);
    assert.deepStrictEqual(parseCustomDeck(['Misschien wel']), ['Misschien'], 'no space left by the cut, or nobody can vote it');
  });

  test('drops duplicates — two cards with the same value cannot be told apart', () => {
    // `selectVoteCard()` matches on the card's value, and the value is the
    // only handle a vote has, so a duplicate lit up both buttons at once.
    assert.deepStrictEqual(parseCustomDeck(['5', '5', '8']), ['5', '8']);
    assert.deepStrictEqual(parseCustomDeck([' 5', '5 ', '5']), ['5'], 'deduped after trimming');
  });

  test('caps the number of cards', () => {
    const many = Array.from({ length: 50 }, (_, i) => String(i));
    assert.strictEqual(parseCustomDeck(many).length, DECK_MAX_CARDS);
  });

  test('deduping happens before the minimum is checked, so it can fail the deck', () => {
    assert.ok(
      parseCustomDeck(['5', '5']).length < DECK_MIN_CARDS,
      'a deck of one card twice is a deck of one card, and callers must reject it',
    );
  });

  test('non-array and empty input yield an empty deck rather than throwing', () => {
    for (const input of [undefined, null, 'niet-een-array', 42, {}, []]) {
      assert.deepStrictEqual(parseCustomDeck(input), [], `handles ${JSON.stringify(input) ?? 'undefined'}`);
    }
  });
});

describe('room themes', () => {
  test('match the themes the picker offers', async () => {
    const { ORDER } = await import('../public/js/theme.js');
    assert.deepStrictEqual(ROOM_THEMES, ORDER);
  });

  test('anything else is not a room theme', () => {
    for (const junk of ['random', 'coral', '', null, undefined, 'constructor', '__proto__', 42]) {
      assert.strictEqual(parseRoomTheme(junk), null, `for ${String(junk)}`);
    }
    assert.strictEqual(parseRoomTheme('paper'), 'paper');
  });
});

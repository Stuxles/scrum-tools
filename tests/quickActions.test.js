import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QUICK_ACTION_TEMPLATE,
  QUICK_ACTION_TEMPLATE_MAX,
  cleanQuickActionTemplate,
  estimateCards,
  fillQuickActionTemplate,
  suggestQuickActionValue,
} from '../public/js/utils/quickActions.js';

const STANDARD = ['0','1','2','3','4','5','6','8','12','16','24','32','40','♾️','❓','☕'];
const voted = (...votes) => votes.map(v => ({ hasVoted: true, vote: v }));

describe('estimateCards', () => {
  test('drops the cards that are no estimate, keeps deck order', () => {
    assert.deepStrictEqual(estimateCards(STANDARD), STANDARD.slice(0, 13));
    assert.deepStrictEqual(estimateCards(['XS', 'S', 'M', '❓', '☕']), ['XS', 'S', 'M']);
  });

  test('a missing deck is an empty list', () => {
    assert.deepStrictEqual(estimateCards(undefined), []);
  });
});

const FIBONACCI = ['0','1','2','3','5','8','13','21','34','55','89','❓','☕'];

describe('suggestQuickActionValue', () => {
  test('the deck card closest to the average', () => {
    // 8, 5, 5 average 6, which is a card on the standard deck.
    assert.strictEqual(suggestQuickActionValue(voted('8', '5', '5'), STANDARD), '6');
    // 3, 5, 12 average 6.67: 6 is 0.67 away, 8 is 1.33.
    assert.strictEqual(suggestQuickActionValue(voted('3', '5', '12'), STANDARD), '6');
  });

  test('the nearest card, not the most picked', () => {
    // 5 was picked twice, but 5, 5, 24, 24 average 14.5: 16 is 1.5 away, 12 is 2.5.
    assert.strictEqual(suggestQuickActionValue(voted('5', '5', '24', '24'), STANDARD), '16');
  });

  test('the same average lands on a different card per deck', () => {
    // 8, 5, 5 average 6: a card on the standard deck, between 5 and 8 on Fibonacci.
    assert.strictEqual(suggestQuickActionValue(voted('8', '5', '5'), FIBONACCI), '5');
  });

  test('exactly halfway goes to the higher card', () => {
    // 4 and 5 average 4.5: both 0.5 away.
    assert.strictEqual(suggestQuickActionValue(voted('4', '5'), STANDARD), '5');
    // 2 and 3 average 2.5 on Fibonacci: both 0.5 away.
    assert.strictEqual(suggestQuickActionValue(voted('2', '3'), FIBONACCI), '3');
  });

  test('a tie is the higher card whatever order a custom deck is in', () => {
    assert.strictEqual(suggestQuickActionValue(voted('4', '5'), ['5', '4', '?']), '5');
  });

  test('"no idea" and "break" do not pull the average', () => {
    assert.strictEqual(suggestQuickActionValue(voted('❓', '❓', '☕', '2'), STANDARD), '2');
  });

  test('null when nobody voted an estimate', () => {
    assert.strictEqual(suggestQuickActionValue(voted('❓', '☕'), STANDARD), null);
    assert.strictEqual(suggestQuickActionValue([{ hasVoted: false, vote: null }], STANDARD), null);
    assert.strictEqual(suggestQuickActionValue([], STANDARD), null);
  });

  test('a deck of labels has no average: the card picked most, tie to the higher', () => {
    assert.strictEqual(suggestQuickActionValue(voted('M', 'L', 'M'), ['S', 'M', 'L', '❓']), 'M');
    assert.strictEqual(suggestQuickActionValue(voted('S', 'L'), ['S', 'M', 'L', '❓']), 'L');
  });
});

describe('fillQuickActionTemplate', () => {
  test('the default template gives GitLab one quick action per line, estimate and weight alike', () => {
    // GitLab only runs several quick actions when each is on its own line.
    assert.strictEqual(
      fillQuickActionTemplate(DEFAULT_QUICK_ACTION_TEMPLATE, '8'),
      '/estimate 8h\n/weight 8\n/status "Impact bekend"',
    );
  });

  test('leaves everything but {value} as typed', () => {
    assert.strictEqual(fillQuickActionTemplate('/label ~"$1" {value}', '3'), '/label ~"$1" 3');
  });

  test('a template without {value} comes back unchanged', () => {
    assert.strictEqual(fillQuickActionTemplate('/status "done"', '5'), '/status "done"');
  });
});

describe('cleanQuickActionTemplate', () => {
  test('trims and caps', () => {
    assert.strictEqual(cleanQuickActionTemplate('  /weight {value}  '), '/weight {value}');
    assert.strictEqual(cleanQuickActionTemplate('x'.repeat(500)).length, QUICK_ACTION_TEMPLATE_MAX);
  });

  test('Windows line endings become \\n', () => {
    assert.strictEqual(cleanQuickActionTemplate('/weight {value}\r\n/estimate {value}h'), '/weight {value}\n/estimate {value}h');
  });

  test('nothing stored is an empty string', () => {
    assert.strictEqual(cleanQuickActionTemplate(null), '');
  });
});

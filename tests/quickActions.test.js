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

describe('suggestQuickActionValue', () => {
  test('the card picked most', () => {
    assert.strictEqual(suggestQuickActionValue(voted('3', '5', '5', '8'), STANDARD), '5');
  });

  test('a tie goes to the higher card', () => {
    assert.strictEqual(suggestQuickActionValue(voted('3', '8', '3', '8'), STANDARD), '8');
  });

  test('"no idea" and "break" never win, however many picked them', () => {
    assert.strictEqual(suggestQuickActionValue(voted('❓', '❓', '☕', '2'), STANDARD), '2');
  });

  test('null when nobody voted an estimate', () => {
    assert.strictEqual(suggestQuickActionValue(voted('❓', '☕'), STANDARD), null);
    assert.strictEqual(suggestQuickActionValue([{ hasVoted: false, vote: null }], STANDARD), null);
    assert.strictEqual(suggestQuickActionValue([], STANDARD), null);
  });

  test('a vote that is not in the deck is ignored', () => {
    assert.strictEqual(suggestQuickActionValue(voted('7', '7', '3'), STANDARD), '3');
  });

  test('works for a deck of labels', () => {
    assert.strictEqual(suggestQuickActionValue(voted('M', 'L', 'M'), ['S', 'M', 'L', '❓']), 'M');
  });
});

describe('fillQuickActionTemplate', () => {
  test('the default template gives GitLab one quick action per line, estimate and weight alike', () => {
    // GitLab only runs several quick actions when each is on its own line.
    assert.strictEqual(
      fillQuickActionTemplate(DEFAULT_QUICK_ACTION_TEMPLATE, '8'),
      '/estimate 8h\n/weight 8\n/status "in progress"',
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

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommit, summaryFromBody, buildNotes, buildTitle } from '../.github/scripts/release-notes.js';

describe('parseCommit', () => {
  test('reads the PR title from a merge commit body', () => {
    assert.deepEqual(
      parseCommit('Merge pull request #65 from Stuxles/feat/x', 'feat(quick-actions): preset the card closest to the average\n'),
      { type: 'feat', breaking: false, text: 'Preset the card closest to the average', pr: 65 });
  });

  test('asks for the PR title when the merge body is empty', () => {
    const titles = { 66: 'feat(index): link to GitHub and release notes' };
    assert.deepEqual(
      parseCommit('Merge pull request #66 from Stuxles/feat/x', '', n => titles[n]),
      { type: 'feat', breaking: false, text: 'Link to GitHub and release notes', pr: 66 });
  });

  test('prefers the PR title over a merge body that was edited', () => {
    assert.equal(
      parseCommit('Merge pull request #7 from a/b', 'some text', () => 'fix: the real title').text,
      'The real title');
  });

  test('reads a direct push from its subject', () => {
    assert.deepEqual(parseCommit('fix: keep the seat (#12)'), { type: 'fix', breaking: false, text: 'Keep the seat', pr: null });
  });

  test('marks a breaking change', () => {
    assert.equal(parseCommit('feat!: drop the old deck').breaking, true);
  });

  test('ignores a subject that is not a Conventional Commit', () => {
    assert.equal(parseCommit('Update README'), null);
  });
});

describe('summaryFromBody', () => {
  const body = [
    '<!-- claude-projects-attribution: {} -->',
    '_[project thread](https://example.test)_',
    '',
    '## What this changes',
    '',
    'The picker now starts on the nearest card.',
    '',
    'Second paragraph.',
    '',
    '## How it was verified',
    '',
    'Tests.',
  ].join('\n');

  test('takes the first paragraph of "What this changes"', () => {
    assert.equal(summaryFromBody(body), 'The picker now starts on the nearest card.');
  });

  test('keeps the list a paragraph ending in a colon announces', () => {
    assert.equal(summaryFromBody('## What this changes\n\nIt now:\n\n- does a\n- does b\n\nMore.'), 'It now:\n\n- does a\n- does b');
  });

  test('falls back to the first plain paragraph without the heading', () => {
    assert.equal(summaryFromBody('_by someone_\n\nJust a body.'), 'Just a body.');
  });

  test('is empty for an empty body', () => {
    assert.equal(summaryFromBody(''), '');
    assert.equal(summaryFromBody(null), '');
  });
});

describe('buildNotes and buildTitle', () => {
  const feat = { type: 'feat', breaking: false, text: 'Add a link', pr: 66 };
  const chore = { type: 'chore', breaking: false, text: 'Bump deps', pr: 67 };

  test('one PR: title carries it, notes hold title and summary', () => {
    assert.equal(buildTitle('v1.22.0', [feat, chore]), 'v1.22.0: Add a link');
    assert.equal(
      buildNotes([feat, chore], { summaries: { 66: 'Two links in the corner.' }, compareUrl: 'https://x/compare' }),
      '**Add a link** (#66)\n\nTwo links in the corner.\n\n[All changes](https://x/compare)\n');
  });

  test('chore and friends are left out', () => {
    assert.equal(buildNotes([chore]), 'Maintenance only, nothing you will notice in the app.\n');
  });

  test('two PRs in one bump: plain tag as title, both listed', () => {
    const fix = { type: 'fix', breaking: false, text: 'Fix a seat', pr: 68 };
    assert.equal(buildTitle('v1.22.1', [feat, fix]), 'v1.22.1');
    assert.equal(buildNotes([feat, fix]), '**Add a link** (#66)\n\n**Fix a seat** (#68)\n');
  });
});

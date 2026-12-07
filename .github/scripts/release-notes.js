/**
 * Release notes for a version bump, written for the people who use the app.
 *
 * Every merged feat/fix PR bumps the version, so a release is nearly always
 * one PR. Its note is that PR's title without the Conventional Commits
 * prefix, plus the opening paragraph of the PR's "What this changes"
 * section. chore/docs/ci/test/refactor/style/perf merges bump nothing and
 * get no release; if one rides along in a bump (two merges seconds apart
 * can share one), it is left out of the note.
 *
 * Usage (from the version-bump job, tags fetched, GH_TOKEN set):
 *   node .github/scripts/release-notes.js title|notes <tag> [previous-tag] [owner/repo]
 * prints the release title, or its Markdown notes, on stdout. Without a repo, or if the PR can't be read,
 * the note is the title alone.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HEADER = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/;
const SHOWN = new Set(['feat', 'fix']);

/**
 * One change from the first-parent history. A merge commit's subject is
 * "Merge pull request #N from …"; its body usually starts with the PR title,
 * but the merge dialog lets that be cleared (v1.22.0 shipped as "Maintenance
 * only" that way), so `prTitle(n)` is asked first when given. A direct push
 * is its own subject.
 * @returns {{ type: string, breaking: boolean, text: string, pr: number|null } | null}
 */
export function parseCommit(subject, body = '', prTitle = () => '') {
  let title = subject.trim();
  let pr = null;
  const merge = title.match(/^Merge pull request #(\d+)\b/);
  if (merge) {
    pr = Number(merge[1]);
    title = (prTitle(pr) || String(body ?? '').trim().split('\n')[0] || '').trim();
  }
  const m = title.match(HEADER);
  if (!m) return null;
  const text = m[3].replace(/\s*\(#\d+\)$/, '');
  return {
    type: m[1].toLowerCase(),
    breaking: Boolean(m[2]),
    text: text.charAt(0).toUpperCase() + text.slice(1),
    pr,
  };
}

/**
 * The opening paragraph of a PR body's "What this changes" section, or of
 * the body itself when it has no such heading. HTML comments, headings and
 * the italic attribution line are skipped.
 */
export function summaryFromBody(body = '') {
  const text = String(body ?? '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const section = text.match(/^##\s+What this changes\s*\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/m);
  const paragraphs = (section ? section[1] : text).split(/\n\s*\n/).map(p => p.trim());
  const i = paragraphs.findIndex(p => p && !p.startsWith('#') && !/^_.*_$/.test(p));
  if (i < 0) return '';
  // "…so the picker now does this:" announces the list after it.
  return paragraphs[i].endsWith(':') && paragraphs[i + 1]
    ? `${paragraphs[i]}\n\n${paragraphs[i + 1]}`
    : paragraphs[i];
}

/**
 * Markdown for the changes in one release. Only feat and fix are shown;
 * `summaries` maps a PR number to its summary paragraph.
 */
export function buildNotes(changes, { summaries = {}, compareUrl } = {}) {
  const shown = changes.filter(c => c && SHOWN.has(c.type));
  const parts = shown.map(c => {
    const head = `**${c.text}**${c.breaking ? ' (breaking change)' : ''}${c.pr ? ` (#${c.pr})` : ''}`;
    const summary = c.pr && summaries[c.pr];
    return summary ? `${head}\n\n${summary}` : head;
  });
  if (!parts.length) parts.push('Maintenance only, nothing you will notice in the app.');
  if (compareUrl) parts.push(`[All changes](${compareUrl})`);
  return parts.join('\n\n') + '\n';
}

/** Release title: the tag, and the change when there is exactly one. */
export function buildTitle(tag, changes) {
  const shown = changes.filter(c => c && SHOWN.has(c.type));
  return shown.length === 1 ? `${tag}: ${shown[0].text}` : tag;
}

/** The PR's title and body from the API, or empty strings if unreadable. */
function readPr(repo, pr) {
  try {
    const out = execFileSync('gh', ['api', `repos/${repo}/pulls/${pr}`, '--jq', '{title, body}'], { encoding: 'utf8' });
    const { title, body } = JSON.parse(out);
    return { title: title || '', body: body || '' };
  } catch {
    return { title: '', body: '' };
  }
}

function readHistory(from, to, prTitle) {
  const range = from ? `${from}..${to}` : to;
  const raw = execFileSync('git', ['log', '--first-parent', '--format=%s%x1f%b%x1e', range], { encoding: 'utf8' });
  return raw.split('\x1e')
    .map(r => r.trim())
    .filter(Boolean)
    .map(r => { const [s, b] = r.split('\x1f'); return parseCommit(s, b, prTitle); })
    .reverse();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, tag, prev, repo] = process.argv.slice(2);
  if (!['title', 'notes'].includes(mode) || !tag) {
    console.error('usage: release-notes.js title|notes <tag> [previous-tag] [owner/repo]');
    process.exit(2);
  }
  const prs = new Map();
  const pr = n => {
    if (!prs.has(n)) prs.set(n, repo ? readPr(repo, n) : { title: '', body: '' });
    return prs.get(n);
  };
  const changes = readHistory(prev, tag, n => pr(n).title);
  if (mode === 'title') {
    process.stdout.write(buildTitle(tag, changes) + '\n');
  } else {
    const summaries = {};
    if (repo) {
      for (const c of changes) {
        if (c && c.pr && SHOWN.has(c.type)) summaries[c.pr] = summaryFromBody(pr(c.pr).body);
      }
    }
    const compareUrl = prev && repo ? `https://github.com/${repo}/compare/${prev}...${tag}` : undefined;
    process.stdout.write(buildNotes(changes, { summaries, compareUrl }));
  }
}

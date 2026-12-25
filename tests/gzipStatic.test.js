import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import request from 'supertest';
import { gzipStatic } from '../src/utils/gzipStatic.js';

const root = fileURLToPath(new URL('../public', import.meta.url));
const read = name => readFileSync(`${root}/${name}`, 'utf8');
const app = express();
app.use(gzipStatic(root));
app.use(express.static(root));

describe('gzipStatic', () => {
  test('serves pages, styles and scripts gzipped and unchanged', async () => {
    for (const [url, name, type] of [
      ['/', 'index.html', /text\/html/],
      ['/room.html?id=ABCDEF', 'room.html', /text\/html/],
      ['/style.css', 'style.css', /text\/css/],
      ['/js/main.js', 'js/main.js', /javascript/],
    ]) {
      const res = await request(app).get(url).set('Accept-Encoding', 'gzip').buffer(true)
        .parse((r, done) => { let s = ''; r.setEncoding('utf8'); r.on('data', d => { s += d; }); r.on('end', () => done(null, s)); });
      assert.strictEqual(res.status, 200, url);
      assert.strictEqual(res.headers['content-encoding'], 'gzip', url);
      assert.match(res.headers['content-type'], type, url);
      assert.strictEqual(res.body, read(name), url);
    }
  });

  test('answers 304 when the browser already has the file', async () => {
    const first = await request(app).get('/style.css').set('Accept-Encoding', 'gzip');
    const again = await request(app).get('/style.css')
      .set('Accept-Encoding', 'gzip').set('If-None-Match', first.headers.etag);
    assert.strictEqual(again.status, 304);
  });

  test('sends plain text to a client without gzip, and marks the reply as varying', async () => {
    const res = await request(app).get('/style.css').set('Accept-Encoding', 'identity');
    assert.strictEqual(res.headers['content-encoding'], undefined);
    assert.match(res.headers.vary, /Accept-Encoding/);
    assert.strictEqual(res.text, read('style.css'));
  });

  test('serves nothing from outside the folder', async () => {
    for (const url of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js']) {
      const res = await request(app).get(url).set('Accept-Encoding', 'gzip');
      assert.ok(res.status >= 400, `${url} gave ${res.status}`);
    }
  });
});

test('pages load nothing from another site, and every font file exists', () => {
  for (const name of ['index.html', 'room.html', 'presenter.html', 'style.css', 'themes.css', 'fonts.css']) {
    assert.doesNotMatch(read(name), /@import|<(link|script|img)[^>]+(href|src)="(https?:)?\/\/|url\(['"]?(https?:)?\/\//, name);
  }
  const fonts = [...read('fonts.css').matchAll(/url\('([^']+)'\)/g)].map(m => m[1]);
  assert.ok(fonts.length);
  for (const url of fonts) assert.ok(existsSync(root + url), url);
});

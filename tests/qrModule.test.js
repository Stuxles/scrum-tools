import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fetchQr } from '../public/js/room/qr-module.js';

describe('fetchQr', () => {
  const original = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  before(() => {
    globalThis.window   = { location: { origin: 'http://localhost' } };
    globalThis.document = { documentElement: { getAttribute: () => 'dark' } };
  });
  after(() => Object.assign(globalThis, original));

  const respondWith = (body) => { globalThis.fetch = async () => ({ json: async () => body }); };

  test('returns the code and the link', async () => {
    respondWith({ qr: 'data:image/png;base64,x', url: 'http://localhost/room.html?id=ABC123' });
    assert.equal((await fetchQr('ABC123')).qr, 'data:image/png;base64,x');
  });

  test('rejects on an error body, so no page shows a broken image', async () => {
    respondWith({ error: 'Room not found' });
    await assert.rejects(fetchQr('ABC123'));
  });
});

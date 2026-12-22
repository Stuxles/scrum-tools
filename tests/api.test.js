import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import apiRouter from '../src/routes/api.js';
import { rooms, deleteRoom } from '../src/store/rooms.js';
import { APP_VERSION } from '../src/config.js';

const app = express();
app.use(express.json());
app.use('/api', apiRouter);
app.get('/health', (req, res, next) => { req.url = '/health'; apiRouter(req, res, next); });

describe('REST API Routes (/api & /health)', () => {
  beforeEach(() => {
    for (const key of Object.keys(rooms)) {
      deleteRoom(key);
    }
  });

  after(() => {
    for (const key of Object.keys(rooms)) {
      deleteRoom(key);
    }
  });

  test('GET /api/config should return app name and version', async () => {
    const res = await request(app).get('/api/config');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.appName);
    assert.strictEqual(res.body.version, APP_VERSION);
    assert.match(res.body.version, /^\d+\.\d+\.\d+$/, 'version must look like semver');
  });

  test('GET /health should return ok status', async () => {
    const res = await request(app).get('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
  });

  test('GET /api/rooms/:id should return 404 if room does not exist', async () => {
    const res = await request(app).get('/api/rooms/NONEXISTENT');
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error, 'Room not found');
  });

  test('GET /api/rooms/:id should return room info if room exists', async () => {
    rooms['TEST01'] = { id: 'TEST01', name: 'Sprint Planning', participants: {} };
    const res = await request(app).get('/api/rooms/TEST01');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.exists, true);
    assert.strictEqual(res.body.name, 'Sprint Planning');
  });

  test('GET /api/rooms/:id finds a room when the code is typed in lowercase', async () => {
    rooms['ABC123'] = { id: 'ABC123', name: 'Lowercase Lookup', participants: {} };
    const res = await request(app).get('/api/rooms/abc123');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.name, 'Lowercase Lookup');
  });

  test('GET /api/rooms/:id/qr finds a room by a lowercase code and links the canonical id', async () => {
    rooms['QRCASE'] = { id: 'QRCASE', name: 'QR Case', participants: {} };
    const res = await request(app).get('/api/rooms/qrcase/qr');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.url.endsWith('/room.html?id=QRCASE'));
  });

  test('GET /api/rooms/:id/qr should return 404 if room does not exist', async () => {
    const res = await request(app).get('/api/rooms/NONEXISTENT/qr');
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error, 'Room not found');
  });

  test('GET /api/rooms/:id/qr should generate base64 QR PNG image when room exists', async () => {
    rooms['TEST02'] = { id: 'TEST02', name: 'QR Room', participants: {} };
    const res = await request(app).get('/api/rooms/TEST02/qr?baseUrl=http://localhost:3000&theme=dark');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.qr.startsWith('data:image/png;base64,'), 'Should return Base64 PNG data URL');
    assert.ok(res.body.url.includes('TEST02'));
  });

  test('GET /api/rooms/:id/qr colours the code for each picker theme and falls back to dark', async () => {
    rooms['QRTHEME'] = { id: 'QRTHEME', name: 'QR Theme', participants: {} };
    // A fixed host, so the encoded link is the same every call and only the
    // colours can tell two codes apart.
    const qrFor = async (theme) =>
      (await request(app).get(`/api/rooms/QRTHEME/qr?theme=${theme}`).set('Host', 'poker.example.com')).body.qr;

    const dark = await qrFor('dark');
    const seen = new Set([dark]);
    for (const theme of ['light', 'flow', 'flow-dark', 'table', 'paper', 'blueprint']) {
      const qr = await qrFor(theme);
      assert.ok(!seen.has(qr), `${theme} should get its own colours, not another theme's`);
      seen.add(qr);
    }
    // Inherited keys are not themes: without the own-property check these
    // would index into Object.prototype and hand QRCode a function.
    for (const junk of ['bogus', 'constructor', '__proto__']) {
      assert.strictEqual(await qrFor(junk), dark, `for ${junk}`);
    }
  });

  test('GET /api/rooms/:id/qr honours a baseUrl that matches the requested host', async () => {
    rooms['TEST03'] = { id: 'TEST03', name: 'QR Room', participants: {} };
    const res = await request(app)
      .get('/api/rooms/TEST03/qr?baseUrl=https://poker.example.com')
      .set('Host', 'poker.example.com');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.url, 'https://poker.example.com/room.html?id=TEST03');
  });

  test('GET /api/rooms/:id/qr ignores a baseUrl pointing at a foreign host', async () => {
    rooms['TEST04'] = { id: 'TEST04', name: 'QR Room', participants: {} };
    const res = await request(app)
      .get('/api/rooms/TEST04/qr?baseUrl=https://evil.example/phish')
      .set('Host', 'poker.example.com');

    assert.strictEqual(res.status, 200);
    assert.ok(!res.body.url.includes('evil.example'), 'must never mint a QR aimed at an untrusted host');
    assert.strictEqual(res.body.url, 'http://poker.example.com/room.html?id=TEST04');
  });

  test('GET /api/rooms/:id/qr strips any path or query smuggled into baseUrl', async () => {
    rooms['TEST05'] = { id: 'TEST05', name: 'QR Room', participants: {} };
    const res = await request(app)
      .get(`/api/rooms/TEST05/qr?baseUrl=${encodeURIComponent('https://poker.example.com/evil?x=1#y')}`)
      .set('Host', 'poker.example.com');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.url, 'https://poker.example.com/room.html?id=TEST05');
  });

  test('GET /api/rooms/:id/qr survives a repeated baseUrl parameter instead of throwing', async () => {
    rooms['TEST06'] = { id: 'TEST06', name: 'QR Room', participants: {} };
    const res = await request(app)
      .get('/api/rooms/TEST06/qr?baseUrl=http://a.example&baseUrl=http://b.example')
      .set('Host', 'poker.example.com');

    assert.strictEqual(res.status, 200, 'an array-valued query param must not blow up the handler');
    assert.strictEqual(res.body.url, 'http://poker.example.com/room.html?id=TEST06');
  });

  test('GET /api/rooms/:id/qr ignores spoofed X-Forwarded-Host when trust proxy is off', async () => {
    rooms['TEST07'] = { id: 'TEST07', name: 'QR Room', participants: {} };
    const res = await request(app)
      .get('/api/rooms/TEST07/qr?baseUrl=https://evil.example')
      .set('Host', 'poker.example.com')
      .set('X-Forwarded-Host', 'evil.example')
      .set('X-Forwarded-Proto', 'https');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.url, 'http://poker.example.com/room.html?id=TEST07');
  });

  test('GET /api/rooms/:id/qr honours X-Forwarded-Host when trust proxy is enabled', async () => {
    const proxiedApp = express();
    proxiedApp.set('trust proxy', 1);
    proxiedApp.use('/api', apiRouter);

    rooms['TEST08'] = { id: 'TEST08', name: 'QR Room', participants: {} };
    const res = await request(proxiedApp)
      .get('/api/rooms/TEST08/qr')
      .set('Host', '127.0.0.1:3000')
      .set('X-Forwarded-Host', 'poker.example.com')
      .set('X-Forwarded-Proto', 'https');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.url, 'https://poker.example.com/room.html?id=TEST08');
  });
});

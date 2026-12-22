import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { Server } from 'socket.io';
import { io as ioc } from 'socket.io-client';
import { isOriginAllowed, originGuard } from '../src/utils/requestOrigin.js';
import { parseCorsOrigin } from '../src/config.js';

describe('parseCorsOrigin', () => {
  test('unset or empty means own pages only', () => {
    assert.deepStrictEqual(parseCorsOrigin(undefined), []);
    assert.deepStrictEqual(parseCorsOrigin(''), []);
    assert.deepStrictEqual(parseCorsOrigin('   '), []);
  });

  test('a list is split, trimmed and loses trailing slashes', () => {
    assert.deepStrictEqual(parseCorsOrigin('https://a.example/, https://b.example'),
      ['https://a.example', 'https://b.example']);
  });

  test('* anywhere in the list opens it up', () => {
    assert.strictEqual(parseCorsOrigin('*'), '*');
    assert.strictEqual(parseCorsOrigin('https://a.example,*'), '*');
  });
});

describe('isOriginAllowed', () => {
  const config = { allowed: [], publicUrl: 'https://poker.example' };

  test('no Origin header (not a browser page) is allowed', () => {
    assert.ok(isOriginAllowed({ host: 'poker.example' }, config));
  });

  test('a page from the host the request came in on is allowed', () => {
    assert.ok(isOriginAllowed({ origin: 'http://localhost:3000', host: 'localhost:3000' }, config));
  });

  test('behind a proxy, X-Forwarded-Host counts as the own host', () => {
    assert.ok(isOriginAllowed(
      { origin: 'https://poker.lan', host: '127.0.0.1:3000', forwardedHost: 'poker.lan' }, config));
  });

  test('the origin of PUBLIC_URL is allowed even when Host differs', () => {
    assert.ok(isOriginAllowed({ origin: 'https://poker.example', host: '172.17.0.2:3000' }, config));
  });

  test('a foreign page is refused', () => {
    assert.ok(!isOriginAllowed({ origin: 'https://evil.example', host: 'poker.example' }, config));
  });

  test('a lookalike host is not the own host', () => {
    assert.ok(!isOriginAllowed({ origin: 'https://poker.example.evil.example', host: 'poker.example' }, config));
  });

  test('a garbage Origin is refused', () => {
    assert.ok(!isOriginAllowed({ origin: 'not a url', host: 'poker.example' }, config));
  });

  test('CORS_ORIGIN entries are allowed', () => {
    assert.ok(isOriginAllowed({ origin: 'https://wiki.example', host: 'poker.example' },
      { ...config, allowed: ['https://wiki.example'] }));
  });

  test('CORS_ORIGIN=* allows everything', () => {
    assert.ok(isOriginAllowed({ origin: 'https://evil.example', host: 'poker.example' },
      { ...config, allowed: '*' }));
  });
});

describe('originGuard on a real Socket.IO server', () => {
  let httpServer;
  let ioServer;
  let port;
  const clients = [];

  before(() => new Promise((resolve) => {
    httpServer = http.createServer();
    ioServer = new Server(httpServer, {
      allowRequest: originGuard({ allowed: [], publicUrl: 'https://poker.example' }),
    });
    httpServer.listen(0, '127.0.0.1', () => {
      port = httpServer.address().port;
      resolve();
    });
  }));

  after(() => {
    for (const c of clients) c.disconnect();
    ioServer.close();
    httpServer.close();
  });

  function connect(origin, transports) {
    const client = ioc(`http://127.0.0.1:${port}`, {
      forceNew: true, reconnection: false, transports,
      extraHeaders: origin ? { Origin: origin } : {},
    });
    clients.push(client);
    return new Promise((resolve) => {
      client.once('connect', () => resolve('connected'));
      client.once('connect_error', () => resolve('refused'));
    });
  }

  for (const transport of ['websocket', 'polling']) {
    test(`${transport}: a foreign page is refused`, async () => {
      assert.strictEqual(await connect('https://evil.example', [transport]), 'refused');
    });

    test(`${transport}: the app's own origin connects`, async () => {
      assert.strictEqual(await connect('https://poker.example', [transport]), 'connected');
    });
  }

  test('a client without an Origin header connects', async () => {
    assert.strictEqual(await connect(null, ['websocket']), 'connected');
  });

  test('a spoofed X-Forwarded-Host is ignored when trustProxy is off', async () => {
    const client = ioc(`http://127.0.0.1:${port}`, {
      forceNew: true, reconnection: false, transports: ['websocket'],
      extraHeaders: { Origin: 'https://evil.example', 'X-Forwarded-Host': 'evil.example' },
    });
    clients.push(client);
    const result = await new Promise((resolve) => {
      client.once('connect', () => resolve('connected'));
      client.once('connect_error', () => resolve('refused'));
    });
    assert.strictEqual(result, 'refused');
  });
});

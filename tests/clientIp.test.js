import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { forwardedClientIp } from '../src/utils/clientIp.js';

describe('forwardedClientIp (per-IP room cap behind proxies)', () => {
  const direct = '10.0.0.2';

  test('TRUST_PROXY off ignores X-Forwarded-For entirely', () => {
    assert.strictEqual(forwardedClientIp('6.6.6.6', direct, false), direct);
    assert.strictEqual(forwardedClientIp('6.6.6.6', direct, 0), direct);
  });

  test('no header falls back to the direct connection', () => {
    assert.strictEqual(forwardedClientIp(undefined, direct, 1), direct);
    assert.strictEqual(forwardedClientIp('  ', direct, 2), direct);
  });

  test('one hop: the entry the trusted proxy appended, not what the client sent', () => {
    // Client sent a fake XFF; nginx appended the real address.
    assert.strictEqual(forwardedClientIp('6.6.6.6, 1.2.3.4', direct, 1), '1.2.3.4');
  });

  test('two hops (CDN + local proxy): second from the right', () => {
    // fake, client (added by the CDN), CDN edge (added by nginx)
    assert.strictEqual(forwardedClientIp('6.6.6.6, 1.2.3.4, 9.9.9.9', direct, 2), '1.2.3.4');
  });

  test('a chain shorter than the hop count gives the leftmost entry, like Express', () => {
    assert.strictEqual(forwardedClientIp('1.2.3.4', direct, 3), '1.2.3.4');
  });

  test('true trusts every hop: the leftmost entry', () => {
    assert.strictEqual(forwardedClientIp('1.2.3.4, 9.9.9.9', direct, true), '1.2.3.4');
  });

  test('a named or CIDR setting keeps the rightmost entry', () => {
    assert.strictEqual(forwardedClientIp('6.6.6.6, 1.2.3.4', direct, 'loopback'), '1.2.3.4');
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import {
  DEFAULT_TIMEOUT_MS,
  checkForward,
  formatEndpoint,
  formatResult,
  parseEndpoint,
  parseTimeout,
} from '../src/check.ts';

test('parses host and port', () => {
  assert.deepEqual(parseEndpoint('localhost:5432'), { host: 'localhost', port: 5432 });
});

test('parses bracketed IPv6 host', () => {
  assert.deepEqual(parseEndpoint('[::1]:22'), { host: '::1', port: 22 });
});

test('rejects missing port separator', () => {
  assert.throws(() => parseEndpoint('localhost'), /expected host:port/);
});

test('rejects invalid port values', () => {
  assert.throws(() => parseEndpoint('localhost:0'), /port out of range/);
  assert.throws(() => parseEndpoint('localhost:abc'), /port must be numeric/);
});

test('uses the default timeout', () => {
  assert.equal(parseTimeout(undefined), DEFAULT_TIMEOUT_MS);
});

test('converts seconds to milliseconds', () => {
  assert.equal(parseTimeout('2'), 2000);
  assert.equal(parseTimeout('0.25'), 250);
});

test('rejects invalid timeout values', () => {
  assert.throws(() => parseTimeout('0'), /positive/);
  assert.throws(() => parseTimeout('0.05'), /at least/);
  assert.throws(() => parseTimeout('90'), /at most/);
});

test('formats endpoints and results', () => {
  assert.equal(formatEndpoint({ host: '::1', port: 22 }), '[::1]:22');
  const human = formatResult({
    endpoint: { host: 'localhost', port: 5432 },
    ok: true,
    rttMs: 1.234,
    error: null,
    timedOut: false,
  }, false);
  assert.equal(human, 'ok localhost:5432 rtt=1.23ms');

  const json = formatResult({
    endpoint: { host: 'localhost', port: 5432 },
    ok: false,
    rttMs: null,
    error: 'connection refused',
    timedOut: false,
  }, true);
  assert.deepEqual(JSON.parse(json), {
    ok: false,
    endpoint: 'localhost:5432',
    rttMs: null,
    error: 'connection refused',
    timedOut: false,
  });
});

test('probes a local listener', async () => {
  const server = createServer((socket) => socket.end());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('missing listener address');
  }

  const result = await checkForward({ host: '127.0.0.1', port: address.port }, { timeoutMs: 1000 });
  assert.equal(result.ok, true);
  assert.ok(result.rttMs !== null && result.rttMs >= 0);

  await new Promise<void>((resolve) => server.close(() => resolve()));
});

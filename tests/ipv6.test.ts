import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEndpoint, parseEndpoint } from '../src/check.ts';

test('parses bracketed IPv6 endpoints', () => {
  const endpoint = parseEndpoint('[::1]:5432');
  assert.equal(endpoint.host, '::1');
  assert.equal(endpoint.port, 5432);
  assert.equal(formatEndpoint(endpoint), '[::1]:5432');
});

test('rejects missing closing bracket', () => {
  assert.throws(() => parseEndpoint('[::1:5432'), /closing bracket/);
});

test('rejects unbracketed IPv6 endpoints', () => {
  assert.throws(() => parseEndpoint('::1:5432'), /bracket IPv6/);
});

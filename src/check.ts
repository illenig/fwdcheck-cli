import { createConnection } from 'node:net';
import { performance } from 'node:perf_hooks';

export interface Endpoint {
  host: string;
  port: number;
}

export interface CheckOptions {
  timeoutMs: number;
}

export interface CheckResult {
  endpoint: Endpoint;
  ok: boolean;
  rttMs: number | null;
  error: string | null;
  timedOut: boolean;
}

export const DEFAULT_TIMEOUT_MS = 2000;
export const MAX_TIMEOUT_MS = 60000;

export function parseEndpoint(input: string): Endpoint {
  const raw = input.trim();
  if (raw.length === 0) {
    throw new Error('endpoint is empty');
  }

  let host = '';
  let portText = '';

  if (raw.startsWith('[')) {
    const close = raw.indexOf(']');
    if (close < 0) {
      throw new Error('missing closing bracket in IPv6 endpoint');
    }
    host = raw.slice(1, close);
    const rest = raw.slice(close + 1);
    if (!rest.startsWith(':')) {
      throw new Error('missing port separator');
    }
    portText = rest.slice(1);
  } else {
    const lastColon = raw.lastIndexOf(':');
    if (lastColon <= 0) {
      throw new Error('expected host:port');
    }
    host = raw.slice(0, lastColon);
    portText = raw.slice(lastColon + 1);
    if (host.includes(':')) {
      throw new Error('bracket IPv6 addresses');
    }
  }

  if (host.length === 0) {
    throw new Error('host is empty');
  }
  if (!/^\d+$/.test(portText)) {
    throw new Error('port must be numeric');
  }

  const port = Number(portText);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('port out of range');
  }

  return { host, port };
}

export function parseTimeout(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_TIMEOUT_MS;
  }

  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error('timeout must be a positive number of seconds');
  }

  const timeoutMs = Math.round(seconds * 1000);
  if (timeoutMs < 100) {
    throw new Error('timeout must be at least 0.1 seconds');
  }
  if (timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error(`timeout must be at most ${MAX_TIMEOUT_MS / 1000} seconds`);
  }

  return timeoutMs;
}

export function formatEndpoint(endpoint: Endpoint): string {
  const host = endpoint.host.includes(':') ? `[${endpoint.host}]` : endpoint.host;
  return `${host}:${endpoint.port}`;
}

export function formatResult(result: CheckResult, asJson: boolean): string {
  if (asJson) {
    return JSON.stringify({
      ok: result.ok,
      endpoint: formatEndpoint(result.endpoint),
      rttMs: result.rttMs,
      error: result.error,
      timedOut: result.timedOut,
    });
  }

  const target = formatEndpoint(result.endpoint);
  if (result.ok) {
    const rtt = result.rttMs === null ? 'unknown' : result.rttMs.toFixed(2);
    return `ok ${target} rtt=${rtt}ms`;
  }
  return `fail ${target} error=${result.error ?? 'unknown'}`;
}

export function checkForward(endpoint: Endpoint, options: CheckOptions): Promise<CheckResult> {
  return new Promise((resolve) => {
    const started = performance.now();
    let settled = false;
    let timedOut = false;
    const socket = createConnection({ host: endpoint.host, port: endpoint.port });

    const finish = (ok: boolean, error: string | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      const rttMs = ok ? Math.round((performance.now() - started) * 100) / 100 : null;
      socket.destroy();
      resolve({ endpoint, ok, rttMs, error, timedOut });
    };

    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      timedOut = true;
      finish(false, `timeout after ${options.timeoutMs}ms`);
    }, options.timeoutMs);

    socket.once('connect', () => finish(true, null));
    socket.once('error', (error: Error) => {
      finish(false, error.message);
    });
    socket.once('close', () => {
      if (!settled) {
        finish(false, timedOut ? `timeout after ${options.timeoutMs}ms` : 'connection closed before connect');
      }
    });
  });
}

const { URLSearchParams } = require('node:url');
const https = require('node:https');
const dns = require('node:dns');
const { BlockList } = require('node:net');
const { setTimeout: pause } = require('node:timers/promises');

const blocked = new BlockList();
for (const [address, mask] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['192.0.2.0', 24],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
])
  blocked.addSubnet(address, mask, 'ipv4');

function failure(code, retryAfter = 0) {
  return Object.assign(new Error(code), { code, retryAfter });
}

function lookup(host, options, callback) {
  dns.lookup(host, { all: true, family: 4 }, (error, entries) => {
    if (
      error ||
      !entries?.length ||
      entries.some(({ address }) => blocked.check(address))
    )
      return callback(failure('DNS_UNAVAILABLE'));
    if (options.all) return callback(null, entries);
    return callback(null, entries[0].address, 4);
  });
}

function request(url, signal) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        signal,
        lookup,
        family: 4,
        agent: false,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'GameHub catalog/0.3',
        },
      },
      resolve,
    );
    req.on('error', reject);
  });
}

const rules = {
  rawg: {
    origin: 'https://api.rawg.io',
    route: /^\/api\/games(?:\/[1-9]\d{0,9})?$/,
  },
  cheapshark: {
    origin: 'https://www.cheapshark.com',
    route: /^\/api\/1\.0\/(?:deals|stores)$/,
  },
};

function retryDelay(value) {
  if (value == null) return 1000;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 1000;
}

async function getJson(
  source,
  path,
  params,
  {
    beforeRequest,
    onRateLimit,
    signal,
    transport = request,
    wait = pause,
    timeoutMs = 8000,
  } = {},
) {
  const rule = rules[source];
  if (!rule || !rule.route.test(path)) throw failure('INVALID_SOURCE_ROUTE');
  const url = new URL(path, rule.origin);
  url.search = new URLSearchParams(params);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    signal?.throwIfAborted();
    await beforeRequest?.();
    const timeout = AbortSignal.timeout(timeoutMs);
    const deadline = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response;
    try {
      response = await transport(url, deadline);
      const status = response.statusCode;
      if (status !== 200) {
        if (status >= 300 && status < 400) throw failure('REDIRECT_REJECTED');
        if (status === 401 || status === 403) throw failure('PROVIDER_DENIED');
        if (status === 404) throw failure('SOURCE_MISSING');
        if (status === 429) {
          const delay = Math.max(
            1000,
            Math.min(
              retryDelay(response.headers['retry-after']),
              30 * 86400_000,
            ),
          );
          await onRateLimit?.(delay);
          throw failure('RATE_LIMITED', delay);
        }
        throw failure(
          status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'INVALID_RESPONSE',
        );
      }
      if (
        !/^application\/(?:json|[\w.+-]+\+json)(?:\s*;|$)/i.test(
          response.headers['content-type'] ?? '',
        )
      )
        throw failure('INVALID_CONTENT_TYPE');
      const chunks = [];
      let bytes = 0;
      for await (const chunk of response) {
        bytes += chunk.length;
        if (bytes > 1024 * 1024) throw failure('RESPONSE_TOO_LARGE');
        chunks.push(chunk);
      }
      try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        throw failure('INVALID_JSON');
      }
    } catch (error) {
      if (signal?.aborted) throw failure('INTERRUPTED');
      const code = timeout.aborted
        ? 'PROVIDER_TIMEOUT'
        : error instanceof Error && /^[A-Z_]+$/.test(error.message)
          ? error.message
          : 'PROVIDER_NETWORK';
      if (
        ![
          'RATE_LIMITED',
          'PROVIDER_TIMEOUT',
          'PROVIDER_UNAVAILABLE',
          'PROVIDER_NETWORK',
        ].includes(code) ||
        attempt === 2 ||
        error.retryAfter > 10_000
      )
        throw failure(code, error.retryAfter);
      response?.destroy();
      await wait(
        Math.max(error.retryAfter ?? 0, 250 * 2 ** attempt) +
          Math.floor(Math.random() * 150),
        undefined,
        { signal },
      );
    } finally {
      response?.destroy();
    }
  }
}

module.exports = { getJson, failure };

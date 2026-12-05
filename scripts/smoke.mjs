import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function readCatalog(url) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ games { rawgId title } }' }),
    signal: AbortSignal.timeout(2500),
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.errors, undefined, 'GraphQL catalog returned errors');
  assert.ok(Array.isArray(body.data?.games), 'Expected a catalog array');
  return body.data.games;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (existsSync('backend/.env')) process.loadEnvFile('backend/.env');
  const endpoint = process.env.GAMEHUB_GRAPHQL_URL ||
    `http://127.0.0.1:${process.env.PORT || 4000}/graphql`;
  const deadline = Date.now() + 30_000;
  while (true) {
    try {
      const catalog = await readCatalog(endpoint);
      if (process.env.GAMEHUB_REQUIRE_FIXTURE === '1') {
        assert.ok(catalog.some(game => game.rawgId === -1001), 'Catalog fixture is missing');
      }
      console.log(`Catalog smoke passed (${catalog.length} games)`);
      break;
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
}

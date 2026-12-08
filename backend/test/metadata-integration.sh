#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node - <<'JS'
const url = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1','localhost'].includes(url.hostname) || url.pathname !== '/gamehub_test')
  throw Error('Requires loopback gamehub_test');
JS
export PGUSER PGDATABASE PGPASSWORD
PGUSER=$(node -p 'decodeURIComponent(new URL(process.env.DATABASE_URL).username)')
PGPASSWORD=$(node -p 'decodeURIComponent(new URL(process.env.DATABASE_URL).password)')
PGDATABASE=gamehub_test
export GAMEHUB_TEST_IMPORT_PASSWORD
GAMEHUB_TEST_IMPORT_PASSWORD=$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')
role="gamehub_importer_$(node -p 'require("node:crypto").randomBytes(6).toString("hex")')"
pg() {
  docker exec -i -e PGUSER -e PGPASSWORD -e PGDATABASE -e GAMEHUB_TEST_IMPORT_PASSWORD \
    "$GAMEHUB_MONEY_TEST_CONTAINER" psql -Xq -v ON_ERROR_STOP=1 -v role="$role" "$@"
}
pg <<'SQL'
\getenv password GAMEHUB_TEST_IMPORT_PASSWORD
CREATE ROLE :"role" LOGIN PASSWORD :'password';
SQL
cleanup() {
  pg <<'SQL'
DROP OWNED BY :"role";
DROP ROLE :"role";
SQL
}
trap cleanup EXIT
pg -v importer_role="$role" < ../ops/postgres/catalog-importer.sql
export CATALOG_DATABASE_URL
CATALOG_DATABASE_URL=$(node - "$role" <<'JS'
const url = new URL(process.env.DATABASE_URL);
url.username = process.argv[2];
url.password = process.env.GAMEHUB_TEST_IMPORT_PASSWORD;
console.log(url.href);
JS
)
node test/metadata-integration.js

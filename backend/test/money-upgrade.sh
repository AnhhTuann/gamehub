#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# This rehearsal creates only new, dedicated databases. Existing ones are never reset.
mapfile -t config < <(node - <<'JS'
const url = new URL(process.env.DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/gamehub_test')
  throw Error('Requires loopback gamehub_test');
console.log(url.hostname);
console.log(url.port || '5432');
console.log(decodeURIComponent(url.username));
console.log(decodeURIComponent(url.password));
for (const name of ['gamehub_test_money', 'gamehub_test_money_restore']) {
  url.pathname = '/' + name;
  console.log(url.toString());
}
JS
)
export PGHOST="${config[0]}" PGPORT="${config[1]}" PGUSER="${config[2]}" PGPASSWORD="${config[3]}"
export PGDATABASE=gamehub_test_money

pg() {
  if [[ -n "${GAMEHUB_MONEY_TEST_CONTAINER:-}" ]]; then
    docker exec -i -e PGUSER -e PGPASSWORD -e PGDATABASE -e GAMEHUB_CATALOG_TEST_WORKER_PASSWORD "$GAMEHUB_MONEY_TEST_CONTAINER" "$@"
  else
    "$@"
  fi
}

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/migrations"
cp prisma/schema.prisma "$work/schema.prisma"
cp prisma/migrations/migration_lock.toml "$work/migrations/"
for migration in 20261205000000_baseline 20261205000100_auth_sessions 20261207000100_commerce; do
  cp -R "prisma/migrations/$migration" "$work/migrations/"
done
prisma=./node_modules/.bin/prisma
pg createdb gamehub_test_money
pg createdb gamehub_test_money_restore
pg createdb gamehub_test_catalog_dirty
pg createdb gamehub_test_money_v020_restore
export DATABASE_URL="${config[4]}"
"$prisma" migrate deploy --schema "$work/schema.prisma"
mapfile -t fixture_keys < <(node test/money-upgrade-check.js keys)
pg psql -Xq -v ON_ERROR_STOP=1 -v session_digest="${fixture_keys[0]}" -v request_fingerprint="${fixture_keys[1]}" < test/fixtures/money-v020.sql
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/before"
pg psql -Xq -v ON_ERROR_STOP=1 < prisma/money-preflight.sql
pg pg_dump --format=custom > "$work/before.dump"
cp -R prisma/migrations/20261207000200_money "$work/migrations/"
"$prisma" migrate deploy --schema "$work/schema.prisma"
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/after"
diff -u "$work/before" "$work/after"
cut -d'|' -f1,2 "$work/after"
pg psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM "Game" WHERE "currencyCode" IS NULL AND "priceAmount"=1.005) <> 1
    OR (SELECT count(*) FROM "Payment" WHERE amount='NaN' AND "amountExact" IS NULL) <> 1
    OR (SELECT count(*) FROM "Payment" WHERE "amountExact" > 0 AND amount = "amountExact"::double precision) <> 1
    OR (SELECT count(*) FROM "Coupon" WHERE type='PERCENTAGE' AND "valueExact"=12.3456 AND "currencyCode" IS NULL) <> 1
    OR (SELECT count(*) FROM "Coupon" WHERE type='FIXED' AND "valueExact"=-0.125 AND "currencyCode" IS NULL) <> 1 THEN
    RAISE EXCEPTION 'Legacy money reconciliation failed';
  END IF;
  BEGIN
    UPDATE "Game" SET "currencyCode"='USD' WHERE "rawgId"=-9202;
    RAISE EXCEPTION 'Accepted a fractional amount without currency precision';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$$;
SQL
export PGDATABASE=gamehub_test_money_v020_restore
pg pg_restore --exit-on-error --single-transaction --dbname="$PGDATABASE" < "$work/before.dump"
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/restore"
diff -u "$work/before" "$work/restore"
export PGDATABASE=gamehub_test_money
pg psql -Xq -v ON_ERROR_STOP=1 -v money_v2_fingerprint="${fixture_keys[2]}" < test/fixtures/catalog-v030a.sql
pg psql -Xq -v ON_ERROR_STOP=1 < prisma/catalog-preflight.sql
pg pg_dump --format=custom > "$work/catalog-before.dump"

# The pre-cutover schema and transformed legacy rows must restore independently.
export PGDATABASE=gamehub_test_money_restore
pg pg_restore --exit-on-error --single-transaction --dbname="$PGDATABASE" < "$work/catalog-before.dump"
export DATABASE_URL="${config[5]}"
"$prisma" migrate status --schema "$work/schema.prisma"

export PGDATABASE=gamehub_test_catalog_dirty
pg pg_restore --exit-on-error --single-transaction --dbname="$PGDATABASE" < "$work/catalog-before.dump"
pg psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
UPDATE "Game" SET "stockQuantity"=2147483647 WHERE "rawgId"=9201;
SQL
expect_catalog_rejection() {
  if pg psql -Xq -v ON_ERROR_STOP=1 < prisma/migrations/20261208000000_catalog_sku/migration.sql > "$work/dirty.log" 2>&1; then
    echo 'Dirty catalog migration unexpectedly succeeded'
    exit 1
  fi
  grep "$1" "$work/dirty.log"
  test "$(pg psql -XqAt -c "SELECT to_regclass('\"ProductSKU\"') IS NULL")" = t
}
expect_catalog_rejection 'Unreconcilable pending reservation'
pg psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
UPDATE "Game" SET "stockQuantity"=3 WHERE "rawgId"=9201;
DROP INDEX "Game_rawgId_key";
UPDATE "Game" SET "rawgId"=9201 WHERE "rawgId"=-9202;
SQL
expect_catalog_rejection 'Invalid legacy catalog relation or identity'
pg psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
UPDATE "Game" SET "rawgId"=-9202 WHERE id LIKE '%0202';
CREATE UNIQUE INDEX "Game_rawgId_key" ON "Game"("rawgId");
ALTER TABLE "Game" DROP CONSTRAINT "Game_genreId_fkey";
UPDATE "Game" SET "genreId"='missing-genre' WHERE "rawgId"=9201;
SQL
expect_catalog_rejection 'Invalid legacy catalog relation or identity'

export PGDATABASE=gamehub_test_money
export DATABASE_URL="${config[4]}"
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/catalog-reconcile.sql > "$work/catalog-before"
"$prisma" migrate deploy
"$prisma" migrate deploy
"$prisma" migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/catalog-reconcile.sql > "$work/catalog-after"
diff -u "$work/catalog-before" "$work/catalog-after"
pg psql -Xq -v ON_ERROR_STOP=1 < prisma/catalog-reconcile.sql

# Verify restart from the restored V0.3.0A database and repeat the migration's DML.
export PGDATABASE=gamehub_test_money_restore
export DATABASE_URL="${config[5]}"
"$prisma" migrate deploy
"$prisma" migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/catalog-reconcile.sql > "$work/catalog-restored"
diff -u "$work/catalog-after" "$work/catalog-restored"
inventory_state() {
  pg psql -XqAt -v ON_ERROR_STOP=1 <<'SQL'
SELECT md5(jsonb_agg(row ORDER BY id)::text) FROM (
  SELECT s.id, to_jsonb(s) || to_jsonb(i) || to_jsonb(p) AS row
  FROM "ProductSKU" s JOIN "Inventory" i ON i."skuId"=s.id JOIN "ProductPrice" p ON p."skuId"=s.id
) rows;
SQL
}
before_backfill=$(inventory_state)
sed -n '/^-- UUIDs are generated/,/^-- End of repeatable backfill/p'   prisma/migrations/20261208000000_catalog_sku/migration.sql | pg psql -Xq -v ON_ERROR_STOP=1
test "$before_backfill" = "$(inventory_state)"

export PGDATABASE=gamehub_test_money
export DATABASE_URL="${config[4]}"
worker_role=$(node -p '"catalog_worker_" + require("node:crypto").randomBytes(6).toString("hex")')
export GAMEHUB_CATALOG_TEST_WORKER_PASSWORD
GAMEHUB_CATALOG_TEST_WORKER_PASSWORD=$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')
pg psql -Xq -v ON_ERROR_STOP=1 -v worker_role="$worker_role" <<'SQL'
\getenv worker_password GAMEHUB_CATALOG_TEST_WORKER_PASSWORD
CREATE ROLE :"worker_role" LOGIN PASSWORD :'worker_password';
SQL
pg psql -Xq -v ON_ERROR_STOP=1 -v worker_role="$worker_role" < ../ops/postgres/catalog-worker.sql
export GAMEHUB_CATALOG_WORKER_URL
GAMEHUB_CATALOG_WORKER_URL=$(node - "$worker_role" <<'JS'
const url = new URL(process.env.DATABASE_URL);
url.username = process.argv[2];
url.password = process.env.GAMEHUB_CATALOG_TEST_WORKER_PASSWORD;
console.log(url.href);
JS
)
if node test/money-upgrade-check.js; then
  check_status=0
else
  check_status=$?
fi
pg psql -Xq -v ON_ERROR_STOP=1 -v worker_role="$worker_role" <<'SQL'
DROP OWNED BY :"worker_role";
DROP ROLE :"worker_role";
SQL
exit "$check_status"

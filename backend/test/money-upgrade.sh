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
    docker exec -i -e PGUSER -e PGPASSWORD -e PGDATABASE "$GAMEHUB_MONEY_TEST_CONTAINER" "$@"
  else
    "$@"
  fi
}

work=$(mktemp -d)
mkdir "$work/migrations"
cp prisma/schema.prisma "$work/schema.prisma"
cp prisma/migrations/migration_lock.toml "$work/migrations/"
for migration in 20261205000000_baseline 20261205000100_auth_sessions 20261207000100_commerce; do
  cp -R "prisma/migrations/$migration" "$work/migrations/"
done
prisma=./node_modules/.bin/prisma
pg createdb gamehub_test_money
pg createdb gamehub_test_money_restore
export DATABASE_URL="${config[4]}"
"$prisma" migrate deploy --schema "$work/schema.prisma"
mapfile -t fixture_keys < <(node test/money-upgrade-check.js keys)
pg psql -Xq -v ON_ERROR_STOP=1 -v session_digest="${fixture_keys[0]}" -v request_fingerprint="${fixture_keys[1]}" < test/fixtures/money-v020.sql
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/before"
pg psql -Xq -v ON_ERROR_STOP=1 < prisma/money-preflight.sql
pg pg_dump --format=custom > "$work/before.dump"
"$prisma" migrate deploy
"$prisma" migrate deploy
"$prisma" migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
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
export PGDATABASE=gamehub_test_money_restore
pg pg_restore --exit-on-error --dbname="$PGDATABASE" < "$work/before.dump"
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/restore"
diff -u "$work/before" "$work/restore"
export DATABASE_URL="${config[5]}"
"$prisma" migrate deploy
pg psql -XqAt -v ON_ERROR_STOP=1 < test/fixtures/money-reconcile.sql > "$work/reexpanded"
diff -u "$work/after" "$work/reexpanded"
export DATABASE_URL="${config[4]}"
node test/money-upgrade-check.js
node -e 'const fs=require("node:fs"); fs.rmSync(process.argv[1], {recursive:true});' "$work"

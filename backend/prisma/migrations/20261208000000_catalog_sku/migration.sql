BEGIN;
SET LOCAL lock_timeout = '5s';

-- Stop old API and workers before deploy. Wait for any in-flight checkout.
SELECT pg_advisory_xact_lock(42107, 1);
LOCK TABLE "Genre", "Game", "Cart", "CartItem", "Order", "OrderItem" IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Game" g LEFT JOIN "Genre" ge ON ge.id = g."genreId"
    WHERE (g."genreId" IS NOT NULL AND ge.id IS NULL) OR g."stockQuantity" < 0
  ) OR EXISTS (
    SELECT 1 FROM "CartItem" i LEFT JOIN "Cart" c ON c.id = i."cartId"
    LEFT JOIN "Game" g ON g.id = i."gameId" WHERE c.id IS NULL OR g.id IS NULL
  ) OR EXISTS (
    SELECT 1 FROM "OrderItem" i LEFT JOIN "Order" o ON o.id = i."orderId"
    LEFT JOIN "Game" g ON g.id = i."gameId" WHERE o.id IS NULL OR g.id IS NULL
  ) OR EXISTS (
    SELECT 1 FROM "Game" WHERE "rawgId" IS NOT NULL GROUP BY "rawgId" HAVING count(*) > 1
  ) OR EXISTS (
    SELECT 1 FROM "Genre" GROUP BY slug HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Invalid legacy catalog relation or identity. Review catalog preflight.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "Order" o LEFT JOIN "OrderItem" i ON i."orderId" = o.id
    WHERE o.status = 'PENDING_PAYMENT'
      AND (o."reservationExpiresAt" IS NULL OR o."userId" IS NULL OR i.id IS NULL
        OR i.quantity NOT BETWEEN 1 AND 10)
  ) OR EXISTS (
    SELECT 1 FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
    JOIN "Game" g ON g.id = i."gameId"
    WHERE o.status = 'PENDING_PAYMENT'
    GROUP BY g.id HAVING g."stockQuantity" + sum(i.quantity) > 2147483647
  ) THEN
    RAISE EXCEPTION 'Unreconcilable pending reservation. Review catalog preflight.';
  END IF;
END;
$$;

-- CreateEnum
CREATE TYPE "CommercialStatus" AS ENUM ('DRAFT', 'REVIEW_REQUIRED', 'ACTIVE', 'INACTIVE', 'ARCHIVED');

-- DropIndex
DROP INDEX "CartItem_cartId_gameId_key";

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "skuId" TEXT;

-- AlterTable
ALTER TABLE "Game" ALTER COLUMN "rawgId" DROP NOT NULL,
ALTER COLUMN "price" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "purchaseSnapshot" JSONB,
ADD COLUMN     "skuId" TEXT;

-- CreateTable
CREATE TABLE "GameGenre" (
    "gameId" TEXT NOT NULL,
    "genreId" TEXT NOT NULL,

    CONSTRAINT "GameGenre_pkey" PRIMARY KEY ("gameId","genreId")
);

-- CreateTable
CREATE TABLE "GameDeveloper" (
    "gameId" TEXT NOT NULL,
    "developerId" TEXT NOT NULL,

    CONSTRAINT "GameDeveloper_pkey" PRIMARY KEY ("gameId","developerId")
);

-- CreateTable
CREATE TABLE "Developer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Developer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamePublisher" (
    "gameId" TEXT NOT NULL,
    "publisherId" TEXT NOT NULL,

    CONSTRAINT "GamePublisher_pkey" PRIMARY KEY ("gameId","publisherId")
);

-- CreateTable
CREATE TABLE "Publisher" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Publisher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamePlatform" (
    "gameId" TEXT NOT NULL,
    "platformId" TEXT NOT NULL,

    CONSTRAINT "GamePlatform_pkey" PRIMARY KEY ("gameId","platformId")
);

-- CreateTable
CREATE TABLE "Platform" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Platform_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DistributionStore" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "DistributionStore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameEdition" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "GameEdition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductSKU" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "legacyGameId" TEXT,
    "platformId" TEXT,
    "storeId" TEXT,
    "regionCode" TEXT,
    "activation" TEXT,
    "status" "CommercialStatus" NOT NULL DEFAULT 'DRAFT',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductSKU_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPrice" (
    "skuId" TEXT NOT NULL,
    "amount" DECIMAL(650,340),
    "currencyCode" TEXT,

    CONSTRAINT "ProductPrice_pkey" PRIMARY KEY ("skuId")
);

-- CreateTable
CREATE TABLE "Inventory" (
    "skuId" TEXT NOT NULL,
    "available" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inventory_pkey" PRIMARY KEY ("skuId")
);

-- CreateTable
CREATE TABLE "MetadataSource" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "MetadataSource_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ExternalIdentifier" (
    "sourceCode" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "provenance" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ExternalIdentifier_pkey" PRIMARY KEY ("sourceCode","externalId")
);

-- CreateTable
CREATE TABLE "GameMedia" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "sourceCode" TEXT,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "attribution" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "acquiredAt" TIMESTAMP(3),

    CONSTRAINT "GameMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameGenre_genreId_idx" ON "GameGenre"("genreId");

-- CreateIndex
CREATE INDEX "GameDeveloper_developerId_idx" ON "GameDeveloper"("developerId");

-- CreateIndex
CREATE INDEX "GamePublisher_publisherId_idx" ON "GamePublisher"("publisherId");

-- CreateIndex
CREATE INDEX "GamePlatform_platformId_idx" ON "GamePlatform"("platformId");

-- CreateIndex
CREATE UNIQUE INDEX "Platform_code_key" ON "Platform"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DistributionStore_code_key" ON "DistributionStore"("code");

-- CreateIndex
CREATE UNIQUE INDEX "GameEdition_gameId_code_key" ON "GameEdition"("gameId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "GameEdition_id_gameId_key" ON "GameEdition"("id", "gameId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSKU_code_key" ON "ProductSKU"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSKU_legacyGameId_key" ON "ProductSKU"("legacyGameId");

-- CreateIndex
CREATE INDEX "ProductSKU_gameId_status_id_idx" ON "ProductSKU"("gameId", "status", "id");

-- CreateIndex
CREATE INDEX "ProductSKU_platformId_idx" ON "ProductSKU"("platformId");

-- CreateIndex
CREATE INDEX "ProductSKU_storeId_idx" ON "ProductSKU"("storeId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSKU_id_gameId_key" ON "ProductSKU"("id", "gameId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductSKU_editionId_platformId_storeId_regionCode_key" ON "ProductSKU"("editionId", "platformId", "storeId", "regionCode");

-- CreateIndex
CREATE INDEX "ExternalIdentifier_gameId_idx" ON "ExternalIdentifier"("gameId");

-- CreateIndex
CREATE INDEX "GameMedia_gameId_displayOrder_id_idx" ON "GameMedia"("gameId", "displayOrder", "id");

-- CreateIndex
CREATE INDEX "GameMedia_sourceCode_idx" ON "GameMedia"("sourceCode");

-- CreateIndex
CREATE UNIQUE INDEX "GameMedia_gameId_kind_url_key" ON "GameMedia"("gameId", "kind", "url");

-- CreateIndex
CREATE INDEX "CartItem_skuId_gameId_idx" ON "CartItem"("skuId", "gameId");

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_cartId_skuId_key" ON "CartItem"("cartId", "skuId");

-- CreateIndex
CREATE INDEX "OrderItem_skuId_gameId_idx" ON "OrderItem"("skuId", "gameId");

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_skuId_gameId_fkey" FOREIGN KEY ("skuId", "gameId") REFERENCES "ProductSKU"("id", "gameId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_skuId_gameId_fkey" FOREIGN KEY ("skuId", "gameId") REFERENCES "ProductSKU"("id", "gameId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameGenre" ADD CONSTRAINT "GameGenre_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameGenre" ADD CONSTRAINT "GameGenre_genreId_fkey" FOREIGN KEY ("genreId") REFERENCES "Genre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDeveloper" ADD CONSTRAINT "GameDeveloper_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameDeveloper" ADD CONSTRAINT "GameDeveloper_developerId_fkey" FOREIGN KEY ("developerId") REFERENCES "Developer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePublisher" ADD CONSTRAINT "GamePublisher_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePublisher" ADD CONSTRAINT "GamePublisher_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "Publisher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlatform" ADD CONSTRAINT "GamePlatform_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlatform" ADD CONSTRAINT "GamePlatform_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameEdition" ADD CONSTRAINT "GameEdition_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSKU" ADD CONSTRAINT "ProductSKU_legacyGameId_fkey" FOREIGN KEY ("legacyGameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSKU" ADD CONSTRAINT "ProductSKU_editionId_gameId_fkey" FOREIGN KEY ("editionId", "gameId") REFERENCES "GameEdition"("id", "gameId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSKU" ADD CONSTRAINT "ProductSKU_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductSKU" ADD CONSTRAINT "ProductSKU_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "DistributionStore"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductPrice" ADD CONSTRAINT "ProductPrice_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "ProductSKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "ProductSKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalIdentifier" ADD CONSTRAINT "ExternalIdentifier_sourceCode_fkey" FOREIGN KEY ("sourceCode") REFERENCES "MetadataSource"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalIdentifier" ADD CONSTRAINT "ExternalIdentifier_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameMedia" ADD CONSTRAINT "GameMedia_sourceCode_fkey" FOREIGN KEY ("sourceCode") REFERENCES "MetadataSource"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameMedia" ADD CONSTRAINT "GameMedia_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- UUIDs are generated in the database so GraphQL preserves its existing ID format.
INSERT INTO "GameGenre" ("gameId", "genreId")
SELECT id, "genreId" FROM "Game" WHERE "genreId" IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "MetadataSource" (code, name) VALUES ('rawg', 'RAWG')
ON CONFLICT DO NOTHING;

INSERT INTO "ExternalIdentifier" ("sourceCode", "externalId", "gameId", provenance)
SELECT 'rawg', "rawgId"::text, id, 'legacy Game.rawgId'
FROM "Game" WHERE "rawgId" > 0
ON CONFLICT DO NOTHING;

INSERT INTO "GameMedia" (id, "gameId", url, kind)
SELECT gen_random_uuid()::text, id, image, 'COVER'
FROM "Game" WHERE nullif(btrim(image), '') IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "GameEdition" (id, "gameId", code)
SELECT gen_random_uuid()::text, id, 'legacy-unverified' FROM "Game"
ON CONFLICT DO NOTHING;

INSERT INTO "ProductSKU" (id, code, "editionId", "gameId", "legacyGameId", status)
SELECT gen_random_uuid()::text, 'legacy-' || g.id, e.id, g.id, g.id, 'REVIEW_REQUIRED'
FROM "Game" g JOIN "GameEdition" e ON e."gameId" = g.id AND e.code = 'legacy-unverified'
ON CONFLICT ("legacyGameId") DO NOTHING;

INSERT INTO "ProductPrice" ("skuId", amount, "currencyCode")
SELECT s.id, g."priceAmount", g."currencyCode"
FROM "ProductSKU" s JOIN "Game" g ON g.id = s."legacyGameId"
ON CONFLICT DO NOTHING;

INSERT INTO "Inventory" ("skuId", available)
SELECT s.id, g."stockQuantity" FROM "ProductSKU" s JOIN "Game" g ON g.id = s."legacyGameId"
ON CONFLICT DO NOTHING;

UPDATE "CartItem" i SET "skuId" = s.id
FROM "ProductSKU" s WHERE s."legacyGameId" = i."gameId" AND i."skuId" IS NULL;

-- Migrate the release reference only. Historical catalog facts remain unknown.
UPDATE "OrderItem" i SET "skuId" = s.id
FROM "Order" o, "ProductSKU" s
WHERE o.id = i."orderId" AND o.status = 'PENDING_PAYMENT'
  AND s."legacyGameId" = i."gameId" AND i."skuId" IS NULL;

-- End of repeatable backfill statements.
CREATE UNIQUE INDEX "CartItem_unmapped_cart_game_key" ON "CartItem" ("cartId", "gameId")
WHERE "skuId" IS NULL;

ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_available_check" CHECK (available >= 0);
ALTER TABLE "ProductPrice" ADD CONSTRAINT "ProductPrice_currency_check"
  CHECK ("currencyCode" IS NULL OR gamehub_currency_amount_valid("currencyCode", amount, 1000000));
ALTER TABLE "GameEdition" ADD CONSTRAINT "GameEdition_identity_check"
  CHECK (btrim(code) <> '' AND (NOT verified OR coalesce(btrim(name), '') <> ''));
ALTER TABLE "ProductSKU" ADD CONSTRAINT "ProductSKU_identity_check" CHECK (
  btrim(code) <> '' AND ("legacyGameId" IS NULL OR "legacyGameId" = "gameId")
  AND (status <> 'ACTIVE' OR (verified AND "platformId" IS NOT NULL
      AND "storeId" IS NOT NULL AND coalesce(btrim("regionCode"), '') <> ''
      AND coalesce(btrim(activation), '') <> ''))
);
ALTER TABLE "Platform" ADD CONSTRAINT "Platform_code_check"
  CHECK (code ~ '^[a-z0-9][a-z0-9-]*$' AND btrim(name) <> '');
ALTER TABLE "DistributionStore" ADD CONSTRAINT "DistributionStore_code_check"
  CHECK (code ~ '^[a-z0-9][a-z0-9-]*$' AND btrim(name) <> '');
ALTER TABLE "ExternalIdentifier" ADD CONSTRAINT "ExternalIdentifier_provenance_check"
  CHECK (btrim("externalId") <> '' AND btrim(provenance) <> '');
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_snapshot_check" CHECK (
  "purchaseSnapshot" IS NULL OR ("skuId" IS NOT NULL AND "unitAmount" IS NOT NULL
    AND quantity BETWEEN 1 AND 10 AND jsonb_typeof("purchaseSnapshot") = 'object'
    AND "purchaseSnapshot" ?& ARRAY['gameId','gameTitle','skuId','skuCode','edition',
      'platform','store','region','activation','currency']
    AND ("purchaseSnapshot"->>'gameId' = "gameId") IS TRUE
    AND ("purchaseSnapshot"->>'skuId' = "skuId") IS TRUE
    AND gamehub_currency_amount_valid("purchaseSnapshot"->>'currency', "unitAmount", 1000000))
);
ALTER TABLE "GameMedia" ADD CONSTRAINT "GameMedia_type_check" CHECK (
  kind IN ('COVER', 'BACKGROUND', 'SCREENSHOT', 'TRAILER', 'OTHER')
  AND "displayOrder" >= 0 AND btrim(url) <> ''
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Game" g
    LEFT JOIN "ProductSKU" s ON s."legacyGameId" = g.id
    LEFT JOIN "Inventory" i ON i."skuId" = s.id
    LEFT JOIN "ProductPrice" p ON p."skuId" = s.id
    WHERE s.id IS NULL OR i.available IS DISTINCT FROM g."stockQuantity"
      OR p.amount IS DISTINCT FROM g."priceAmount"
      OR p."currencyCode" IS DISTINCT FROM g."currencyCode"
  ) OR EXISTS (SELECT 1 FROM "CartItem" WHERE "skuId" IS NULL)
    OR EXISTS (SELECT 1 FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o.status = 'PENDING_PAYMENT' AND i."skuId" IS NULL) THEN
    RAISE EXCEPTION 'Catalog backfill reconciliation failed';
  END IF;
END;
$$;

CREATE FUNCTION gamehub_keep_catalog_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'Game' THEN
    RAISE EXCEPTION 'Legacy Game stock and price are frozen after SKU cutover';
  ELSE
    RAISE EXCEPTION 'Purchase line is immutable after SKU cutover';
  END IF;
END;
$$;

CREATE TRIGGER "Game_legacy_commercial_read_only"
BEFORE UPDATE ON "Game" FOR EACH ROW
WHEN ((OLD."stockQuantity", OLD.price, OLD."priceAmount", OLD."currencyCode") IS DISTINCT FROM
      (NEW."stockQuantity", NEW.price, NEW."priceAmount", NEW."currencyCode"))
EXECUTE FUNCTION gamehub_keep_catalog_evidence();

CREATE TRIGGER "OrderItem_purchase_immutable"
BEFORE UPDATE ON "OrderItem" FOR EACH ROW
WHEN (OLD IS DISTINCT FROM NEW)
EXECUTE FUNCTION gamehub_keep_catalog_evidence();

CREATE FUNCTION gamehub_lock_catalog_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(42107, 1);
  RETURN NULL;
END;
$$;

DO $$
DECLARE name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['Game', 'GameEdition', 'ProductSKU', 'ProductPrice', 'Platform', 'DistributionStore', 'Inventory'] LOOP
    EXECUTE format('CREATE TRIGGER "Catalog_checkout_lock" BEFORE INSERT OR UPDATE OR DELETE ON %I
      FOR EACH STATEMENT EXECUTE FUNCTION gamehub_lock_catalog_write()', name);
  END LOOP;
END;
$$;

COMMIT;

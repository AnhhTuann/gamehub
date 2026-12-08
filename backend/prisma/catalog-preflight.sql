\set ON_ERROR_STOP on
BEGIN READ ONLY;

SELECT migration_name, finished_at IS NOT NULL AND rolled_back_at IS NULL AS applied
FROM "_prisma_migrations" ORDER BY started_at;

SELECT conrelid::regclass AS table_name, conname, contype, convalidated
FROM pg_constraint
WHERE conrelid IN ('"Game"'::regclass, '"Genre"'::regclass, '"CartItem"'::regclass,
  '"Order"'::regclass, '"OrderItem"'::regclass, '"AuthSession"'::regclass)
ORDER BY 1, 2;

WITH reservations AS (
  SELECT i."gameId", sum(i.quantity) AS reserved
  FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
  WHERE o.status = 'PENDING_PAYMENT' GROUP BY i."gameId"
)
SELECT g.id,
       ARRAY_REMOVE(ARRAY[
         'MAPPABLE',
         'UNKNOWN_METADATA',
         CASE WHEN g."currencyCode" IS NULL THEN 'UNKNOWN_CURRENCY' END,
         CASE WHEN g."genreId" IS NULL OR btrim(g.title) = '' OR
            g."priceAmount" IS NULL OR g."priceAmount" NOT BETWEEN 0 AND 1000000
           THEN 'REQUIRES_REVIEW' END,
         CASE WHEN g."stockQuantity" < 0 OR
            g."stockQuantity" + COALESCE(r.reserved, 0) > 2147483647
           THEN 'BLOCKED' END
       ], NULL) AS classifications,
       g."stockQuantity" AS available, COALESCE(r.reserved, 0) AS reserved
FROM "Game" g LEFT JOIN reservations r ON r."gameId" = g.id ORDER BY g.id;

WITH invalid AS (
  SELECT 'duplicate RAWG IDs' AS issue, count(*) AS findings FROM (
    SELECT "rawgId" FROM "Game" WHERE "rawgId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1
  ) duplicates
  UNION ALL SELECT 'duplicate genre slugs', count(*) FROM (
    SELECT slug FROM "Genre" GROUP BY 1 HAVING count(*) > 1
  ) duplicates
  UNION ALL SELECT 'invalid genre references', count(*)
    FROM "Game" g LEFT JOIN "Genre" ge ON ge.id = g."genreId"
    WHERE g."genreId" IS NOT NULL AND ge.id IS NULL
  UNION ALL SELECT 'invalid cart references', count(*)
    FROM "CartItem" i LEFT JOIN "Game" g ON g.id=i."gameId" LEFT JOIN "Cart" c ON c.id=i."cartId"
    WHERE g.id IS NULL OR c.id IS NULL
  UNION ALL SELECT 'invalid order references', count(*)
    FROM "OrderItem" i LEFT JOIN "Game" g ON g.id=i."gameId" LEFT JOIN "Order" o ON o.id=i."orderId"
    WHERE g.id IS NULL OR o.id IS NULL
  UNION ALL SELECT 'invalid pending reservations', count(DISTINCT o.id)
    FROM "Order" o LEFT JOIN "OrderItem" i ON i."orderId"=o.id
    WHERE o.status='PENDING_PAYMENT' AND (o."userId" IS NULL OR o."reservationExpiresAt" IS NULL
      OR i.id IS NULL OR i.quantity NOT BETWEEN 1 AND 10)
  UNION ALL SELECT 'invalid inventory totals', count(*) FROM (
    SELECT g.id FROM "Game" g LEFT JOIN "OrderItem" i ON i."gameId"=g.id
    LEFT JOIN "Order" o ON o.id=i."orderId"
    GROUP BY g.id HAVING g."stockQuantity" < 0 OR
      g."stockQuantity" + coalesce(sum(i.quantity) FILTER (WHERE o.status='PENDING_PAYMENT'),0) > 2147483647
  ) bad_stock
)
SELECT issue, findings, CASE WHEN findings=0 THEN 'READY' ELSE 'BLOCKED' END AS classification
FROM invalid ORDER BY issue;

SELECT (SELECT count(*) FROM "CartItem") AS cart_lines,
       (SELECT count(*) FROM "Order") AS orders,
       (SELECT count(*) FROM "Order" WHERE "idempotencyKey" IS NOT NULL) AS idempotency_keys,
       (SELECT count(*) FROM "AuthSession") AS sessions;

SELECT grantee, table_name, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_name IN ('Game', 'Order', 'OrderItem', 'AuthSession', 'User')
  AND grantee <> current_user
ORDER BY grantee, table_name, column_name, privilege_type;

ROLLBACK;

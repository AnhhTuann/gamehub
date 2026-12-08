\set ON_ERROR_STOP on
-- Run during maintenance, immediately after migration and before seed or worker startup.
BEGIN READ ONLY;
WITH reserved AS (
  SELECT oi."gameId", sum(oi.quantity) AS legacy_reserved,
    sum(oi.quantity) FILTER (WHERE s."legacyGameId" = oi."gameId") AS mapped_reserved
  FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId"
  LEFT JOIN "ProductSKU" s ON s.id = oi."skuId"
  WHERE o.status = 'PENDING_PAYMENT' GROUP BY oi."gameId"
)
SELECT g.id, s.id AS sku, g."stockQuantity" AS legacy_available, i.available AS sku_available,
       coalesce(r.legacy_reserved, 0) AS legacy_reserved, coalesce(r.mapped_reserved, 0) AS sku_reserved
FROM "Game" g LEFT JOIN "ProductSKU" s ON s."legacyGameId" = g.id
LEFT JOIN "Inventory" i ON i."skuId" = s.id LEFT JOIN reserved r ON r."gameId" = g.id ORDER BY g.id;

SELECT
  (SELECT count(*) FROM "Game") AS games,
  (SELECT count(*) FROM "ProductSKU" WHERE "legacyGameId" IS NOT NULL) AS legacy_mappings,
  (SELECT count(*) FROM "ProductSKU") AS product_skus,
  (SELECT coalesce(sum("stockQuantity"),0) FROM "Game") AS legacy_available,
  (SELECT coalesce(sum(available),0) FROM "Inventory") AS sku_available,
  (SELECT coalesce(sum(i.quantity),0) FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId"
    WHERE o.status='PENDING_PAYMENT') AS legacy_reserved,
  (SELECT coalesce(sum(i.quantity),0) FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId"
    JOIN "ProductSKU" s ON s.id=i."skuId" AND s."legacyGameId"=i."gameId"
    WHERE o.status='PENDING_PAYMENT') AS sku_reserved,
  (SELECT count(*) FROM "Order") AS orders,
  (SELECT count(*) FROM "CartItem") AS cart_lines,
  ((SELECT count(*) FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId"
    LEFT JOIN "Inventory" inv ON inv."skuId"=i."skuId"
    WHERE o.status='PENDING_PAYMENT' AND inv."skuId" IS NULL)
   + (SELECT count(*) FROM "CartItem" i LEFT JOIN "ProductSKU" s ON s.id=i."skuId"
    WHERE s.id IS NULL)) AS unmapped_references,
  (SELECT count(*) FROM (SELECT "legacyGameId" FROM "ProductSKU" WHERE "legacyGameId" IS NOT NULL
    GROUP BY 1 HAVING count(*)>1) d) AS duplicate_mappings,
  (SELECT count(*) FROM "Game" g LEFT JOIN "ProductSKU" s ON s."legacyGameId"=g.id
    LEFT JOIN "Inventory" i ON i."skuId"=s.id
    WHERE i.available IS DISTINCT FROM g."stockQuantity") AS stock_discrepancies,
  (SELECT count(*) FROM "ProductSKU" WHERE NOT verified) AS unverified_skus;
ROLLBACK;

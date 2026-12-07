-- Aggregate only. Run with a read-only role before scheduling the migration.
SELECT
  (SELECT count(*) FROM (SELECT "userId" FROM "Cart" WHERE "userId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1) d) AS duplicate_cart_owners,
  (SELECT count(*) FROM (SELECT "cartId", "gameId" FROM "CartItem" GROUP BY 1, 2 HAVING count(*) > 1) d) AS duplicate_cart_games,
  (SELECT count(*) FROM "Cart" WHERE "userId" IS NULL) AS guest_carts,
  (SELECT count(*) FROM "Cart" c LEFT JOIN "User" u ON c."userId" = u.id WHERE c."userId" IS NOT NULL AND u.id IS NULL) AS orphan_carts,
  (SELECT count(*) FROM "CartItem" i LEFT JOIN "Cart" c ON i."cartId" = c.id LEFT JOIN "Game" g ON i."gameId" = g.id WHERE c.id IS NULL OR g.id IS NULL) AS orphan_cart_items,
  (SELECT count(*) FROM "CartItem" WHERE quantity NOT BETWEEN 1 AND 10) AS invalid_cart_quantities,
  (SELECT count(*) FROM (SELECT "cartId" FROM "CartItem" GROUP BY 1 HAVING sum(quantity) > 50) d) AS oversized_carts,
  (SELECT count(*) FROM "Game" WHERE NOT (price BETWEEN 0 AND 1000000) OR "stockQuantity" < 0) AS invalid_catalog_values,
  (SELECT count(*) FROM "Cart" WHERE NOT ("totalAmount" BETWEEN 0 AND 50000000)) AS invalid_legacy_cart_totals,
  (SELECT count(*) FROM "Order" WHERE NOT ("totalAmount" BETWEEN 0 AND 50000000)) AS anomalous_legacy_order_totals,
  (SELECT count(*) FROM "OrderItem" WHERE NOT (price BETWEEN 0 AND 1000000) OR quantity <= 0) AS anomalous_legacy_order_items,
  (SELECT count(*) FROM "Order") AS legacy_orders,
  (SELECT count(*) FROM "AuthSession") AS auth_sessions;

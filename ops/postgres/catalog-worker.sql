\set ON_ERROR_STOP on
-- Run as database owner with -v worker_role=<dedicated LOGIN role>.
BEGIN;
REVOKE CREATE ON SCHEMA public FROM :"worker_role";
GRANT USAGE ON SCHEMA public TO :"worker_role";
REVOKE ALL ON "Game", "Order", "OrderItem", "Inventory", "AuthSession" FROM :"worker_role";
REVOKE UPDATE ("stockQuantity") ON "Game" FROM :"worker_role";
REVOKE SELECT ("id", "stockQuantity") ON "Game" FROM :"worker_role";
GRANT SELECT ("id", status, "reservationExpiresAt"), UPDATE (status) ON "Order" TO :"worker_role";
GRANT SELECT ("id", "orderId", "skuId", quantity) ON "OrderItem" TO :"worker_role";
GRANT SELECT ("skuId", available), UPDATE (available, "updatedAt") ON "Inventory" TO :"worker_role";
GRANT SELECT (digest, "expiresAt"), DELETE ON "AuthSession" TO :"worker_role";
COMMIT;

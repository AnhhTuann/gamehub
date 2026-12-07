BEGIN;

-- Constraints are validated against existing rows. Any violation rolls back this migration.
ALTER TABLE "Cart"
  ALTER COLUMN "userId" SET NOT NULL,
  ADD CONSTRAINT "Cart_legacy_total_check" CHECK ("totalAmount" BETWEEN 0 AND 50000000),
  DROP CONSTRAINT "Cart_userId_fkey",
  ADD CONSTRAINT "Cart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "Cart_userId_key" ON "Cart"("userId");
CREATE UNIQUE INDEX "CartItem_cartId_gameId_key" ON "CartItem"("cartId", "gameId");
CREATE INDEX "CartItem_gameId_idx" ON "CartItem"("gameId");
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_quantity_check" CHECK ("quantity" BETWEEN 1 AND 10);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "CartItem" GROUP BY "cartId" HAVING sum(quantity) > 50) THEN
    RAISE EXCEPTION 'Cart exceeds 50 units. Review commerce preflight before migrating.';
  END IF;
END;
$$;
ALTER TABLE "Game" ADD CONSTRAINT "Game_commerce_values_check"
  CHECK ("stockQuantity" >= 0 AND price BETWEEN 0 AND 1000000);

ALTER TABLE "Order"
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "requestFingerprint" TEXT,
  ADD COLUMN "reservationExpiresAt" TIMESTAMP(3),
  ADD CONSTRAINT "Order_reservation_check" CHECK (
    ("idempotencyKey" IS NULL AND "requestFingerprint" IS NULL AND "reservationExpiresAt" IS NULL) OR
    ("idempotencyKey" IS NOT NULL AND "requestFingerprint" IS NOT NULL AND "reservationExpiresAt" IS NOT NULL
     AND status IN ('PENDING_PAYMENT', 'CANCELLED', 'PAYMENT_EXPIRED'))
  );
CREATE UNIQUE INDEX "Order_userId_idempotencyKey_key" ON "Order"("userId", "idempotencyKey");
CREATE INDEX "Order_status_reservationExpiresAt_idx" ON "Order"(status, "reservationExpiresAt");
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");

COMMIT;

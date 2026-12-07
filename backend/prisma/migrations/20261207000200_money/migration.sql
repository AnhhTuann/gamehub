BEGIN;

-- Preserve the shortest round-trip decimal for every finite IEEE-754 value.
-- All original Float columns remain untouched, including non-finite values.
SET LOCAL extra_float_digits = 3;

ALTER TABLE "Game" ADD COLUMN "priceAmount" NUMERIC(650,340), ADD COLUMN "currencyCode" TEXT;
ALTER TABLE "Cart" ADD COLUMN "totalAmountExact" NUMERIC(650,340);
ALTER TABLE "Order" ADD COLUMN "totalAmountExact" NUMERIC(650,340),
  ADD COLUMN "discountExact" NUMERIC(650,340), ADD COLUMN "shippingFeeExact" NUMERIC(650,340),
  ADD COLUMN "currencyCode" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "unitAmount" NUMERIC(650,340);
ALTER TABLE "Payment" ADD COLUMN "amountExact" NUMERIC(650,340), ADD COLUMN "currencyCode" TEXT;
ALTER TABLE "Coupon" ADD COLUMN "valueExact" NUMERIC(650,340), ADD COLUMN "currencyCode" TEXT;

CREATE FUNCTION gamehub_legacy_numeric(amount DOUBLE PRECISION) RETURNS NUMERIC
LANGUAGE sql STABLE STRICT AS $$
  SELECT CASE WHEN amount NOT IN ('NaN', 'Infinity', '-Infinity')
    THEN amount::text::numeric END
$$;

UPDATE "Game" SET "priceAmount" = gamehub_legacy_numeric(price);
UPDATE "Cart" SET "totalAmountExact" = gamehub_legacy_numeric("totalAmount");
UPDATE "Order" SET "totalAmountExact" = gamehub_legacy_numeric("totalAmount"),
  "discountExact" = gamehub_legacy_numeric(discount),
  "shippingFeeExact" = gamehub_legacy_numeric("shippingFee");
UPDATE "OrderItem" SET "unitAmount" = gamehub_legacy_numeric(price);
UPDATE "Payment" SET "amountExact" = gamehub_legacy_numeric(amount);
UPDATE "Coupon" SET "valueExact" = gamehub_legacy_numeric(value);
DROP FUNCTION gamehub_legacy_numeric(DOUBLE PRECISION);

CREATE FUNCTION gamehub_currency_amount_valid(code TEXT, amount NUMERIC, maximum NUMERIC)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(amount BETWEEN 0 AND maximum AND amount =
    trunc(amount, CASE code WHEN 'VND' THEN 0 WHEN 'JPY' THEN 0
      WHEN 'USD' THEN 2 WHEN 'EUR' THEN 2 WHEN 'KWD' THEN 3 END), FALSE)
$$;

CREATE FUNCTION gamehub_money_mirror_valid(exact NUMERIC, legacy DOUBLE PRECISION)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT exact IS NULL OR (
    exact NOT IN ('NaN', 'Infinity', '-Infinity') AND exact::double precision = legacy
  )
$$;

-- The previous Float fields are compatibility mirrors for new verified writes.
-- Historical values and rows from a pre-cutover writer remain readable.
ALTER TABLE "Game" ADD CONSTRAINT "Game_money_check" CHECK (
  gamehub_money_mirror_valid("priceAmount", price) AND
  ("currencyCode" IS NULL OR gamehub_currency_amount_valid("currencyCode", "priceAmount", 1000000))
);
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_money_check" CHECK (
  gamehub_money_mirror_valid("totalAmountExact", "totalAmount")
);
ALTER TABLE "Order" ADD CONSTRAINT "Order_money_check" CHECK (
  gamehub_money_mirror_valid("totalAmountExact", "totalAmount") AND
  gamehub_money_mirror_valid("discountExact", discount) AND
  gamehub_money_mirror_valid("shippingFeeExact", "shippingFee") AND
  ("currencyCode" IS NULL OR (
    gamehub_currency_amount_valid("currencyCode", "totalAmountExact", 50000000) AND
    gamehub_currency_amount_valid("currencyCode", "discountExact", 50000000) AND
    gamehub_currency_amount_valid("currencyCode", "shippingFeeExact", 50000000)
  ))
);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_money_check" CHECK (
  gamehub_money_mirror_valid("unitAmount", price)
);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_money_check" CHECK (
  gamehub_money_mirror_valid("amountExact", amount) AND
  ("currencyCode" IS NULL OR gamehub_currency_amount_valid("currencyCode", "amountExact", 50000000))
);
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_money_check" CHECK (
  gamehub_money_mirror_valid("valueExact", value) AND
  ("currencyCode" IS NULL OR (type = 'FIXED' AND gamehub_currency_amount_valid("currencyCode", "valueExact", 50000000)))
);

COMMIT;

-- Aggregate only. Compatible with both the prior and expanded schemas.
BEGIN READ ONLY;
SET LOCAL extra_float_digits = 3;

WITH fields(model, field, raw, currency, maximum, historical, semantics) AS (
  SELECT 'Game','price',price,to_jsonb(g)->>'currencyCode',1000000,false,'MONEY' FROM "Game" g
  UNION ALL SELECT 'Cart','totalAmount',"totalAmount",NULL,50000000,false,'DERIVED_LEGACY' FROM "Cart"
  UNION ALL SELECT 'Order', m.field,m.value,to_jsonb(o)->>'currencyCode',50000000,true,'MONEY'
    FROM "Order" o CROSS JOIN LATERAL (VALUES ('totalAmount',o."totalAmount"),('discount',o.discount),('shippingFee',o."shippingFee")) m(field,value)
  UNION ALL SELECT 'OrderItem','price',i.price,to_jsonb(o)->>'currencyCode',1000000,true,'MONEY'
    FROM "OrderItem" i JOIN "Order" o ON o.id=i."orderId"
  UNION ALL SELECT 'Payment','amount',amount,to_jsonb(p)->>'currencyCode',50000000,true,'MONEY' FROM "Payment" p
  UNION ALL SELECT 'Coupon','value',value,to_jsonb(c)->>'currencyCode',CASE WHEN type='PERCENTAGE' THEN 100 ELSE 50000000 END,false,type FROM "Coupon" c
), amounts AS (
  SELECT *, CASE WHEN raw NOT IN ('NaN','Infinity','-Infinity') THEN raw::text::numeric END AS amount,
    CASE currency WHEN 'VND' THEN 0 WHEN 'JPY' THEN 0 WHEN 'USD' THEN 2 WHEN 'EUR' THEN 2 WHEN 'KWD' THEN 3 END AS exponent
  FROM fields
), classified AS (
  SELECT *, CASE
    WHEN amount IS NULL OR amount < 0 OR amount > maximum THEN 'INVALID_AMOUNT'
    WHEN semantics NOT IN ('MONEY','FIXED') THEN 'REQUIRES_REVIEW'
    WHEN currency IS NULL THEN 'UNKNOWN_CURRENCY'
    WHEN exponent IS NULL OR trunc(amount, exponent) <> amount THEN 'REQUIRES_REVIEW'
    ELSE 'VERIFIED_CURRENCY'
  END AS classification FROM amounts
)
SELECT model, field, semantics, classification, count(*) AS records,
  count(*) FILTER (WHERE raw IS NULL) AS null_values,
  count(*) FILTER (WHERE raw IS NOT NULL AND amount IS NULL) AS non_finite,
  count(*) FILTER (WHERE amount < 0) AS negative,
  count(*) FILTER (WHERE amount > maximum) AS out_of_range,
  count(*) FILTER (WHERE amount <> trunc(amount,COALESCE(exponent,2))) AS exceeds_reference_precision,
  count(*) FILTER (WHERE historical) AS historical_snapshot,
  count(*) FILTER (WHERE currency IS NOT NULL) AS currency_present
FROM classified GROUP BY model,field,semantics,classification ORDER BY 1,2,3,4;

WITH totals AS (
  SELECT o.id, o."reservationExpiresAt", o."totalAmount", o.discount, o."shippingFee",
    count(i.id) AS lines,
    count(i.id) FILTER (WHERE i.price IN ('NaN','Infinity','-Infinity')) AS non_finite_lines,
    COALESCE(sum(CASE WHEN i.price NOT IN ('NaN','Infinity','-Infinity')
      THEN i.price::text::numeric * i.quantity END),0) AS subtotal
  FROM "Order" o LEFT JOIN "OrderItem" i ON i."orderId"=o.id GROUP BY o.id
)
SELECT count(*) AS orders_reviewed,
  count(*) FILTER (WHERE lines > 0 AND non_finite_lines=0
    AND "totalAmount" NOT IN ('NaN','Infinity','-Infinity')
    AND discount NOT IN ('NaN','Infinity','-Infinity')
    AND "shippingFee" NOT IN ('NaN','Infinity','-Infinity')
    AND CASE WHEN "totalAmount" NOT IN ('NaN','Infinity','-Infinity')
       AND discount NOT IN ('NaN','Infinity','-Infinity')
       AND "shippingFee" NOT IN ('NaN','Infinity','-Infinity')
     THEN "totalAmount"::text::numeric <> subtotal - discount::text::numeric + "shippingFee"::text::numeric END) AS subtotal_mismatch,
  count(*) FILTER (WHERE discount < 0 OR discount IN ('NaN','Infinity','-Infinity')
    OR CASE WHEN lines > 0 AND non_finite_lines=0 AND discount NOT IN ('NaN','Infinity','-Infinity')
      THEN discount::text::numeric > subtotal END) AS discount_review,
  count(*) FILTER (WHERE "shippingFee" < 0 OR "shippingFee" IN ('NaN','Infinity','-Infinity')
    OR ("reservationExpiresAt" IS NOT NULL AND "shippingFee" <> 0)) AS shipping_review,
  (SELECT count(*) FROM "Payment" p JOIN "Order" o ON p."orderId"=o.id
    WHERE p.amount <> o."totalAmount") AS payment_amount_differs_from_order
FROM totals;
COMMIT;

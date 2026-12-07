SET extra_float_digits=3;
SELECT 'User',count(*),md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM "User" t
UNION ALL SELECT 'AuthSession',count(*),md5(jsonb_agg(to_jsonb(t) ORDER BY digest)::text) FROM "AuthSession" t
UNION ALL SELECT 'Genre',count(*),md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM "Genre" t
UNION ALL SELECT 'Game',count(*),md5(jsonb_agg(to_jsonb(t)-ARRAY['priceAmount','currencyCode'] ORDER BY id)::text) FROM "Game" t
UNION ALL SELECT 'Cart',count(*),md5(jsonb_agg(to_jsonb(t)-'totalAmountExact' ORDER BY id)::text) FROM "Cart" t
UNION ALL SELECT 'CartItem',count(*),md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM "CartItem" t
UNION ALL SELECT 'Order',count(*),md5(jsonb_agg(to_jsonb(t)-ARRAY['totalAmountExact','discountExact','shippingFeeExact','currencyCode'] ORDER BY id)::text) FROM "Order" t
UNION ALL SELECT 'OrderItem',count(*),md5(jsonb_agg(to_jsonb(t)-'unitAmount' ORDER BY id)::text) FROM "OrderItem" t
UNION ALL SELECT 'Payment',count(*),md5(jsonb_agg(to_jsonb(t)-ARRAY['amountExact','currencyCode'] ORDER BY id)::text) FROM "Payment" t
UNION ALL SELECT 'Coupon',count(*),md5(jsonb_agg(to_jsonb(t)-ARRAY['valueExact','currencyCode'] ORDER BY id)::text) FROM "Coupon" t
UNION ALL SELECT 'Review',count(*),md5(jsonb_agg(to_jsonb(t) ORDER BY id)::text) FROM "Review" t
ORDER BY 1;

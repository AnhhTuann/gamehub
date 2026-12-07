# Preflight migration tiền

Chạy `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/money-preflight.sql` trong phiên read-only được duyệt. Báo cáo chỉ trả tổng hợp, dùng được trước và sau expansion.

UNKNOWN_CURRENCY là amount hữu hạn chưa xác minh. INVALID_AMOUNT gồm non-finite, âm hoặc vượt range. REQUIRES_REVIEW dành cho fractional vượt exponent, mã chưa hỗ trợ và dữ liệu như percentage hoặc cart total legacy. HISTORICAL_SNAPSHOT là cờ độc lập. Subtotal, discount, shipping và payment mismatch là tín hiệu đối soát. Độ chính xác hai chữ số ở dòng chưa rõ mã chỉ là mốc thống kê.

Dataset diễn tập có 1 User, 2 AuthSession, 2 Game, 1 Cart, 2 CartItem, 5 Order, 5 OrderItem, 2 Payment và 2 Coupon. Genre và Review bằng 0. Có legacy SUCCESS, hai pending reservations, CANCELLED, PAYMENT_EXPIRED, non-finite Payment, subnormal Payment, Coupon percentage và fixed âm. Báo cáo phát hiện giá catalog 1.005, shipping âm, payment mismatch và amount cần đối soát. CHECK từ chối gán USD cho Game 1.005. Verified checkout được kiểm tra trong suite riêng.

Trước khi mở bán từng sản phẩm, owner duyệt evidence gồm ID, currency, amount và nguồn. Nếu có duyệt đổi giá catalog, ghi exact amount, compatibility mirror và currency trong một transaction. Khi thiếu bằng chứng, giữ listing ở Currency unavailable. Các kho dữ liệu thật nằm ngoài lần audit này.

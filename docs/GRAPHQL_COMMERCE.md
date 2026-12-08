# GraphQL commerce operation matrix

Các operation cart và ghi order cần cookie từ origin hợp lệ, role hiện hành và header `X-GameHub-Account` khớp owner của cookie. CUSTOMER, STAFF, WAREHOUSE và ADMIN chỉ có quyền self. Quản trị giữ policy mặc định từ chối.

| Operation | Policy và owner | Input, lỗi và khả dụng | Regression |
|---|---|---|---|
| games, game, gameByRawgId | Public | Game.purchasePrice là giá làm tròn, Game.price giữ contract legacy, addedBy null | Catalog smoke và browser |
| myCart | cart.read.self | Tạo cart nếu chưa có, trả line/quote server | DT-10 và concurrency |
| cart | cart.read.self | UUID, chỉ owner, ngoài owner trả null | Hai account HTTP |
| addToCart | cart.write.self | Game.id đã tồn tại và quantity 1–10. BAD_USER_INPUT, NOT_FOUND hoặc OUT_OF_STOCK | Gộp dòng đồng thời và validation |
| updateCartQuantity | cart.write.self | CartItem.id thuộc owner và quantity tuyệt đối và expectedQuantity, xung đột trả CONFLICT | Hai account và browser |
| removeFromCart, clearCart | cart.write.self | Xóa trong cart owner, không giữ hàng | HTTP |
| createOrder | order.create.self | Quote và key UUID, liên hệ, stock. PRICE_CHANGED, OUT_OF_STOCK, CONFLICT theo điều kiện | Idempotency, stock contention, rollback và browser |
| cancelOrder | order.cancel.self | ID order của owner. Trả terminal cũ nếu đã release | Cạnh tranh expire/cancel và browser |
| myOrders, order | order.read.self | Order snapshot chỉ owner, reservationExpiresAt nullable | RBAC, HTTP và browser |
| updateOrderStatus, users, orders, addGame | DISABLED | FORBIDDEN | Baseline fail-closed |

Các caller desktop `products` và `updateInventory` tiếp tục ở hợp đồng OmniWear. V0.7.0 cần xác định session desktop, catalog đọc và inventory write riêng. WPF/WinForms không gọi những mutation commerce chỉnh sửa tại đây.

## V0.2.0D

catalogPage và orderHistory dùng policy của games và myOrders. createOrder có RESERVATION_LIMIT, COMMERCE_UNAVAILABLE và HTTP 429 theo điều kiện. Replay hợp lệ vẫn trả đơn gốc. [Rate policy](RATE_LIMITING.md)

## V0.3.0A

Quote money-v2 vẫn là SHA-256 hex 64 ký tự. Checkout currency thiếu hoặc hỗn hợp fail closed. Replay kiểm tra fingerprint legacy trước currency. [Money contract](MONEY_AND_CURRENCY.md).

## V0.3.0B

Giỏ chọn SKU bằng `addSkuToCart`. Các update/remove tiếp tục dùng CartItem ID. OrderItem trả purchaseSnapshot cho dòng sau cutover.

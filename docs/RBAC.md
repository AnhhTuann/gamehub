# Role và permission matrix

## Baseline V0.2.0B

GUEST là trạng thái chưa xác thực. CUSTOMER, STAFF, WAREHOUSE, ADMIN là role DB được chấp nhận. Role lạ và tài khoản disabled mất quyền private. Registry chỉ cấp `account.read.self`, `order.read.self`, `session.manage.self` cho cả bốn role đã xác thực, và `admin.view` cho ADMIN. Không có kế thừa đặc quyền mặc định.

| Operation | Auth và role | Scope, fields và availability | Regression |
|---|---|---|---|
| games, game, gameByRawgId | Public, catalog.read | Metadata catalog và Genre. Game.addedBy luôn null | Catalog và contributor HTTP |
| register, login | Public, Origin allowlist | Cookie session, AuthPayload.user là account mới/đã xác minh. Public registration CUSTOMER. token deprecated trả null | Register concurrency và auth E2E |
| me, user | Bốn role, account.read.self | Chỉ owner. user khác trả null. User không có password/session fields | Hai account, alias và fragment |
| myOrders, order | Bốn role, order.read.self | Chỉ theo owner trong Prisma filter. Contact data nằm trong scope này. OrderItem.game tuân catalog privacy | Hai account, nested order và stale tab |
| sessionExpiresAt, canViewAdmin | Public boolean/null metadata theo session | Admin UI chỉ ADMIN, role lấy từ DB. Guest không có expiry | Role loop và E2E admin deny |
| logout, logoutAll | Origin cho logout, session.manage.self cho logoutAll | Thu hồi phiên hiện tại/tất cả phiên của owner. Logout idempotent khi đã hết phiên. Tab lệch ID tài khoản nhận UNAUTHENTICATED, cookie của tài khoản mới vẫn dùng được | Cookie replay sau thu hồi và stale-tab logout |
| cart | NOT_IMPLEMENTED | Giữ SDL, không đọc cart theo ID | Controlled NOT_FOUND |
| myCart, addToCart, removeFromCart | DISABLED | DT-10 và cart.write.self chờ C. CartItem.game/Cart fields không có đường public | Fail closed và expected failure |
| createOrder, updateOrderStatus | DISABLED | order.create.self, order.status.update chờ C | HTTP denied |
| users, orders, addGame | DISABLED | users.read, order.read.all, catalog.create chưa cấp | HTTP denied kể cả ADMIN |
| account.update.self, catalog.update/delete, order.read.assigned, inventory.read/write/keys.manage, users.manage, roles.manage, audit.read | Chưa cấp | Reserved cho milestone có implementation và policy riêng. STAFF/WAREHOUSE chưa được cấp quản trị hoặc truy cập PII toàn cục | Registry default deny |

Order status legacy được chiếu ra UNVERIFIED ở API. Nested User only reachable qua AuthPayload hoặc self Query. Genre, OrderItem.game và CartItem.game không mở quyền xem contributor. [Contract inventory](GRAPHQL_CONTRACT.md) · [HTTP regression evidence](audits/V0.2.0B_AUTHENTICATION_RBAC.md)

## V0.2.0C

Registry cấp thêm `cart.read.self`, `cart.write.self`, `order.create.self` và `order.cancel.self` cho bốn role đã xác thực. Commerce yêu cầu account header khớp cookie. Các mutation kiểm tra lại session trong transaction. `updateOrderStatus`, `users`, `orders` và `addGame` vẫn bị khóa. [Ma trận hiện hành](GRAPHQL_COMMERCE.md)

## V0.2.0D

Owner scope áp dụng trước pagination. Rate budget dùng tài khoản từ session. Các quyền commerce đã cấp ở C giữ nguyên. [GraphQL matrix](GRAPHQL_COMMERCE.md)

## V0.3.0B

Quyền customer cart/order và account binding áp dụng cả SKU. Catalog mutations tiếp tục fail closed. Worker riêng có quyền cập nhật Inventory và trạng thái order theo cột. [Worker grants](../ops/postgres/catalog-worker.sql)

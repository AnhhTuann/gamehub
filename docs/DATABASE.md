# Database

| Model | Quan hệ và constraints hiện hành |
|---|---|
| User | Email unique. Có cart, orders, reviews và Game.addedBy. Role là chuỗi, isActive mặc định true |
| Genre | Slug unique, rawgId nullable unique, liên kết nhiều Game |
| Game | rawgId unique. Genre và người thêm optional. Float price, Int stock |
| Cart | Owner bắt buộc và unique. API tính total từ giá hiện hành |
| CartItem | Cart cascade delete, liên kết Game. Unique cart/game, CHECK quantity 1–10 |
| Order | User optional, snapshots liên hệ, Float tổng/discount/shipping, trạng thái chuỗi, key idempotency và hạn reservation |
| OrderItem | Order cascade delete, Game FK, quantity Int, giá snapshot Float |
| Payment | Order cascade delete, transactionId nullable thiếu unique, amount Float, status chuỗi |
| Coupon | Code unique, loại chuỗi, bộ đếm và giới hạn chưa ràng buộc |
| Review | FK user/game cascade delete, thiếu unique theo cặp và giới hạn rating |

Schema dùng UUID dạng String, unique tạo index cho trường tương ứng, thiếu index khai báo cho FK và truy vấn order theo user/time. Xem `backend/prisma/schema.prisma`. Không thay schema ở V0.1.0A.

## Mô hình dự kiến

Publisher và Developer gắn vào Game qua bảng nối khi có nhiều bên. Platform và GameEdition định danh SKU. KeyInventory quản lý lô, ProductKey mã hóa và định danh bằng fingerprint unique. GameLicense gắn quyền sử dụng với OrderItem và khách hàng. Wishlist unique theo khách hàng/SKU. PaymentTransaction lưu sự kiện provider có idempotency, Refund tham chiếu giao dịch và AuditLog lưu actor, hành động, timestamp đã loại dữ liệu nhạy cảm. Chọn số nguyên đơn vị nhỏ nhất với currency hoặc Decimal theo quy tắc làm tròn đã thống nhất. Thêm state machine, constraints và index theo query. Lập backfill và đối soát trước khi áp constraints.

V0.2.0B thêm AuthSession với digest, role snapshot, expiry và revocation. Trigger thu hồi khi role/active đổi. [Migration runbook](AUTH_SESSION_MIGRATION.md)

## V0.2.0C

Cart có owner bắt buộc và unique. CartItem unique theo cart/game, quantity 1–10. Game có CHECK nonnegative stock và giá trong giới hạn. Order thêm UUID idempotency theo owner, fingerprint và hạn reservation. OrderItem giữ giá đơn vị đã làm tròn. Migration thêm constraints và indexes, giữ hai migration B và toàn bộ order history. [Preflight](COMMERCE_MIGRATION_PREFLIGHT.md) · [Rollback](COMMERCE_MIGRATION_ROLLBACK.md)

## V0.2.0D

Giữ ba migration và schema C. Restore giữ owner, cart, order item, AuthSession và trigger. Worker role mô phỏng được phép đọc order, line, game, session, update order status và stock, lock và delete AuthSession. Role đó bị từ chối User.password và DDL. Production tách schema owner, API role và worker role khi provision. [Release gate](SECURITY_RELEASE_GATE.md)

## V0.3.0A

Migration thứ tư bổ sung NUMERIC và currency nullable. [Data dictionary](DATABASE_DATA_DICTIONARY.md), [preflight](MONEY_MIGRATION_PREFLIGHT.md), [recovery](MONEY_MIGRATION_ROLLBACK.md).

## V0.3.0B

Catalog SKU áp dụng qua migration append-only. Giữ Game, CartItem, OrderItem và AuthSession cũ. New FK ghép buộc SKU thuộc đúng Game. [Schema](CATALOG_MODEL.md) · [Cutover](CATALOG_MIGRATION_ROLLBACK.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Không migration D. Giữ chỉ mục C và đo EXPLAIN ANALYZE trên 10.000 Game tổng hợp. [Catalog search](CATALOG_SEARCH.md)

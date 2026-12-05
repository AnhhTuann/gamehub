# Database

| Model | Quan hệ và constraints hiện hành |
|---|---|
| User | Email unique. Có carts, orders, reviews và Game.addedBy. Role là chuỗi, isActive mặc định true |
| Genre | Slug unique, rawgId nullable unique, liên kết nhiều Game |
| Game | rawgId unique. Genre và người thêm optional. Float price, Int stock |
| Cart | User optional, Float total. Có thể nhiều cart cho một user |
| CartItem | Cart cascade delete, liên kết Game. Thiếu unique cart/game và kiểm tra quantity dương |
| Order | User optional, snapshots liên hệ, Float tổng/discount/shipping, trạng thái chuỗi |
| OrderItem | Order cascade delete, Game FK, quantity Int, giá snapshot Float |
| Payment | Order cascade delete, transactionId nullable thiếu unique, amount Float, status chuỗi |
| Coupon | Code unique, loại chuỗi, bộ đếm và giới hạn chưa ràng buộc |
| Review | FK user/game cascade delete, thiếu unique theo cặp và giới hạn rating |

Schema dùng UUID dạng String, unique tạo index cho trường tương ứng, thiếu index khai báo cho FK và truy vấn order theo user/time. Xem `backend/prisma/schema.prisma`. Không thay schema ở V0.1.0A.

## Mô hình dự kiến

Publisher và Developer gắn vào Game qua bảng nối khi có nhiều bên. Platform và GameEdition định danh SKU. KeyInventory quản lý lô, ProductKey mã hóa và định danh bằng fingerprint unique. GameLicense gắn quyền sử dụng với OrderItem và khách hàng. Wishlist unique theo khách hàng/SKU. PaymentTransaction lưu sự kiện provider có idempotency, Refund tham chiếu giao dịch và AuditLog lưu actor, hành động, timestamp đã loại dữ liệu nhạy cảm. Chọn số nguyên đơn vị nhỏ nhất với currency hoặc Decimal theo quy tắc làm tròn đã thống nhất. Thêm state machine, constraints và index theo query. Lập backfill và đối soát trước khi áp constraints.

V0.2.0B thêm AuthSession với digest, role snapshot, expiry và revocation. Trigger thu hồi khi role/active đổi. [Migration runbook](AUTH_SESSION_MIGRATION.md)

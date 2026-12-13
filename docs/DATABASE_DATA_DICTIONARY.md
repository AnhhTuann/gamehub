# Database data dictionary

Audit trên PostgreSQL 15.20 tổng hợp với ba migration V0.2.0 và bản mở rộng A. Đối chiếu schema Prisma, information_schema, pg_constraint, pg_indexes và pg_trigger. UUID được Prisma sinh dưới dạng TEXT. Các mốc thời gian là timestamp(3), giá Float cũ là double precision. Hầu hết FK ON UPDATE CASCADE. Bảng ghi các nullable fields, defaults và constraints có ảnh hưởng nghiệp vụ.

| Model | PK, FK, unique, indexes | Kiểu, defaults, nullable và CHECK | Callers, invariant và rủi ro |
|---|---|---|---|
| User | id PK, email unique | password, phone, address nullable. role CUSTOMER, isActive true, createdAt now | Auth, account, trigger revoke, commerce lock. Email collision xử lý B. Hash và PII private |
| AuthSession | digest PK, userId → User CASCADE. Index userId/revokedAt và expiresAt | role TEXT, expiresAt bắt buộc, revokedAt nullable | Auth, logout, cleanup. User trigger revoke khi role/isActive đổi. Giữ format token |
| Genre | id PK, rawgId Int unique nullable, slug unique | name/slug TEXT | Catalog eager relation. Nguồn metadata cần provenance |
| Game | id PK, rawgId Int unique, addedById → User và genreId → Genre, cả hai SET NULL | description/image/released và FK nullable. price 59.99, stock 0, rating 0, createdAt now. CHECK giá trong range và stock không âm. A thêm exact price/currency nullable, CHECK mirror/exponent | Catalog, seed, cart, checkout và worker. Đổi SKU cần giữ stock và FK |
| Cart | id PK, userId unique → User RESTRICT | totalAmount 0, createdAt now. CHECK tổng legacy trong range. A thêm exact nullable | Một giỏ mỗi owner. Tổng hiển thị từ dòng hiện tại |
| CartItem | id PK, cartId → Cart CASCADE, gameId → Game RESTRICT. Unique cartId/gameId, index gameId | quantity Int CHECK 1–10 | Cart và checkout giới hạn tổng 50. Remap SKU cần giữ owner |
| Order | id PK, userId nullable → User SET NULL. Unique userId/idempotencyKey. Index status/reservationExpiresAt và userId/createdAt | customerAddress, key, fingerprint, expiry nullable. status PENDING, discount/shipping 0, createdAt now. CHECK reservation fields/status. A thêm exact totals/currency nullable | Owner reads, checkout, cancel và worker. Giữ SUCCESS gốc, đọc UNVERIFIED. Fingerprint và deadline bất biến trong migration |
| OrderItem | id PK, orderId → Order CASCADE, gameId → Game RESTRICT | quantity Int, price Float snapshot. A thêm unitAmount nullable và CHECK mirror | Owner history và release. Snapshot giữ khi catalog đổi. Đánh giá index FK riêng khi có workload lớn hơn |
| Payment | id PK, orderId → Order CASCADE | transactionId nullable, provider TEXT, status PENDING, createdAt now. A thêm amountExact/currency nullable | Không có payment write live. Không suy currency từ order |
| Coupon | id PK, code unique | type TEXT, value Float, expiryDate/usageLimit nullable, usedCount 0, active true. A thêm valueExact/currency, CHECK chỉ FIXED có currency | Chưa áp dụng live. PERCENTAGE giữ nguyên tỷ lệ |
| Review | id PK, userId/gameId → User/Game CASCADE | rating Int, comment nullable, createdAt now | Chưa có runtime write. Uniqueness owner/game và CHECK rating còn theo dõi |

EXPLAIN chạy cho catalog page, owner history và expiry. Fixture nhỏ ưu tiên sequential scan và sort. Index owner/date và reservation đã tồn tại. Chưa thêm catalog/FK index khi chưa có bằng chứng từ workload lớn. Migration A giữ ID, FK, indexes, trigger và table-level worker permissions.

## V0.3.0B

Bảng tra FK, PK, index, CHECK, nullable, quyền và vòng đời catalog ở [Catalog model](CATALOG_MODEL.md).

## V0.3.0C

`MetadataCandidate` dùng PK runId + externalId, FK run RESTRICT. `MetadataObservation` dùng cặp source + externalId đơn nhất. `MetadataQuota` dùng source + period UTC. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

matchedSkuId và coverAttribution là projection theo truy vấn. Không có cột mới. [Catalog search](CATALOG_SEARCH.md)

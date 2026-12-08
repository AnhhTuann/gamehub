# Catalog cutover và khôi phục

1. Dừng API cũ và mọi tiến trình expire/tick/watch. Dừng các writer catalog và chờ giao dịch đang chạy. Giữ maintenance trong khi triển khai.
2. Chạy [preflight](CATALOG_MIGRATION_PREFLIGHT.md). Dùng `pg_dump --format=custom` và `pg_restore --exit-on-error --single-transaction` sang database mới. So snapshot và lịch sử migration trước khi chuyển.
3. Chạy `prisma migrate deploy` bằng tài khoản migration. Backfill và cutover dùng một transaction. Migration dùng cùng advisory lock với checkout, giữ lượng đang phục vụ trong OrderItem pending và đổi release reference sang SKU. Giá và tồn Game legacy được đóng băng ở cuối transaction.
4. So `prisma migrate diff`, chạy [đối soát](SKU_INVENTORY_RECONCILIATION.md), áp dụng [worker grants](../ops/postgres/catalog-worker.sql), khởi động API/worker mới và kiểm tra readiness. Dùng heartbeat mới trước khi mở checkout.
5. Nếu migration lỗi, giữ maintenance, xác minh transaction đã rollback và lịch sử Prisma, sửa nguyên nhân rồi dùng `prisma migrate resolve --rolled-back` cho bản ghi migration thất bại trước khi retry. Trước khi mở ghi, có thể chuyển về bản restore V0.3.0A đã kiểm tra cùng API/worker cũ. Sau khi mở ghi, giữ database mới và forward-recover để bảo toàn cart, session, order và reservation sau cutover. Bản dump trước cutover chỉ dùng làm nguồn tham chiếu khi đã có giao dịch mới.

Rehearsal tích hợp nằm trong `backend/test/money-upgrade.sh` với PostgreSQL test độc lập. Test restore và migrate tiếp từ bản V0.3.0A. [Bằng chứng](audits/V0.3.0B_CATALOG_SKU.md)

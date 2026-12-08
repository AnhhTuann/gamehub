# Catalog migration preflight

Chạy `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/catalog-preflight.sql` trên bản sao đã được phép. Kiểm tra lịch sử migration, CHECK/FK, định danh nguồn, slug thể loại, các quan hệ cart/order, reservation, idempotency, AuthSession và quyền role. Báo cáo phân loại READY, MAPPABLE, UNKNOWN_METADATA, UNKNOWN_CURRENCY, REQUIRES_REVIEW và BLOCKED. MAPPABLE chỉ xác nhận có thể bảo toàn bản ghi.

Dừng khi có lỗi quan hệ, duplicate, reservation không đủ reference hoặc dư tổng tồn cấp phát vượt kiểu INTEGER. Với các dòng thiếu metadata hoặc currency, giữ nguyên chứng cứ và đánh dấu SKU REVIEW_REQUIRED. Owner cung cấp bằng chứng identity và phạm vi phân phối trước khi mở bán. Migration dùng kiểm tra lại trong transaction, giữ lock tồn kho và các bảng legacy trong lúc đối chiếu.

Xác minh role worker có đúng column grants cho Order, OrderItem, Inventory và AuthSession, không thuộc role owner và không có quyền CREATE trên schema. Khởi động worker mới sau khi soát stock và đọc được heartbeat mới. [Runbook](CATALOG_MIGRATION_ROLLBACK.md)

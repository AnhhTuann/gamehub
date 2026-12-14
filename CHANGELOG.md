# Changelog

## V0.1.0A

- Bảo tồn baseline OmniWear/GameHub bằng tag archive.
- Kiểm kê chức năng, rủi ro, kết quả chạy local và hướng khôi phục.
- Thêm tài liệu và 24 skill dự án.
- Chuẩn hóa tên package frontend, mẫu biến môi trường và ignore rules.
- Bỏ theo dõi output WPF có thể tái tạo, giữ bản local và mã nguồn.

## V0.1.0B

- Runbook phát triển với phiên bản pin, Compose loopback, seed idempotent và kiểm tra fresh clone.
- JWT bắt buộc từ môi trường, frontend bỏ RAWG fallback và nhận GraphQL endpoint qua Vite.
- Thêm ESLint, Prettier, kiểm thử unit, GraphQL/PostgreSQL integration, Playwright và Windows CI.
- Xem [trạng thái gate](docs/milestones/V0.1.0.md) và [bằng chứng](docs/audits/V0.1.0B_TEST_EVIDENCE.md).

## V0.2.0A

- Nâng dependency Apollo/Express và các bản vá frontend. Audit CI kiểm tra ngưỡng Critical.
- Tách bootstrap, middleware, resolver và module nghiệp vụ. Thêm health, shared Prisma lifecycle và redaction log.
- Giữ SDL. Khóa operation chưa an toàn và hiển thị trạng thái thanh toán legacy là UNVERIFIED ở hợp đồng đọc order.

## V0.2.0B

- Session cookie HttpOnly có thể thu hồi, role registry và kiểm tra ownership ở GraphQL.
- Frontend hợp nhất Zustand auth, đăng nhập thật và bảo vệ route.
- Migration AuthSession additive và kiểm thử browser với backend thật.

## V0.2.0C

- Khắc phục DT-10 bằng migration Cart owner unique, line unique và giới hạn quantity.
- Đồng bộ Zustand với giỏ PostgreSQL và catalog định danh qua Game.id.
- Thêm checkout theo quote server, PENDING_PAYMENT, idempotency và release tồn kho khi hủy hoặc hết hạn.
- Portal hiển thị order thật và tình trạng reservation. Payment và key delivery chờ milestone tương ứng.

## V0.2.0D

Vá GraphQL Tools trên Node 22.23.5, nâng audit gate lên High, thêm request limits, cursor pagination, rate limiting, quota, worker heartbeat và session cleanup.

## V0.3.0A

Thêm NUMERIC và Money decimal string, chặn checkout currency chưa xác minh, giữ replay/cancel/expire legacy. [Audit](docs/audits/V0.3.0A_DATABASE_CURRENCY.md).

## V0.3.0B

Catalog quan hệ, edition/SKU, giá Decimal, tồn SKU và snapshot đơn mới. Migration bảo toàn lịch sử, giỏ và reservation. [Bằng chứng](docs/audits/V0.3.0B_CATALOG_SKU.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](docs/METADATA_ACQUISITION.md) · [Audit](docs/audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Thêm tìm kiếm PostgreSQL, danh sách facet và gợi ý, giữ Game ID và desktop. Cursor catalogPage chuyển sang phiên bản 1. [Catalog search](docs/CATALOG_SEARCH.md)

## V0.4.0A

Hợp nhất token Dracula và Lavender, chuyển preference có fallback, bổ sung primitive React, menu responsive, skip link, focus dialog lồng nhau và showcase dev. Bỏ ảnh ngoài dự phòng trong các route đang mount. Xem [QA](docs/audits/V0.4.0A_VISUAL_QA.md).

## V0.4.0B

Làm mới storefront, hỗ trợ liên kết cũ và giữ SKU theo bộ lọc. Đã bỏ đánh giá và yêu cầu máy giả. Chi tiết [hồ sơ storefront](docs/milestones/V0.4.0B.md).

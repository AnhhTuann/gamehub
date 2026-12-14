# GameHub

GameHub phát triển từ đồ án OmniWear thành cửa hàng game kỹ thuật số theo phong cách Modern Retro Dracula. Kho mã giữ lại Storefront, Customer Portal, Admin Dashboard, API GraphQL và hai ứng dụng desktop Windows.

| Phân hệ | Stack | Hiện trạng |
|---|---|---|
| Web | React, TypeScript, Vite, Tailwind, Apollo Client | Chạy local. Một số màn hình dùng dữ liệu mẫu |
| API và dữ liệu | Express, Apollo Server, Prisma, PostgreSQL | Catalog, phiên, phân quyền, giỏ và giữ hàng đã xác minh. Thanh toán và cấp key chờ V0.5.0 |
| Kho và vận hành | WPF trên .NET 8 và WinForms trên .NET 10 | Giữ nguyên mã nguồn. Cần kiểm thử trên Windows |

- [Chạy local](docs/DEVELOPMENT.md)
- [Audit V0.1.0A](docs/audits/V0.1.0A_FULL_AUDIT.md)
- [Ma trận chức năng](docs/FEATURE_MATRIX.md)
- [Kiến trúc](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Báo cáo bảo mật](SECURITY.md)

## Chạy phát triển

Dùng Node theo `.nvmrc`, npm 10.9.11 và Docker Compose. Chạy `npm run doctor`, `npm run setup`, `npm run db:up`, `npm run db:init`, `npm run db:seed` và `npm run dev`. Dừng bằng Ctrl+C và `npm run db:down`. [Cấu hình local và Windows](docs/DEVELOPMENT.md) · [CI](docs/CI.md) · [Xử lý lỗi](docs/TROUBLESHOOTING.md)

## Backend V0.2.0A

API dùng Apollo Server 5 và Express 5. Health kiểm tra HTTP và PostgreSQL riêng. Các thao tác quản trị và ghi đơn/giỏ chưa an toàn đang khóa theo [GraphQL contract](docs/GRAPHQL_CONTRACT.md). [Milestone](docs/milestones/V0.2.0.md)

V0.2.0B dùng phiên browser thật và role policy phía server. Xem [Authentication](docs/AUTHENTICATION.md), [RBAC](docs/RBAC.md) và [Migration runbook](docs/AUTH_SESSION_MIGRATION.md).

## V0.2.0C

Đăng nhập để dùng giỏ PostgreSQL. Checkout tạo đơn PENDING_PAYMENT và giữ hàng 15 phút. Portal xem và hủy đơn. Xem [giỏ hàng](docs/CART.md), [vòng đời đơn](docs/ORDER_LIFECYCLE.md) và [preflight trước migration](docs/COMMERCE_MIGRATION_PREFLIGHT.md).

## V0.2.0D

API giới hạn HTTP và GraphQL, có phân trang và rate budget. Checkout có quota theo tài khoản. Worker giải phóng reservation và dọn phiên. [API security](docs/API_SECURITY.md) · [Final verification](docs/audits/V0.2.0_FINAL_VERIFICATION.md)

## V0.3.0A

V0.3.0A bổ sung exact money, currency đã xác minh và migration bảo toàn lịch sử. [Milestone và bằng chứng](docs/milestones/V0.3.0.md).

## V0.3.0B

V0.3.0B chuyển việc mua và giữ hàng sang SKU. Game Detail hiển thị các biến thể thực tế. Dữ liệu legacy chưa xác minh giữ ở trạng thái chờ duyệt. [Catalog](docs/CATALOG_MODEL.md) · [Bằng chứng](docs/audits/V0.3.0B_CATALOG_SKU.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](docs/METADATA_ACQUISITION.md) · [Audit](docs/audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Shop hỗ trợ gợi ý, bộ lọc theo SKU, giá chính xác theo currency và phân trang bằng URL. [Catalog search](docs/CATALOG_SEARCH.md)

## V0.4.0A

Mở `/design` bằng Vite dev để xem [Dracula UI](docs/DESIGN_SYSTEM.md) với dữ liệu tổng hợp. [Kiểm kê](docs/audits/V0.4.0A_DESIGN_SYSTEM.md) · [Bằng chứng QA](docs/audits/V0.4.0A_VISUAL_QA.md).

## V0.4.0B

Trang chủ, Shop và chi tiết game dùng catalog PostgreSQL. Xem cách kiểm thử và giới hạn [hồ sơ storefront](docs/milestones/V0.4.0B.md).

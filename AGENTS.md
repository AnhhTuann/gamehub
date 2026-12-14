# Hướng dẫn làm việc với GameHub

Đọc milestone hiện hành và ma trận chức năng trước khi sửa hành vi. Chọn skill liên quan trong `.agents/skills/` theo mô tả. Bảo tồn checkpoint OmniWear, thay đổi của người dùng và cả hai desktop client. Thay đổi schema cần kế hoạch migration bảo toàn dữ liệu và cách rollback. Tách lỗi đã kiểm chứng khỏi phát hiện qua đọc mã. Dùng dữ liệu tổng hợp trên PostgreSQL local riêng khi kiểm thử. Ghi command, exit code và giới hạn xác minh. Không dùng dữ liệu mô phỏng để che lỗi API. Xem [quy tắc dự án](docs/PROJECT_RULES.md).

V0.1.0B dùng Node theo `.nvmrc` và npm trong root package manifest. Dùng `npm run setup` để tạo env và cài theo lockfile. Dùng Compose project và database riêng tên `gamehub_test` cho integration test. Ghi SHA của GitHub Actions cùng trạng thái từng job. Xem [runbook](docs/DEVELOPMENT.md) và [CI](docs/CI.md).

V0.2.0A dùng chung một Prisma client trong API process. Khi thêm resolver, cập nhật [GraphQL contract inventory](docs/GRAPHQL_CONTRACT.md) và [security tracking](docs/SECURITY_TRACKING.md). Giữ fail-closed đến khi policy B/C có test và dùng DB test riêng.

V0.2.0B yêu cầu kiểm tra policy và ownership server-side, cùng test session revoke bằng PostgreSQL thật. Xem [RBAC](docs/RBAC.md) và [Migration runbook](docs/AUTH_SESSION_MIGRATION.md).

V0.2.0C yêu cầu preflight, backup/restore và PostgreSQL riêng để kiểm thử cart/order. Giữ dữ liệu legacy nếu preflight bị BLOCKED. Dùng quote giá server, idempotency và release tồn kho trong transaction. Xem [runbook](docs/COMMERCE_MIGRATION_ROLLBACK.md) và [ma trận GraphQL](docs/GRAPHQL_COMMERCE.md).

## V0.2.0D

Giữ API loopback, GraphQL budget, quota trong transaction và heartbeat cho checkout staging/production. Chạy benchmark và security regression trên PostgreSQL riêng. [Gate](docs/SECURITY_RELEASE_GATE.md)

## V0.3.0A

V0.3.0A yêu cầu Decimal khi tính tiền, cấm tự gán currency cho legacy và bảo toàn fingerprint/deadline. [Chính sách](docs/MONEY_AND_CURRENCY.md) và [runbook](docs/MONEY_MIGRATION_ROLLBACK.md).

## V0.3.0B

Dừng API và worker cũ trong cửa sổ cutover. Giữ Game ID, đối soát tồn theo mapping SKU và chuyển reservation pending trong cùng transaction. Chỉ mở bán biến thể được duyệt. [Runbook](docs/CATALOG_MIGRATION_ROLLBACK.md)

## V0.3.0C

Chạy importer với role metadata riêng trên PostgreSQL test. Giữ credential ở backend và đối soát commerce trước/sau fixture. [Acquisition](docs/METADATA_ACQUISITION.md) · [Audit](docs/audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Giữ điều kiện bán trên cùng SKU, cursor gắn fingerprint, giá Decimal, cover có quyền. Benchmark chỉ chạy trên Compose gamehub_test riêng chưa seed commerce. [Catalog search](docs/CATALOG_SEARCH.md)

## V0.4.0A

Đọc [design system](docs/DESIGN_SYSTEM.md) trước khi đổi UI. Dùng token semantic, Button với submit tường minh và Dialog native. Chạy regression hai theme, Tab/Escape, reduced motion và kiểm tra ảnh local. Chỉ dùng projection được phép hiển thị và giữ showcase trong Vite dev.

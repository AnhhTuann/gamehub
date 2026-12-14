# Technical debt

| Mục | Hiện trạng | Đích |
|---|---|---|
| DT-01 | productService/orderService gọi productVariant và trường OmniWear. Resolver hiện dùng implementation khác | V0.2.0 kiểm kê caller, test hợp đồng rồi quyết định giữ archive hoặc thay |
| DT-02 | WPF dùng operation sản phẩm/kho cũ. WinForms hướng dẫn cũ và mock | V0.7.0 tách mục đích, tích hợp hợp đồng role-aware |
| DT-03 | Context và Zustand giỏ hàng lệch mô hình. AuthContext giữ phiên UI riêng, Apollo đọc token từ Zustand được khởi tạo qua localStorage | V0.1.0B lập kế hoạch bỏ đường state trùng |
| DT-04 | Admin khoảng 1.674 dòng, nhiều state/UI/fixture cùng file | V0.6.0 tách theo chức năng khi có API |
| DT-05 | frontend queries cũ, ứng viên dependency không dùng gồm @google/genai, express, dotenv. Backend axios chưa thấy import trong src | V0.1.0B kiểm tra import, lock và build trước khi giảm dependency |
| DT-06 | OmniWear trong namespaces, tên DB, theme key và docs | Đổi từng boundary. Giữ alias migration localStorage và project references, cùng PR rollback |
| DT-07 | README con cũ, preview thiếu, scaffold metadata | Root đã thay hướng dẫn. V0.1.0B đồng bộ docs con |
| DT-08 | Hình ảnh/font ngoài, cửa sổ RAWG cố định, thiếu asset license inventory | V0.4.0 kiểm tra tải, fallback và giấy phép |
| DT-09 | Thiếu suite tự động, test account policy, CI và budget performance | V0.1.0B tạo harness, V0.8.0 mở rộng |

## Cập nhật V0.1.0B

- DT-05 đã gỡ ứng viên không có import/config caller khỏi manifest và đồng bộ lockfile. Giữ các service, DTO và GraphQL document legacy trong source để đối chiếu hợp đồng.
- DT-09 đã có harness. Mở rộng coverage và budget performance ở V0.8.0. Lint ghi cảnh báo về unused, `any` và console để xử lý dần. Vite tiếp tục báo chunk vượt 500 kB.
- DT-10. `Cart.userId` thiếu unique, test yêu cầu đúng `PrismaClientValidationError` và bắt lỗi nếu thay đổi ngoài dự kiến. V0.2.0 quyết định mô hình mỗi user có một hay nhiều giỏ và cách chuyển dữ liệu. Schema giữ nguyên trong V0.1.0B.
- GH-01, GH-02, GH-04 theo dõi trong [security findings](SECURITY.md). Thêm defensive RBAC và order integrity coverage khi triển khai policy ở V0.2.0.
- WinForms CI đã xác nhận ba lỗi tham chiếu `GlobalState` chưa định nghĩa. V0.1.0B khôi phục state phiên mock và thống nhất thuộc tính `Role`. Kết nối xác thực và GUI vẫn thuộc V0.7.0.

## V0.2.0A

- Bỏ hai service OmniWear không còn caller active. Giữ revision trong Git. WPF operations và DTO legacy tiếp tục theo dõi ở V0.7.0.
- DT-10 giữ nguyên expected failure và Prisma schema. V0.2.0C cần quyết định cardinality, xử lý các dòng trùng nếu có, backfill trước constraint và rollback theo từng bước.
- Session lifecycle, role và ownership toàn hệ chờ B. Inventory và order integrity chờ C. Rate/query limits, High transitive và release blockers chờ D. [Trạng thái findings](SECURITY_TRACKING.md)

V0.2.0B giữ DT-10 chờ C. Shared rate limit, cleanup expired sessions, email verification/reset, desktop credentials và thao tác công nhận/đổi role có audit trail chờ pha tương ứng. Admin cũ được giữ để tham khảo khi có API thật.

## V0.2.0C

DT-03 đóng cho auth/cart runtime. DT-10 đóng bằng constraints và successful regression. Dữ liệu legacy dirty phải qua quy trình preflight. Giữ debt currency và Float migration ở V0.3.0, payment/key delivery ở V0.5.0, giới hạn API/High advisory ở V0.2.0D. Vận hành cần scheduler cho command expire.

## V0.2.0D

Giữ advisory inventory lock và rate counters của một API process. Load đa instance, lock-wait, tail latency và edge DoS review thuộc V0.8.0. Gỡ GraphQL Tools override khi Apollo hỗ trợ bản vá. GH-12 chờ bằng chứng rotation. [Benchmark](audits/V0.2.0D_PERFORMANCE_BASELINE.md)

## V0.3.0A

Currency mapping dataset thật, loại bỏ Float mirrors sau khi migrate mọi caller và đưa RAWG acquisition về server vẫn mở. [V0.3.0](milestones/V0.3.0.md).

## V0.3.0B

Game còn cột Float, giá exact, currency và stock lịch sử phục vụ đối soát; cột commercial đóng băng. Region-specific checkout và desktop SKU operations chờ công việc tiếp theo. Dataset thật cần mapping có chứng cứ.

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

OPEN cho Float mirrors, commercial fields legacy bị đóng băng, GraphQL cũ, caller catalog trùng, bundle >500 kB, shared inventory lock, rate single-instance, GH-12, p95 facets và price sort. Dữ liệu, media, mapping và GUI còn BLOCKED. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

Còn bundle >500 kB, font ngoài, review và requirements mẫu, một số class literal, hover/animation cũ và heading độc lập. Cần đọc bằng screen reader, kiểm tra các ngôn ngữ, font CJK, thiết bị thật và ảnh được cấp quyền. Tiếp tục theo dõi price sort và facet p95. [Kiểm kê](audits/V0.4.0A_DESIGN_SYSTEM.md).

## V0.4.0B

Bundle chính còn trên 500 kB. Cần kiểm tra ảnh có giấy phép thật, trình đọc màn hình và theo dõi độ trễ facets, price sort. Xem [hồ sơ storefront](milestones/V0.4.0B.md).

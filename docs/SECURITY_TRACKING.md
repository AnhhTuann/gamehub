# Theo dõi security findings V0.2.0A

MITIGATED là biện pháp tạm thời đã kiểm thử. VERIFIED ghi nhận kiểm tra trạng thái hẹp có bằng chứng. OPEN còn nguyên công việc. Không dùng thay đổi cấu trúc để đóng finding.

| ID | Severity | Module và nguyên nhân | Biện pháp | Đích | Regression | Status |
|---|---|---|---|---|---|---|
| GH-01 | Critical | GraphQL users/orders quyền toàn cục | Fail closed, myOrders giữ owner | B | HTTP denied và owner orders | MITIGATED |
| GH-02 | Critical | Order write thiếu quyền/transition | Fail closed updateOrderStatus | B/C | HTTP denied | MITIGATED |
| GH-03 | Critical | JWT fallback lịch sử | Env bắt buộc, sign/verify chung key và HS256 | A | CLI thiếu JWT exit 1 | VERIFIED |
| GH-04 | Critical | Checkout tin giá client, ghi SUCCESS | Khóa createOrder. Trạng thái cũ đọc là UNVERIFIED, giữ dữ liệu | C | HTTP denied và fixture owner order | MITIGATED |
| GH-05 | High | Cart/order thiếu invariant | Khóa cart writes và order writes. DT-10 còn mở | C | HTTP denied và expected failure | MITIGATED |
| GH-06 | High | Catalog trả contributor dưới type User | Field nullable addedBy trả null tất cả caller | B | HTTP catalog giữ game và không trả email | MITIGATED |
| GH-07 | High | Role và vòng đời JWT | Không dùng role claim cho quyền quản trị. Self-read kiểm tra account active, vòng đời token còn mở | B | Auth/register/liveness integration | MITIGATED |
| GH-08 | High | Cây dependency và Apollo EOL | Express/Apollo/Vite/Router đã cập nhật. 0 Critical trong audit hiện hành. High Apollo transitive còn mở | D | Audit CI, HTTP contract | MITIGATED |
| GH-09 | High | UI key mẫu, thiếu kho thật | Kho và cấp quyền chưa triển khai | V0.5.0 | Chờ sandbox nghiệp vụ | OPEN |
| GH-10 | Medium | Origin và giới hạn xử lý API | Origin ngoài allowlist nhận HTTP 403, loopback. Rate/depth limits chờ D | D | CORS preflight integration | MITIGATED |
| GH-11 | Medium | Client token storage, lỗi nội bộ lộ chi tiết | Error mapping và log sự kiện theo request ID. LocalStorage chờ B | B/D | Test injection bắt lỗi và kiểm tra redaction | MITIGATED |
| GH-12 | Medium | Credential mẫu trong lịch sử | Environment tách riêng. Xoay credential thật ở nơi từng dùng | D | Baseline review và staged diff | MITIGATED |
| GH-13 | Medium | Checkout quantity và phone placeholder | Mutation checkout khóa | C | HTTP denied | MITIGATED |
| GH-14 | Informational | Chưa có chính sách Warehouse | Operations quản trị khóa, role matrix chờ B | B/V0.7.0 | HTTP admin mutation denied | OPEN |

## V0.2.0B

| ID | Status | Bằng chứng |
|---|---|---|
| GH-01 | VERIFIED | Owner-scoped account/order; users/orders toàn cục vẫn khóa |
| GH-02 | MITIGATED | updateOrderStatus khóa đến C |
| GH-06 | VERIFIED | Contributor field null, nested/alias tests |
| GH-07 | VERIFIED | Cookie lifecycle, active account, role snapshot và revocation trigger |
| GH-11 | VERIFIED | Browser bỏ token storage, clear Apollo và localStorage auth keys. Error mapping từ A giữ nguyên |
| GH-14 | MITIGATED | Warehouse có self policy. Inventory nghiệp vụ chờ V0.7.0 |

## V0.2.0C

| ID | Trạng thái | Bằng chứng |
|---|---|---|
| GH-02 | MITIGATED | Chỉ mở owner cancel theo state machine. updateOrderStatus bị khóa |
| GH-04 | VERIFIED | Giá DB, quote và snapshot, legacy SUCCESS vẫn UNVERIFIED |
| GH-05 | VERIFIED | Quantity, idempotency, rollback, 20 buyers và release đồng thời |
| GH-09 | MITIGATED | Bỏ key giả và thao tác tạo key giả trên web. Kho và cấp key vẫn OPEN |
| GH-13 | VERIFIED | Contact input thật, quantity từ giỏ, không nhận thông tin thẻ |

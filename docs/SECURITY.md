# Phát hiện bảo mật

Bảng đầu ghi nhận trạng thái ở baseline V0.1.0A. Bằng chứng qua đọc mã trừ kết quả npm audit. Kiểm tra runtime chỉ dùng truy vấn catalog local vô hại.

| ID | Severity | Phát hiện và nơi xác minh | Hướng xử lý |
|---|---|---|---|
| GH-01 | Critical | users/orders thiếu guard trong resolvers, User và Order có email/điện thoại/địa chỉ | Guard theo role, lọc field và kiểm thử ownership |
| GH-02 | Critical | updateOrderStatus thiếu auth và ghi chuỗi status tùy ý | Guard, enum/state machine và audit trail |
| GH-03 | Critical | JWT fallback hardcode ở index và authService | Bắt buộc secret runtime, xoay khóa và lập kế hoạch vô hiệu token cũ |
| GH-04 | Critical | createOrder tính tổng từ giá client và ghi SUCCESS thiếu xác nhận thanh toán | Giá server, trạng thái pending, provider verification |
| GH-05 | High | Không ràng buộc số lượng dương, giỏ rỗng, line trùng hoặc idempotency. Đọc rồi ghi stock trong transaction có thể làm lệch tồn kho | Kiểm tra đầu vào và cập nhật có điều kiện, khóa hoặc isolation phù hợp |
| GH-06 | High | Game.addedBy public trả kiểu User có thông tin liên hệ | Dùng DTO public tối thiểu |
| GH-07 | High | Role JWT dùng đến hạn 7 ngày, thiếu kiểm tra isActive, thu hồi hoặc vòng đời refresh | Kiểm tra phiên và quyền hiện hành |
| GH-08 | High | npm audit báo một critical mỗi package tree, chưa đánh giá reachability | Triaging advisory và kiểm thử bản sửa theo lock |
| GH-09 | High | Key sinh bằng Math.random ở Admin/Portal, thiếu kho khóa và license | Nguồn key hợp lệ, lưu an toàn, cấp idempotent |
| GH-10 | Medium | CORS mở, thiếu rate limit, GraphQL depth/complexity/pagination policy | Origin allowlist và giới hạn chi phí request |
| GH-11 | Medium | Token trong localStorage, lỗi nghiệp vụ và lỗi Prisma thiếu lớp ánh xạ thống nhất | Chính sách session, error masking và logging có lọc |
| GH-12 | Medium | Compose/dev seed và frontend có giá trị cố định được hardcode trong lịch sử | Externalize config, rà và rotate nếu từng dùng thật |
| GH-13 | Medium | Checkout gửi quantity 1 và điện thoại placeholder | Dùng quantity thực và trường đã validate |
| GH-14 | Informational | WAREHOUSE có trong comment schema, chưa có policy sử dụng | Xác định quyền riêng cho desktop |

Bcrypt cost 10 và xác thực password bằng compare được ghi nhận trong authService. Payment/refund/coupon có mô hình hoặc UI từng phần, cần kiểm thử hợp đồng sau khi triển khai.

`CartService.getOrCreateCart` gọi `findUnique({ where: { userId } })` trong khi userId thiếu unique. Đây là lỗi hợp đồng Prisma. Khi sửa cần tránh cho cart client tự tạo Game và định giá catalog từ payload như nhánh `addToCart` hiện tại. Gộp vào GH-05.

## Cập nhật V0.1.0B

- GH-03 đã bỏ JWT fallback ở `backend/src/index.js` và `backend/src/services/authService.js`. Backend yêu cầu JWT secret đủ dài từ môi trường. Xoay secret nếu từng dùng fallback, sau đó yêu cầu đăng nhập lại.
- GH-10 đã giới hạn origin cấu hình và bind loopback. Rate limiting và giới hạn chi phí query vẫn mở.
- GH-12. Lịch sử chứa credential hoặc giá trị credential mẫu trong `backend/docker-compose.yml` (DB), `backend/src/services/seed.js` (tài khoản seed), hai đường dẫn JWT ở trên, `frontend/src/pages/Shop.tsx` (RAWG), và thông tin đăng nhập mock trong `desktop-app/OmniWear.WinForms/Services/ApiService.cs`. Thu hồi key RAWG cũ, thay credential DB và mật khẩu seed ở mọi môi trường đã dùng chúng. Các giá trị mock không được dùng làm tài khoản thực. Giữ tag archive và lịch sử theo yêu cầu bảo tồn.
- GH-08. Audit V0.1.0B báo frontend 9 mục (7 high, 2 moderate) và backend 12 mục (1 critical, 7 high, 4 moderate). Critical hiện tại liên quan `proxy-addr` trong cây backend. Kiểm tra advisory, dependency path và phạm vi sử dụng, sau đó cập nhật có mục tiêu với test HTTP và proxy. Các lỗi quyền GH-01/GH-02 và tính toàn vẹn GH-04 còn mở. Theo dõi ở V0.2.0 trước khi cân nhắc triển khai.

## Cập nhật V0.2.0A

Apollo Server 5 và Express 5 đã thay các phiên bản tại baseline. Audit sau thay đổi ghi 0 Critical. Một High trên `@graphql-tools/utils` vẫn mở và được phân tích riêng. Backend khóa thao tác quản trị và checkout khi chưa có policy và kiểm tra thanh toán. Xem [dependency audit](audits/V0.2.0A_DEPENDENCIES.md) và [trạng thái GH-01 đến GH-14](SECURITY_TRACKING.md).

V0.2.0B dùng opaque cookie session, kiểm tra role hiện hành, CSRF origin và kiểm thử data isolation. Giao dịch vẫn khóa tới C. [Security tracking](SECURITY_TRACKING.md)

V0.2.0C bảo vệ cart và order bằng owner binding, quote server, idempotency và conditional stock update. Giữ lịch sử SUCCESS dưới dạng UNVERIFIED. Checkout và Portal dùng kết quả API thật, với payment và key delivery hiện chưa khả dụng. [Bằng chứng](audits/V0.2.0C_COMMERCE_INTEGRITY.md)

## V0.2.0D

Advisory GHSA-c4qx-w738-7hr3 đã vá. API thêm resource budgets, Origin checks và worker readiness. [Threat model](THREAT_MODEL.md) · [Ma trận GH-01 đến GH-14](SECURITY_TRACKING.md)

## V0.3.0A

Checkout lấy nguồn price, currency và quote từ server. Metadata ngoài và currency chưa xác minh không thể cấp quyền mua. [Money](MONEY_AND_CURRENCY.md).

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

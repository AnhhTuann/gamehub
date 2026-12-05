# Phát hiện bảo mật

Các mục dưới đây đều mở. Bằng chứng qua đọc mã trừ kết quả npm audit. Kiểm tra runtime chỉ dùng truy vấn catalog local vô hại.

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

# Quy tắc dự án

- Giữ lịch sử đồ án và cả hai ứng dụng Windows. Dùng thay đổi nhỏ có thể revert.
- Giữ nhận diện Dracula và các token ngữ nghĩa. Thiết kế giao diện nguyên bản.
- Bảo vệ schema và dữ liệu. Test trên database riêng và rà mọi thao tác ghi trước khi chạy.
- Ghi nguồn dữ liệu và trạng thái từng tính năng. Thanh toán, refund và key cần bằng chứng nghiệp vụ riêng.
- Dùng lockfile hiện hành. Xem xét bản nâng cấp theo từng dependency và chỉ đổi framework khi được duyệt.
- V0.1.0A chỉ audit và thiết lập nền tảng local.

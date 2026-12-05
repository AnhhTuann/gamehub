# Hướng dẫn làm việc với GameHub

Đọc milestone hiện hành và ma trận chức năng trước khi sửa hành vi. Chọn skill liên quan trong `.agents/skills/` theo mô tả. Bảo tồn checkpoint OmniWear, thay đổi của người dùng và cả hai desktop client. Thay đổi schema cần kế hoạch migration bảo toàn dữ liệu và cách rollback. Tách lỗi đã kiểm chứng khỏi phát hiện qua đọc mã. Dùng dữ liệu tổng hợp trên PostgreSQL local riêng khi kiểm thử. Ghi command, exit code và giới hạn xác minh. Không dùng dữ liệu mô phỏng để che lỗi API. Xem [quy tắc dự án](docs/PROJECT_RULES.md).

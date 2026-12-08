# Khôi phục sau import

Dừng CLI, xác minh database target và xem run ID, trạng thái, cursor và candidate. Resume acquisition từ cursor cuối. Apply lại run STAGED để tiếp tục xử lý các candidate chưa apply. Giữ conflict để review thủ công. Owner có thể xử lý giới hạn hiển thị bằng cách thu hồi displayAllowed.

Bản backup dùng cho rehearsal và truy vết. Khôi phục sang database riêng bằng pg_restore và chạy prisma migrate deploy/diff. Với database đã nhận giao dịch mới, sửa tiến tới ở các trường metadata đã duyệt. Tránh xóa hàng loạt Game vì có thể đã có reference thương mại. Nếu cần dọn candidate theo quyền nguồn, đối soát run và giữ hash/tóm tắt cần thiết trước khi xóa nội dung bằng role owner.

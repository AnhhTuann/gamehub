# Rollback và backup/restore V0.2.0C

1. Pause writer và tác vụ expire theo kế hoạch bảo trì. Đối chiếu backup trước migration bằng `pg_restore --exit-on-error` vào database mới. Giữ nguyên database nguồn, ghi watermark và số liệu User, Cart, Order, OrderItem, AuthSession.
2. Nếu apply fail, transaction SQL rollback. Kiểm tra constraints và dữ liệu rồi rà migration tracking. Dùng `prisma migrate resolve --rolled-back 20261207000100_commerce` chỉ khi Prisma ghi failed migration và đã xác minh toàn bộ SQL được rollback. Dataset dirty chờ remediation đã duyệt.
3. Nếu schema đã apply và hệ thống có đơn mới, bảo toàn DB hiện tại và để tác vụ expire chạy để giải phóng reservation. Có thể tạm rollback ứng dụng sang bản B để đóng commerce writes, giữ schema và dữ liệu mới. Kiểm tra schema và đọc legacy trước khi phục vụ traffic.
4. Chỉ dùng backup trước migration để chuyển DB nếu chưa có giao dịch sau watermark hoặc đã có kế hoạch đối soát và phát lại toàn bộ dữ liệu sau watermark. Kiểm tra session trigger, catalog, user, order history. Nếu cần tránh mở lại phiên cũ trong bản restore, xoay session secret và yêu cầu đăng nhập lại. Không reset hoặc ghi đè DB nguồn.

Diễn tập local dùng database nguồn mô phỏng B và database restore riêng. `pg_dump -Fc`, `prisma migrate deploy` và `pg_restore --exit-on-error` exit 0. Hai DB giữ 1 line quantity 2, 1 legacy SUCCESS, 1 AuthSession active và 1 trigger thu hồi. Chỉ bản nâng cấp có index Cart_userId_key. Sau khi đổi role trên bản nâng cấp, phiên bị thu hồi.

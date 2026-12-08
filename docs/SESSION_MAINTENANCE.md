# Session maintenance

Opaque token, HMAC digest, JWT_SECRET tương thích cấu hình từ V0.2.0B và retention của log giữ nguyên. TTL phiên tuyệt đối tám giờ. Cleanup chỉ xóa AuthSession có expiresAt cũ hơn bảy ngày, kể cả phiên đã revoke. Phiên revoke mới được giữ đến hết cửa sổ. Query dùng AuthSession.expiresAt index, batch 250 và advisory lock riêng. User, Order và log sự kiện vẫn giữ nguyên.

`npm --prefix backend run sessions:dry-run` xuất tối đa số dòng trong một batch, không ghi DB. `npm --prefix backend run sessions:cleanup` xóa một batch. Worker chạy cleanup sau expiry. Test xác minh 251 dòng hợp lệ bị xóa qua hai lượt, ca active và revoke gần đây vẫn giữ, lượt thứ ba xóa 0 dòng.

Khi xoay JWT_SECRET, tạo bí mật entropy mạnh bằng secret store, đồng bộ các process API và yêu cầu đăng nhập lại vì digest cookie thay đổi. Không log bí mật, digest hoặc token. Xác minh cookie mới, logout, account disabled và trigger role. Giữ log đã redacted theo retention của vận hành.

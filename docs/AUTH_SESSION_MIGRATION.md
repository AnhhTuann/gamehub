# Runbook migration AuthSession

Fresh database dùng `npm run db:init` hoặc `prisma migrate deploy`. Migration đầu tái tạo schema tại v0.2.0a. Migration auth chỉ thêm AuthSession, FK, indexes và trigger. Hai migration không đổi User/Order rows, email, Cart hoặc catalog. Khóa cũ không cấp quyền sau chuyển đổi.

Với database đã có schema từ `db push`, diễn tập trên bản sao synthetic. So sánh schema với v0.2.0a bằng Prisma migrate diff và xử lý drift trước khi đánh dấu baseline. Chụp backup đã xác minh, ghi số dòng User/Order và đếm nhóm collision bằng truy vấn sau, lưu kết quả đếm thay cho email.

```sql
SELECT count(*) FROM (
  SELECT lower(email) FROM "User" GROUP BY lower(email) HAVING count(*) > 1
) AS collisions;
```

Trên database đích đã duyệt và đúng baseline, chạy `prisma migrate resolve --applied 20261205000000_baseline` rồi `prisma migrate deploy`. Đối chiếu số dòng, trigger và AuthSession, chạy login/role revocation trên bản sao. Không resolve baseline nếu có drift. Không tự chạy trên database legacy.

Rollback vận hành ưu tiên giữ bảng additive và khóa private operations cho đến khi có bản an toàn. Để hoàn tác migration trên môi trường diễn tập, restore backup trước migration vào database mới và đối chiếu User/Order trước khi chuyển URL. Không bật lại JWT 7 ngày trên hệ thống đang phục vụ traffic. Session mới phải cấp lại sau restore.

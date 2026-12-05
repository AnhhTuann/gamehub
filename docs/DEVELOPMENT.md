# Phát triển local

1. Cài Node và npm theo baseline trong [Testing](TESTING.md). Chạy `npm ci` trong frontend và backend.
2. Tạo PostgreSQL local riêng. Compose cũ ở `backend/docker-compose.yml` dùng cổng 5433 và cấu hình dev cố định. Kiểm tra cổng và container trước khi dùng.
3. Copy `backend/.env.example` thành `backend/.env`. Điền URL local và JWT secret ngẫu nhiên do bạn tạo. Sau khi kiểm tra database đích, chạy `npx --no-install prisma validate`, `npx --no-install prisma generate` và `npx --no-install prisma db push` cho database mới.
4. Seed hiện tại xóa nhiều bảng. Chỉ cân nhắc chạy `npm run seed` trên database mới, chuyên dụng và đã xác minh rỗng. Có thể smoke test catalog với kết quả rỗng.
5. Chạy `npm run dev` trong backend và frontend. Đổi cổng Vite bằng `npm run dev -- --host 127.0.0.1 --port 3001 --strictPort` nếu cần. Apollo frontend hiện cố định cổng API 4000.
6. Frontend đọc `VITE_RAWG_API_KEY` cho catalog ngoài. Biến Vite xuất hiện trong bundle browser. Để trống khi audit offline.
7. Dùng Windows và SDK phù hợp cho từng csproj. Linux cross-build cần SDK và Windows targeting packs, chỉ xác nhận biên dịch.

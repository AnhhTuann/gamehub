# Xử lý lỗi phát triển

| Triệu chứng | Kiểm tra và cách xử lý |
|---|---|
| Doctor báo sai version | Dùng phiên bản Node trong `.nvmrc` và npm trong root `package.json`. Kiểm tra `node -v`, `npm -v` và `docker compose version` |
| Cổng bận | Linux kiểm tra `ss -ltn`, Windows dùng `Get-NetTCPConnection -State Listen`. Chọn cổng khác trong root env trước setup. Với env sẵn có, đồng bộ backend `PORT`, `DEV_ORIGINS`, frontend `VITE_GRAPHQL_URL`, hoặc `DATABASE_URL` nếu đổi cổng DB |
| Compose không healthy | Dùng `docker compose ps`, `docker compose logs postgres`. Named volume có thể đã được khởi tạo với mật khẩu trước đó. Giữ thông số gốc hoặc dùng Compose project mới |
| API báo JWT_SECRET | Tạo giá trị ngẫu nhiên bằng `node -p "require('node:crypto').randomBytes(32).toString('hex')"` và lưu trong backend env. Đăng nhập lại khi đổi khóa |
| Catalog smoke báo GraphQL errors | Kiểm tra `npm run db:validate`, `npm run db:init`, tình trạng PostgreSQL và URL cùng cổng. Smoke đọc PostgreSQL qua resolver thật |
| RAWG trống hoặc Product không tìm thấy | Kiểm tra khóa cá nhân và trạng thái API. Browser suite dùng fixture riêng cho RAWG |
| Windows báo thiếu SDK | Chạy `dotnet --list-sdks` trong thư mục từng desktop project và đối chiếu `global.json` |

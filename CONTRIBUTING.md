# Đóng góp

1. Kiểm tra working tree và chọn branch theo milestone.
2. Cài JavaScript bằng `npm ci` trong từng ứng dụng. Chuẩn bị database local riêng theo [Development](docs/DEVELOPMENT.md).
3. Giữ thay đổi trong phạm vi đã thống nhất. Với GraphQL, đối chiếu schema, resolver và caller web hoặc desktop.
4. Chạy các kiểm tra thích hợp trong [Testing](docs/TESTING.md). Ghi bằng chứng và blocker trong PR.
5. Đọc staged diff, rà secret và ghi cách rollback trước khi commit.

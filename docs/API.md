# GraphQL API

API local ở `POST /graphql`. Query catalog public. Session tự đọc cần JWT và tài khoản active. Các operation quản trị và giao dịch chưa an toàn trả `FORBIDDEN`. `user`, `cart`, `order` trả `NOT_FOUND` có kiểm soát. Xem mapping từng resolver và caller trong [GraphQL contract inventory](GRAPHQL_CONTRACT.md).

`GET /health/live` kiểm tra HTTP. `GET /health/ready` thực hiện `SELECT 1` qua Prisma và trả HTTP 503 khi fail hoặc quá 1 giây. HTTP có `X-Request-Id`. GraphQL errors tách code nghiệp vụ, lỗi hợp đồng GraphQL và lỗi nội bộ chung. Log chỉ ghi event, mã lỗi và request ID, không ghi câu truy vấn hay variables.

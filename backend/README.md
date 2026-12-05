# GameHub GraphQL API

Express, Apollo Server, Prisma 5 và PostgreSQL 15. Chạy từ root theo [runbook](../docs/DEVELOPMENT.md). Backend nạp `.env` của thư mục này, nghe loopback và yêu cầu `DATABASE_URL` cùng `JWT_SECRET` hợp lệ.

`npm test` chạy hợp đồng GraphQL và kiểm thử cấu hình. `npm run test:integration` cần PostgreSQL loopback riêng tên `gamehub_test`, schema đã khởi tạo và fixture đã seed. [Hợp đồng API](../docs/API.md) · [Security debt](../docs/SECURITY.md)

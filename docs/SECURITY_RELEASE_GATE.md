# Security release gate

- Giữ Node/npm pin, kiểm tra cả hai lockfile bằng npm ci, audit ở ngưỡng High, và scan chữ ký credential trên dòng thay đổi.
- Kiểm tra DB target, preflight, backup thử restore, migration history và Prisma diff. V0.2.0D dùng nguyên ba migration.
- Dùng một API process với TLS loopback proxy, origin HTTPS cùng site và Secure cookie. Xác minh trust proxy, cấu hình secret store, backup và phạm vi quyền DB runtime.
- Chạy worker, quan sát heartbeat, thử backlog, restart, DB unavailable và cancel/expire. Chặn checkout mới khi worker stale ở staging/production.
- Chạy automation suite và live browser local/CI, xác minh 4 job trên đúng SHA. Windows Release build và GUI runtime là hai bằng chứng riêng.
- Ghi findings, residual risk, dependency override removal condition và benchmark. Chỉ gắn tag khi gate của A–D có bằng chứng thực tế.

Gate repository không thay cho stage rehearsal hoặc go-live approval. V0.3.0 catalogue/currency, V0.4.0 storefront, V0.5.0 payment/key delivery, V0.6.0 admin nghiệp vụ, V0.7.0 desktop runtime và production release là các mốc riêng.

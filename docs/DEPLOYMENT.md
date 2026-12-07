# Deployment

Baseline hiện hành gồm Vite local, Express local và PostgreSQL Docker. Chưa có pipeline production được xác minh. V0.9.0 cần staging tách dữ liệu, vault, TLS, cấu hình API URL/CORS, migration có backup, release artifacts, health checks và ngưỡng rollback đã tập dượt. Desktop cần Windows, SDK/runtime phù hợp, xác minh publish và endpoint theo môi trường.

V0.1.0B dùng GitHub Actions để kiểm tra Linux và Windows. Backend local chỉ bind loopback và nhận allowlist origin qua `DEV_ORIGINS`. Compose chỉ công bố PostgreSQL trên loopback và giữ volume khi `down`. [CI](CI.md) · [Backup và restore local](DEVELOPMENT.md#sao-lưu-và-phục-hồi-local)

## V0.2.0D

Xác minh TLS, same-site origins, proxy một hop, secret store, migration preflight/restore, DB runtime permissions, worker, heartbeat và alerts. Giữ Node theo .nvmrc và dùng một API process cho rate policy hiện tại. [Operational gate](SECURITY_RELEASE_GATE.md)

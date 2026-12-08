# Runbook nhập metadata

Tạo role LOGIN riêng tên `gamehub_importer` trên database loopback `gamehub_test` hoặc `gamehub_dev`, rồi chạy `psql -v importer_role=gamehub_importer -f ops/postgres/catalog-importer.sql` bằng database owner. Role import không được thuộc role owner. Cấu hình `CATALOG_DATABASE_URL` trong env backend của operator. Backup và kiểm tra restore trước khi apply.

Chỉ bật `RAWG_USAGE_APPROVED=true` sau khi xác minh quyền cho project và account. Đặt `RAWG_API_KEY` ở backend, khai báo ngân sách ngày/tháng theo account và giữ minute/run budget thấp. Thiếu key báo `CONFIGURATION_REQUIRED` khi quyền sử dụng đã được bật. Mặc định lệnh import in kế hoạch, không ghi DB hoặc gửi request.

```bash
npm --prefix backend run catalog -- sources
npm --prefix backend run catalog -- import --limit 10 --dry-run
npm --prefix backend run catalog -- import --limit 10 --stage
npm --prefix backend run catalog -- review --run-id RUN_ID
npm --prefix backend run catalog -- review --run-id RUN_ID --apply
npm --prefix backend run catalog -- report
```

Review in Game ID liên quan, số taxonomy/media, conflict và số request. Chỉ apply run đã STAGED. Apply có thể chạy lại sau lỗi. Conflict giữ lại để owner xử lý, Game commerce và session nằm ngoài quyền role.

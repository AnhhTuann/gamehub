# Migration preflight V0.2.0C

Chạy `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/commerce-preflight.sql` trên bản sao phù hợp hoặc phiên read-only đã được duyệt. Báo cáo chỉ xuất số lượng, không xuất PII. Kiểm tra FK và migration history từ V0.2.0B. Sau khi có backup đã thử phục hồi, dừng writer để chạy lại preflight và apply migration trong cửa sổ bảo trì.

| Nhóm | Xử lý nếu phát hiện |
|---|---|
| Cart trùng owner hoặc line trùng game | BLOCKED. Đối soát owner, nội dung và giới hạn trước khi lập remediation có duyệt và lưu bằng chứng |
| Null owner hoặc orphan | BLOCKED. Xác minh nguồn, lưu nguyên dữ liệu, xác định phương án lưu trữ hoặc khôi phục quan hệ qua quy trình riêng |
| Quantity ngoài 1–10 hoặc cart vượt 50 | BLOCKED. Đối soát dữ liệu và sửa theo quyết định nghiệp vụ |
| Tồn kho âm, giá catalog NaN/Infinity/ngoài ngưỡng, total cart invalid | BLOCKED. Đối soát với nguồn giá và kho, giữ nguyên khi chưa xác định được giá trị |
| Order history hoặc giá order legacy bất thường | Ghi nhận để đối soát. Migration giữ lịch sử và trạng thái gốc |
| AuthSession và trigger B | Đối chiếu row count, sự tồn tại của trigger và thử revoke trên bản sao |

SQL migration chạy trong một transaction. Constraints từ chối dataset có lỗi, không có delete, merge hoặc tự sửa dòng. Dataset tổng hợp dirty ghi 1 duplicate owner, 1 duplicate line, 1 guest cart, 1 quantity invalid và 1 catalog invalid. `prisma migrate deploy` exit 1 và dữ liệu giữ 3 cart, 2 line, 1 order, 1 AuthSession. Clean upgrade và backup/restore được kiểm tra trong [runbook rollback](COMMERCE_MIGRATION_ROLLBACK.md).

# Quyết định

| Quyết định | Lý do | Rollback |
|---|---|---|
| Tag archive trên 6b60de9 | HEAD sạch, khớp origin/main trước khi sửa | Checkout archive ở worktree riêng |
| Bỏ tracking bin/obj WPF | Output MSBuild, NuGet và compiler từ csproj, local vẫn giữ | Lấy lại từ archive nếu cần nghiên cứu |
| Đổi metadata frontend | react-example là tên scaffold. Giữ mọi phiên bản dependency | Revert manifest và lockfile cùng nhau |
| DB/schema và desktop identifiers giữ nguyên | Tránh phá dữ liệu và project references | Không phát sinh migration để hoàn tác |
| Audit không sửa runtime | Duy trì phạm vi foundation và tránh đổi hợp đồng nửa chừng | Các sửa đổi triển khai theo milestone |
| V0.1.0B dùng Node 22, pin npm và hai SDK | Duy trì Vite/Prisma và target desktop hiện tại | Revert pin và đối chiếu lại npm ci, build Windows |
| Compose project/volume mới, seed upsert | Tách khỏi volume OmniWear và ngăn ghi đè dữ liệu | Dừng bằng db:down, volume vẫn có thể sao lưu và truy cập riêng |
| JWT lấy từ môi trường | Gỡ fallback trước V0.2.0. Token cũ yêu cầu login lại | Cấp khóa mới và restart, giữ yêu cầu secret |
| CI và tests tách UI fixture khỏi DB thật | Giữ bằng chứng theo từng contract | Revert workflow độc lập, không cần rollback schema |
| Tách V0.2.0 thành A/B/C/D | Giữ thay đổi dependency/lifecycle có thể review riêng trước RBAC và Cart migration | Revert từng commit; schema và dữ liệu giữ nguyên trong pha A |
| Apollo 5 với Express 5 và integration chính thức | Bỏ dependency EOL và đưa proxy-addr lên bản vá | Rollback dependency chỉ trong development có cô lập, giữ biện pháp fail closed |
| Tạm khóa ghi giao dịch/quản trị và chuẩn hóa trạng thái legacy lúc đọc | Quyền và payment verification có gate riêng. Giữ lịch sử order trong DB | Mở từng operation sau regression test ở B/C |

| Opaque browser cookie và AuthSession | Thu hồi tại server, giảm lưu credential Javascript và giữ role hiện hành | Restore additive migration trên bản sao, cấp lại session, duy trì fail-closed |

## V0.2.0C

Giỏ yêu cầu tài khoản. Dataset trùng hoặc mất owner bị chặn migration. Game.id xác nhận product. Giá lấy từ DB và tính minor units, giữ số Float lịch sử cho đến migration currency. Pending order giữ hàng 15 phút qua Order và OrderItem. Hủy và expire dùng cùng transaction lock. Idempotency key lưu cùng đơn, phục vụ phát lại sau mất response. [Lifecycle](ORDER_LIFECYCLE.md)

## V0.2.0D

Chọn rate limiting trong một process. Giữ inventory advisory lock, quota theo owner lock. Worker dùng heartbeat cùng host và index expiresAt hiện có. GraphQL Tools pin 12.0.2 trên Node 22.23.5.

## V0.3.0A

Chọn exact NUMERIC cho lưu trữ và Decimal cho tính toán, giữ Float mirrors để đối soát. Null currency cho snapshot thiếu bằng chứng, không quy đổi tỷ giá. [ADR](MONEY_AND_CURRENCY.md).

## V0.3.0B

Chọn phương án B cho reservation. Trong cùng transaction migration, backfill reference SKU cho dòng PENDING_PAYMENT và giữ nguyên idempotency, deadline, amount. Chọn một ProductPrice trên mỗi SKU, hiện mua được khi GLOBAL đã xác minh. Chọn available counter duy nhất, reserved là tổng order pending. Giữ advisory lock hiện hành và buộc catalog DML dùng cùng lock để ổn định checkout. [Cutover](CATALOG_MIGRATION_ROLLBACK.md)

## V0.3.0C

Chọn staging/approve, giữ scalar fields Game hiện hữu và lưu observation thay đổi. CheapShark cache ngắn riêng cho Specials. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

ADR chọn full-text PostgreSQL simple kết hợp so khớp chuỗi, chưa cần extension. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

Chọn một nguồn token CSS cho cả hai theme và giữ alias cho migration từng trang. Dùng select và dialog native để tránh phụ thuộc UI mới. CSS :has khóa scroll kể cả lớp lồng nhau. Bootstrap đồng bộ với ThemeProvider trước khi paint. [Chi tiết](DESIGN_SYSTEM.md).

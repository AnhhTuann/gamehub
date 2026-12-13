# API security V0.2.0D

API chỉ bind loopback. POST application/json là contract GraphQL. OPTIONS dùng cho CORS preflight. Request mutation cần Origin đúng allowlist kể cả login, logout và checkout. Private queries cần browser session hợp lệ. Cache-Control no-store, nosniff, no-referrer, frame DENY, Permissions-Policy và CSP khóa tài liệu áp dụng cho API. HSTS chỉ bật staging/production. SameSite Strict đi cùng Secure ở staging/production. Phục vụ frontend và API cùng site sau TLS. CSP của frontend là cấu hình tại host frontend.

| Boundary | Giới hạn |
|---|---|
| HTTP | Header 12 KiB, headers timeout 5 giây, nhận request tối đa 10 giây, keep-alive 4 giây, tối đa 256 kết nối và 40 GraphQL requests đang xử lý |
| JSON và GraphQL input | HTTP body 16 KiB, document 8 KiB, variables 4 KiB, 1.400 parser tokens, input list tối đa 50, không có compressed JSON, batching hoặc persisted query |
| GraphQL structure | 1 operation/document, tối đa 5 query roots hoặc 1 mutation root, depth 8, 12 aliases, 160 expanded fields, 24.000 cost units |
| Cost | Field count được nhân theo giới hạn list tối đa 50. Fragment spread và aliases được tính khi mở rộng. Validation của Apollo vẫn kiểm tra schema |
| Database | Tối đa 12 kết nối cho một API/worker process, connect 4 giây, pool 3 giây, socket 12 giây. Interactive writes có PostgreSQL statement timeout 8 giây, lock timeout 3,5 giây và transaction timeout 10 giây |

HTTP trả 400 cho JSON/document lỗi, 403 cho Origin, 405 cho method, 413 cho body quá lớn, 415 cho content type/encoding, 429 cho admission rate và 503 cho concurrency ceiling. Node từ chối header quá lớn hoặc request nhận quá chậm trước GraphQL. Query vượt giới hạn nhận GRAPHQL_LIMIT_EXCEEDED trước khi tra session. Apollo landing page tắt. Introspection bị tắt ở staging/production. Dev introspection được phép với depth riêng 18 và các ngân sách còn lại.

Nếu client ngắt trước execution, route bỏ qua công việc tiếp theo. Sau khi bắt đầu transaction, PostgreSQL hoặc commit toàn bộ hoặc rollback toàn bộ. Network timeout không chứng minh kết quả transaction đã rollback. Client dùng cùng idempotency key để kiểm tra đơn khi mất response. `/health/ready` dùng một probe DB chung và timeout phản hồi độc lập với timeout của database client. `/health/commerce` cần cả DB và heartbeat hợp lệ.

Catalog và order history dùng cursor theo ID, stable sort createdAt/id, mặc định 20 và tối đa 50. Legacy `games` và `myOrders` giữ kiểu list, cùng giới hạn và args `first`, `after`. Giao diện hiện hành dùng `catalogPage` và `orderHistory` với nextCursor. Order.items có giới hạn 50, offset tối đa 5000 và itemCount cho UI khi legacy có thêm dòng. Không mở list quản trị.

## V0.3.0D

Facet cộng 12.000 cost. Page, games và suggestions cộng 4.800. Tối đa 10 ID mỗi nhóm, áp dụng catalog rate và cost cả fragment. [Catalog search](CATALOG_SEARCH.md)

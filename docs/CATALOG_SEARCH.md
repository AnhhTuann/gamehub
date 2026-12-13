# ADR V0.3.0D | Tìm kiếm catalog PostgreSQL

## Quyết định

Chọn B kết hợp đối sánh chuỗi nguyên văn. Prisma thuần (A) không xếp hạng được token, đồng thời khó dùng chung điều kiện SKU cho giá thấp nhất và facet. Full text với cấu hình simple xử lý nhiều từ, giữ dấu, không áp dụng stemming tiếng Anh. C (thêm pg_trgm) có thể giúp substring và lỗi chính tả, nhưng cần kiểm chứng extension, quyền migration, chi phí GIN và ghi của importer. Chưa có yêu cầu fuzzy đủ cơ sở để thêm extension. Không thêm dịch vụ, quyền, bảng, trigger, index hay migration. Rollback bằng cách triển khai lại API và web C cùng nhau, bỏ cursor D.

Trước D, catalogPage dùng contains insensitive, createdAt và ID giảm dần. Navbar tự điều hướng sau 500 ms. SearchModal chưa gắn vào layout và lấy sáu dòng đầu của trang. Shop chỉ nhớ trang trong component. Probe baseline tại 1b9c501 trên 6 Game tổng hợp sau import, 5 warm-up và 30 lượt gọi module, 60 SQL, p50 1,34 ms và p95 2,07 ms. Không so trực tiếp với HTTP hoặc dataset lớn.

## Xếp hạng và quyền

Giới hạn đầu vào 120 đơn vị UTF-16 trước trim. Từ chối NUL và surrogate lỗi. NFC, gộp khoảng trắng, lowercase tại PostgreSQL UTF-8. Chuỗi trống duyệt tất cả. Dấu được giữ, không tự chuyển VII thành 7. Hạng 4 trùng toàn tên, 3 tiền tố, 2 khớp từ, 1 chuỗi con. Một từ ASCII chữ/số dùng ranh giới từ PostgreSQL với tham số giới hạn bảng chữ cái. Truy vấn khác dùng plainto_tsquery simple và toán tử @@. Dấu câu có thể tách từ trong FTS, strpos giữ nguyên ký tự kể cả %, _ và dấu nháy. ID tăng dần phá hòa. Không cộng điểm thương mại, rating, alias chưa duyệt hay doanh số. Không tự ghép identity.

Chỉ đọc Game đã commit. CTE MATERIALIZED tồn tại trong câu SQL. Không có hàng đợi reindex hoặc cache kết quả qua tài khoản. Tên bảng và cột lấy từ registry cố định. Giá trị qua Prisma.sql. Media cover và gallery cần verified, displayAllowed và tiền tố https://, sắp displayOrder rồi ID. Game và CatalogSuggestion trả coverAttribution từ đúng dòng ảnh đã duyệt. Giữ attribution ở detail, RAWG credit ở thẻ và gợi ý. Không đọc Game.image làm fallback. Dùng logo dự án khi thiếu ảnh.

## API và web

- catalogPage(first, after, search, filter, sort) trả Game và nextCursor. games trả danh sách và giữ after là UUID của Game cuối theo thứ tự createdAt và ID giảm dần. game và gameByRawgId giữ contract. matchedSkuId nullable trên Game, chỉ có ngữ cảnh ở trang lọc thương mại.
- catalogSuggestions(search) trả tối đa 6 kết quả gồm id, title, image, coverAttribution và metadataAttribution. Dưới 2 đơn vị trả rỗng. Navbar mở dialog native, debounce 300 ms, bỏ kết quả khác từ khóa, điều hướng phím và trả focus. Enter mở Game được chọn hoặc Shop.
- catalogFacets(search, filter, optionSearch) trả kind, id, name và count. Ba query công khai, không gọi provider. Không thêm mutation. Shop dùng no-cache để Apollo không ghi đè SKU của cùng Game giữa hai bộ lọc.
- URL giữ tên input, ID lặp lại cho nhiều lựa chọn. Apply bỏ after, Clear all xóa query. Back/Forward và reload lấy lại form từ URL. ProductCard dẫn tới Game ID kèm sku. Detail kiểm tra SKU thuộc danh sách và không có checkoutIssue trước tự chọn. SKU đã biến mất hoặc ngoài 20 lựa chọn đầu cần chọn lại. Cart và checkout luôn kiểm tra lại tại server.

Bổ sung chi phí 4.800 cho games, catalogPage và suggestions, 12.000 cho facets trước nhân số phần tử con tối đa 6 hoặc 200. Hai facet qua fragment vượt 24.000. Giữ depth 8, alias 12, 160 field, 5 query root, một operation, body 16 KiB, document 8 KiB, variables 4 KiB, rate catalog và work. Danh sách quan hệ tối đa 20 mỗi Game. Không có quyền xem staging, quota, raw response hay chi tiết kho mới.

[Bộ lọc](CATALOG_FILTERS.md) · [Cursor](CATALOG_PAGINATION.md) · [Đo hiệu năng](audits/V0.3.0D_SEARCH_BENCHMARK.md)

[Đo SQL theo kích thước trang và kiểm tra phục hồi](audits/V0.3.0D_POSTGRESQL.md) · [Handoff thiết kế](V0.4.0_DESIGN_HANDOFF.md)

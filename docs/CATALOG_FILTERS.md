# V0.3.0D | CatalogFilterInput

Mỗi danh sách chọn tối đa 10 ID, dài 1–128 ký tự ASCII chữ, số, gạch ngang, gạch dưới hoặc dấu hai chấm. Có ID nguồn như rawg-402. Danh sách trống hoặc null bỏ điều kiện. ID hợp lệ chưa biết không khớp dòng nào. ID sai dạng trả BAD_USER_INPUT. OR trong nhóm, AND giữa nhóm. minYear/maxYear từ 1 đến 9999, minRating/maxRating từ 0 đến 5, biên đóng. Rating 0 gồm dữ liệu thiếu do schema. Ngày phát hành cần YYYY-MM-DD có thật.

| Nhóm | Nguồn thẩm quyền |
|---|---|
| genreIds, developerIds, publisherIds, platformIds | Bảng liên kết Game. platformIds mô tả hỗ trợ metadata |
| targetPlatformIds, editionIds, storeIds | ID trên cùng một ProductSKU. Edition là ID theo Game, tên giống nhau có thể chỉ các bản khác nhau |
| sellableOnly | ACTIVE, verified, edition verified, có platform, store, activation, GLOBAL, ProductPrice đã xác minh và Inventory, có thể hết hàng |
| availableOnly | Như sellableOnly và available > 0 |
| currency, minPrice, maxPrice | Cùng dòng ProductPrice của SKU trên, áp dụng cả khi chỉ chọn currency |

Giá hoặc sort giá yêu cầu currency. Decimal string 0–1.000.000 theo money.normalize và CHECK hiện hành. VND/JPY 0 chữ số, USD/EUR 2, KWD 3. Không làm tròn để chấp nhận sai số, min không lớn hơn max. Không so khác tiền, FX, Float hay CheapShark. Khi chọn currency lấy SKU khớp rẻ nhất, hòa ưu tiên còn hàng rồi ID. Không có currency chọn còn hàng trước rồi ID. Không điều kiện thương mại vẫn hiện metadata đơn thuần.

Ví dụ với SKU A giá USD 60 còn hàng và SKU B giá USD 20 hết hàng, lọc store A, maxPrice 30, USD và availableOnly không có kết quả. Không điều kiện tồn, cùng giá trần với store B có thể hiện B hết hàng.

Facets đếm trên toàn bộ kết quả hiện tại trước phân trang, gồm chính nhóm đã chọn. Taxonomy có khóa kép duy nhất. Store, target platform, currency và tồn đếm cặp ID và Game riêng biệt. Một edition thuộc một Game. Chỉ tính SKU đủ điều kiện và khớp mọi predicate thương mại. Tối đa 20 lựa chọn có count dương mỗi kind, theo count giảm rồi name và ID. optionSearch lọc nhãn trước giới hạn. Bỏ lựa chọn và Apply để mở lại các nhóm bị thu hẹp.

[API](CATALOG_SEARCH.md)

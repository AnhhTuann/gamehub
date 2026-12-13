# Nguồn dữ liệu catalog V0.3.0C

Rà tài liệu công khai ngày 08-12-2026. Quyền và quota thực tế phụ thuộc tài khoản và phạm vi sử dụng được duyệt.

| Nguồn | API, quota và hành vi | Quyền và chính sách áp dụng |
|---|---|---|
| RAWG | API key trên mọi request. Dùng list có phân trang và detail theo ID. Trang gói ghi tối đa 20.000 request/tháng cho free tier. Backend xử lý 401/403, 404, 429 và giới hạn cục bộ thấp hơn. | Trang gói ghi non-commercial cho gói miễn phí, phần terms mô tả ngoại lệ theo quy mô. Chờ owner xác nhận bằng chứng quyền lưu và hiển thị. Gắn backlink công khai nơi hiển thị nội dung. Điều khoản hạn chế phân phối lại và RAWG không nhận quyền sở hữu artwork. [Tài liệu](https://rawg.io/apidocs) · [Điều khoản](https://rawg.io/tos_api) · [API](https://api.rawg.io/docs/) |
| CheapShark | API công khai, cần User-Agent, trả USD và 429 Retry-After. Tài liệu không công bố ngân sách số học cố định. | Tra cứu tương tác, single-flight tại backend nếu bật, tối đa 12 deal/lượt, cache RAM ngắn. Không lập kho deal hoặc fetch redirect. Link dẫn qua redirect chính thức. Không lưu hoặc hiển thị artwork provider. [Tài liệu](https://apidocs.cheapshark.com/) |
| PostgreSQL GameHub | Đọc nội bộ qua GraphQL bounded. Nhập qua CLI và role giới hạn. | GameHub sở hữu Game ID và nội dung đã duyệt. Dữ liệu thương mại do workflow riêng kiểm soát. |
| IGDB, Steam, dataset bên ngoài | Chưa tích hợp hoặc xác minh quota, coverage và quyền. | BLOCKED cho ingestion. Dữ liệu owner cung cấp cần bằng chứng quyền riêng trước khi mở dùng. |

## Nguồn có thẩm quyền

| Trường | Thẩm quyền |
|---|---|
| Game ID và nội dung đã biên tập | PostgreSQL/GameHub. RAWG bổ sung candidate, tạo Game metadata-only hoặc thêm liên kết taxonomy sau review. |
| Dữ liệu quan sát và provenance | Source ID, endpoint không chứa key, timestamp, hash và normalized fields. |
| Platform, edition, store, region và activation dùng khi bán | Catalog thương mại do owner xác minh. Quan sát từ provider không cấp quyền bán. |
| Giá, tồn, currency và order | ProductPrice, Inventory và snapshot GameHub. |
| External deal | CheapShark, kèm store, USD và thời điểm tra cứu. |

Key frontend cũ từng được đóng gói nếu cấu hình. Owner cần revoke/rotate key cũ, GH-12 vẫn OPEN. [Runbook import](CATALOG_IMPORT_RUNBOOK.md)

## V0.3.0D

Search chỉ đọc dữ liệu đã apply. [Trạng thái nguồn và mapping](CATALOG_DATASET_READINESS.md). [Catalog search](CATALOG_SEARCH.md)

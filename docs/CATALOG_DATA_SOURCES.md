# Nguồn dữ liệu catalog

| Nguồn | Dùng hiện tại | Quy tắc tiếp nhận |
|---|---|---|
| PostgreSQL GameHub | Giá bán, currency đã xác minh, stock, Game ID và metadata nội bộ đã biên tập | Nguồn chuẩn cho giao dịch. Không ghi đè giá hoặc stock từ API ngoài. |
| RAWG | Title, description và artwork tra cứu theo RAWG ID | Điều khoản công bố yêu cầu attribution và link tới RAWG, với giới hạn 20.000 request/tháng cho gói miễn phí theo điều kiện của gói. Kiểm tra gói sử dụng và quyền media trước khi lưu hoặc phân phối lại. |
| CheapShark | Deal bên ngoài và thông tin giá theo hợp đồng nguồn | Hiển thị tách khỏi GameHub. Dùng CheapShark deal link theo tài liệu, dùng backoff khi nhận 429 và xác minh chính sách cache trước khi lưu lâu dài. |
| URL ảnh nguồn ngoài | Ảnh RAWG và CDN ngoài, gồm Steam | Lưu provenance và chính sách hiển thị. URL công khai không cấp quyền tái phân phối. |

Nguồn chuẩn cho title và description hiển thị là nội dung GameHub đã được duyệt nếu có. Metadata ngoài giữ Source ID riêng. Dữ liệu chưa duyệt có thể hiển thị dưới ngữ cảnh nguồn, không xác nhận một SKU đang bán.

Vite hiện đưa `VITE_RAWG_API_KEY` vào client bundle nếu cấu hình, vì thế biến này không thể bảo mật trong browser. V0.3.0C cần đưa acquisition qua backend có secret env, allowlist host, timeout, quota, retry có giới hạn, cache theo điều khoản và checkpoint sync. Duyệt thủ công mapping và license. Không mirror hàng loạt artwork. Báo cáo hiện tại xác minh tài liệu công khai. Kiểm thử browser dùng fixture cho metadata ngoài.

[RAWG API terms](https://rawg.io/tos_api) · [RAWG API docs](https://rawg.io/apidocs) · [CheapShark API docs](https://apidocs.cheapshark.com/)

## V0.3.0B

RAWG ID được backfill vào ExternalIdentifier với provenance cột legacy. Ảnh legacy lưu COVER chưa xác minh nguồn và quyền hiển thị. Dữ liệu thu thập về sau không tạo giá, stock hay SKU ACTIVE. [Catalog model](CATALOG_MODEL.md)

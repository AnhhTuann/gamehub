# Mô hình catalog mục tiêu V0.3.0B

Thiết kế trước đây đặt metadata, giá và stock trên Game. Mô hình đề xuất giữ Game làm nội dung, chuyển giá và tồn kho sang đơn vị bán có định danh riêng.

```mermaid
erDiagram
  GAME ||--o{ GAME_GENRE : classifies
  GENRE ||--o{ GAME_GENRE : labels
  GAME ||--o{ GAME_DEVELOPER : credits
  DEVELOPER ||--o{ GAME_DEVELOPER : develops
  GAME ||--o{ GAME_PUBLISHER : credits
  PUBLISHER ||--o{ GAME_PUBLISHER : publishes
  GAME ||--o{ GAME_PLATFORM : supports
  PLATFORM ||--o{ GAME_PLATFORM : identifies
  GAME ||--o{ GAME_EDITION : has
  GAME_EDITION ||--o{ PRODUCT_SKU : offers
  PLATFORM o|--o{ PRODUCT_SKU : targets
  DISTRIBUTION_STORE o|--o{ PRODUCT_SKU : activates
  PRODUCT_SKU ||--o{ PRODUCT_PRICE : prices
  PRODUCT_SKU ||--o| INVENTORY : tracks
  GAME ||--o{ GAME_MEDIA : displays
  GAME ||--o{ EXTERNAL_IDENTIFIER : maps
  METADATA_SOURCE ||--o{ EXTERNAL_IDENTIFIER : identifies
  METADATA_SOURCE o|--o{ GAME_MEDIA : attributes
  PRODUCT_SKU o|--o{ CART_ITEM : selects
  PRODUCT_SKU o|--o{ ORDER_ITEM : snapshots
```

| Entity | Định danh và invariant |
|---|---|
| Game và các bảng nối | Giữ ID Game. Unique từng cặp Game với Genre, Developer, Publisher hoặc Platform. |
| Platform, DistributionStore | Platform mô tả hệ chơi. Steam và GOG thuộc DistributionStore, có thể là hệ kích hoạt. |
| GameEdition, ProductSKU | Edition mô tả nội dung của bản bán. SKU là mã bán riêng. Thiếu edition, platform, store hoặc region thì đánh dấu chờ duyệt. |
| ProductPrice, Inventory | Một giá hiện hành trên mỗi SKU/currency theo định danh duy nhất. Một nguồn stock trên mỗi SKU, tách số đang giữ khỏi số có thể bán. Dùng chính sách exact money của A. |
| GameMedia, ExternalIdentifier, MetadataSource | Unique source và external ID. Lưu provenance, thời điểm nhận và điều kiện hiển thị. |
| CartItem, OrderItem | Cart tham chiếu SKU sau cutover. OrderItem giữ snapshot bất biến, có thể thiếu SKU với đơn legacy. |

## ADR và kế hoạch B

Giữ mô hình tách nội dung và SKU để một game có nhiều bản bán mà mỗi bản kiểm soát được stock, currency và activation. Chi phí là cần một bước chuyển đổi transactional và các join mới. V0.3.0A chỉ đưa ra thiết kế.

1. Thêm bảng và backfill metadata xác minh được. Một mapping unique theo Game legacy cho phép tạo tối đa một SKU chuyển tiếp. Không nhân stock vì có nhiều platform hoặc store.
2. Chặn ghi trong cửa sổ cutover. Đối soát tổng stock và lượng đang giữ theo Game. Để reservation legacy hoàn tất bằng workflow cũ, hoặc chuyển bản ghi giữ stock và đầu mối release cùng giao dịch nếu đã có test. Chỉ một nguồn ghi stock hoạt động ở mỗi thời điểm.
3. Chuyển cart có mapping hợp lệ, giữ lịch sử order và snapshot gốc. Chờ duyệt các hàng chưa rõ ngữ nghĩa. Kiểm tra replay, cancel, expire, foreign key và rollback trước khi bật SKU.
4. ProductKey và KeyInventory liên kết SKU. GameLicense liên kết owner và dòng mua đã xác minh. PaymentTransaction và Refund tham chiếu order và currency snapshot. Wishlist ưu tiên Game. AuditLog lưu quyết định nghiệp vụ và ID tham chiếu theo chính sách retention.

## V0.3.0B

Phạm vi đã triển khai và ERD khớp Prisma nằm tại [Catalog model](CATALOG_MODEL.md). Catalog chưa xác minh dùng transitional edition và SKU REVIEW_REQUIRED. Reservation dùng phương án B.

# Mô hình catalog V0.3.0B

`Game.id` giữ các route và quan hệ nội dung. Game tham chiếu nhiều thể loại, nhà phát triển, nhà phát hành và hệ máy. `GameEdition` mô tả bản phát hành. `ProductSKU` xác định biến thể bán. PostgreSQL giữ giá Decimal và tồn khả dụng trong các bảng riêng.

```mermaid
erDiagram
  Game ||--o{ GameGenre : classifies
  Genre ||--o{ GameGenre : labels
  Game ||--o{ GameDeveloper : credits
  Developer ||--o{ GameDeveloper : develops
  Game ||--o{ GamePublisher : credits
  Publisher ||--o{ GamePublisher : publishes
  Game ||--o{ GamePlatform : supports
  Platform ||--o{ GamePlatform : identifies
  Game ||--o{ GameEdition : has
  GameEdition ||--o{ ProductSKU : contains
  Game o|--o| ProductSKU : legacyMapping
  Platform o|--o{ ProductSKU : targets
  DistributionStore o|--o{ ProductSKU : activates
  ProductSKU ||--o| ProductPrice : prices
  ProductSKU ||--o| Inventory : tracks
  ProductSKU o|--o{ CartItem : selects
  ProductSKU o|--o{ OrderItem : reserves
  Game ||--o{ ExternalIdentifier : maps
  MetadataSource ||--o{ ExternalIdentifier : identifies
  Game ||--o{ GameMedia : displays
  MetadataSource o|--o{ GameMedia : attributes
```

| Model | Identity, constraints và index | Nullable, quyền và vòng đời |
|---|---|---|
| Game | PK `id`, unique `rawgId`. Giữ các FK và CHECK cũ. | RAWG ID có thể NULL. Route tiếp tục dùng Game ID. Giá và tồn legacy được đóng băng bằng trigger. |
| Genre, Developer, Publisher | PK `id`. Genre có unique `slug` và `rawgId`. | Tên credit không dùng làm khóa suy luận. Backfill quan hệ genre đã tồn tại. Developer/publisher legacy chờ dữ liệu xác minh. |
| GameGenre, GameDeveloper, GamePublisher, GamePlatform | PK ghép Game và đối tượng liên kết. FK RESTRICT và index ngược theo đối tượng liên kết. | Cả hai đầu bắt buộc. Catalog đọc công khai theo giới hạn GraphQL. |
| Platform, DistributionStore | PK `id`, mã chữ thường unique, tên hiển thị bắt buộc. | Tách hệ máy và hệ kích hoạt. Ghi qua quy trình dữ liệu được duyệt. |
| GameEdition | PK `id`, unique `(gameId,code)` và `(id,gameId)`. | FK RESTRICT. Tên có thể NULL khi chưa xác minh. Tên không rỗng với edition đã xác minh. |
| ProductSKU | PK `id`, unique `code`, unique `legacyGameId`, FK ghép edition/Game, unique bộ edition/platform/store/region. Index lọc Game/trạng thái và index theo hệ máy/kho phân phối. | FK RESTRICT. ACTIVE bắt buộc identity và metadata thương mại đầy đủ. Trạng thái ARCHIVED giữ lịch sử. |
| ProductPrice | PK đồng thời FK `skuId`, CHECK currency, precision và mức trần theo V0.3.0A. | Currency NULL giữ chứng cứ chưa xác minh. Một giá hiện hành trên một SKU. API đọc và kiểm tra Decimal khi mua. |
| Inventory | PK đồng thời FK `skuId`, CHECK số khả dụng không âm. | Commerce và worker ghi trong transaction. FK RESTRICT. Thông tin khả dụng mới ở public API là boolean. |
| MetadataSource, ExternalIdentifier | PK `code` cho nguồn và `(sourceCode,externalId)` cho identifier. Index theo Game. | Provenance bắt buộc. RAWG ID dương được chép từ cột legacy với trạng thái chưa xác minh. FK RESTRICT. |
| GameMedia | PK `id`, unique `(gameId,kind,url)`. Index theo Game, thứ tự và nguồn. CHECK loại, URL có nội dung và thứ tự không âm. | Nguồn, attribution và thời điểm thu thập có thể NULL. Ảnh legacy vào COVER với provenance chưa rõ và verified=false. |
| CartItem | Giữ PK, unique `(cartId,skuId)`, unique partial theo Game cho dòng chưa map. FK ghép SKU/Game và index tương ứng. | Owner chỉnh số lượng hoặc xóa. Dòng chưa map không checkout. |
| OrderItem | Giữ PK và số tiền. FK ghép SKU/Game. Snapshot JSON có CHECK liên kết ID, số lượng và currency. Trigger bảo vệ cập nhật. | Lịch sử giữ snapshot NULL khi chưa có dữ liệu tại thời điểm mua. SKU chỉ backfill cho reservation pending. |

Các tham chiếu catalog mới dùng RESTRICT. Giữ compatibility của khóa ngoại cũ, gồm xóa Cart cascade theo thiết kế hiện hành. API không mở mutation quản trị cho các model này. Giá, tồn và metadata thương mại chỉ thay đổi qua quy trình dữ liệu được owner kiểm soát. [Schema](../backend/prisma/schema.prisma) · [Migration](../backend/prisma/migrations/20261208000000_catalog_sku/migration.sql)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

platformIds chọn hỗ trợ Game, targetPlatformIds chọn SKU. Các điều kiện thương mại cần cùng biến thể. [Catalog search](CATALOG_SEARCH.md)

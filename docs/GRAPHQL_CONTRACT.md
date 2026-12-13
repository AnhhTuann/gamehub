# Kiểm kê hợp đồng GraphQL V0.2.0A

SDL `backend/src/graphql/schema.js` giữ nguyên tên, args, nullability và kiểu trả về. Toàn bộ type gồm `User`, `AuthPayload`, `Genre`, `Game`, `CartItem`, `Cart`, `OrderItem`, `Order`, `OrderItemInput`, `Query` và `Mutation`. Schema contract test đối chiếu các GraphQL document web trong repository.

| Operation | Resolver V0.2.0A | Caller hoặc giới hạn |
|---|---|---|
| `games` | Public, Prisma catalog | GET_PRODUCTS tham chiếu trong SearchModal, component chưa được mount |
| `game`, `gameByRawgId` | Public, kiểm tra ID, trả null khi thiếu row | GET_PRODUCT khai báo chưa dùng. Product Detail dùng RAWG |
| `Game.genre`, `OrderItem.game`, `CartItem.game` | Đọc relation hoặc tìm qua cùng client | Documents catalog/Portal |
| `Game.addedBy` | Tạm trả null trên field nullable | Document SearchModal/ADD_GAME chấp nhận null. Chờ policy riêng |
| `me` | Token HS256 hợp lệ và account hiện còn active | Contract test |
| `myOrders` | Đọc theo owner active | Customer Portal. `Order.status` trả `PENDING` hoặc `FAILED` nếu trùng, các trạng thái legacy khác là `UNVERIFIED` khi đọc |
| `myCart` | Yêu cầu owner active, lỗi Cart được mask | Chưa nối storefront, DT-10 chờ V0.2.0C |
| `user`, `cart`, `order` | `NOT_FOUND` có kiểm soát | Có trong SDL nhưng chưa triển khai nghiệp vụ |
| `users`, `orders` | `FORBIDDEN` cho mọi caller | Danh sách toàn cục nhạy cảm, chờ RBAC |
| `register`, `login` | Dữ liệu kiểm tra, bcrypt, JWT 7 ngày | AuthModal |
| `addToCart`, `removeFromCart` | `FORBIDDEN` | Cart web dùng local state. Chờ toàn vẹn cart và giá server |
| `createOrder` | `FORBIDDEN` trước khi ghi DB | Checkout hiện hiển thị lỗi mutation. Chờ V0.2.0C |
| `updateOrderStatus` | `FORBIDDEN` | Chờ RBAC và quản lý transition |
| `addGame` | `FORBIDDEN` tạm thời cho mọi role | Document khai báo, không thấy màn hình production gọi mutation |

WPF vẫn gửi `products` và `updateInventory` theo hợp đồng catalog/kho OmniWear. WinForms dùng dịch vụ mock. Các operation desktop này và document frontend `GET_CATEGORIES`, `GET_BRANDS` nằm ngoài SDL. Giữ mã desktop và document legacy để đối chiếu khi triển khai V0.7.0. [API hiện hành](API.md)

## Bổ sung V0.2.0B

V0.2.0A ở trên là baseline lịch sử. `AuthPayload.token` chuyển nullable/deprecated, thêm `expiresAt`. Thêm `sessionExpiresAt`, `canViewAdmin`, `logout`, `logoutAll`. `user` và `order` triển khai self policy. `myCart` trả FORBIDDEN tới C. [Ma trận hiện hành](RBAC.md)

## Bổ sung V0.2.0C

`addToCart` nhận Game.id và quantity. `createOrder` nhận quote, idempotency key và liên hệ. Thêm `updateCartQuantity`, `clearCart`, `cancelOrder`, Cart.quote, CartItem.unitPrice/lineTotal, Order.reservationExpiresAt và Game.purchasePrice. Giữ Game.price cho caller catalog legacy. [Commerce operation matrix và desktop impact](GRAPHQL_COMMERCE.md)

## V0.2.0D

Thêm catalogPage/orderHistory và Order.itemCount. games/myOrders giữ kiểu list, thêm first/after. Order.items có first/offset. Storefront và Portal dùng nextCursor. [API limits](API_SECURITY.md)

## V0.3.0A

Money gồm amount String, currency String và verification. Truy vấn Game.priceMoney, Cart.totalMoney, Order.totalMoney, discountMoney, shippingMoney và OrderItem.unitMoney theo schema. Float compatibility có deprecation. Amount có thể null với dữ liệu lịch sử không hợp lệ. Cart.totalMoney có thể null khi tổng chưa được xác minh. [Money](MONEY_AND_CURRENCY.md).

## V0.3.0B

| Surface | Access và contract |
|---|---|
| Game.genres/developers/publishers/platforms/editions/variants/media | Public tối đa 20 mỗi list, budget nhân theo danh sách. `genre` cũ lấy FK legacy. |
| ProductSKU.price/availability/checkoutIssue | Public Money, boolean và trạng thái. Metadata activation/region hiển thị khi verified. |
| Mutation.addSkuToCart | Customer có session và account binding, chỉ nhận ID và quantity. |
| CartItem.sku/maxQuantity | Owner, SKU nullable cho dòng chưa map. |
| OrderItem.purchaseSnapshot | Owner, nullable cho lịch sử. |

## V0.3.0C

`Game.media` và `Game.image` áp dụng cổng quyền hiển thị. `externalDeals` nullable, tối đa 12, giới hạn chi phí. Không có import mutation. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Public Query.catalogPage thêm filter CatalogFilterInput và sort CatalogSort. Query.catalogSuggestions(search) tối đa 6, Query.catalogFacets(search,filter,optionSearch) tối đa 200. Game thêm matchedSkuId và coverAttribution nullable. Không thêm mutation. [Catalog search](CATALOG_SEARCH.md)

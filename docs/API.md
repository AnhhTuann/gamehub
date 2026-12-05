# GraphQL API

| Operation | Hợp đồng hiện hành |
|---|---|
| games, game, gameByRawgId | Catalog public qua Prisma. Chỉ `games` có smoke runtime ở baseline |
| user, cart, order | Khai báo trong SDL, chưa có resolver root |
| me, myCart, myOrders | Có kiểm tra JWT context. myOrders scope theo user. myCart có thể tạo cart |
| users, orders | Trả collection toàn cục, thiếu kiểm tra quyền |
| register, login | bcrypt, JWT 7 ngày |
| addToCart, removeFromCart | Có JWT. Cart service gắn dữ liệu catalog và cart theo user |
| createOrder | Có JWT và transaction. Tin price từ client, ghi SUCCESS trực tiếp |
| updateOrderStatus | Ghi status dạng string, thiếu kiểm tra quyền và transition |
| addGame | STAFF/ADMIN theo role từ token |

`Game.addedBy` trả User và công khai các trường liên hệ qua type User. WPF gọi `products` và mutation kho legacy chưa có trong schema hiện hành. `frontend/src/graphql/queries.ts` còn operations sản phẩm/thương hiệu/danh mục OmniWear. Kiểm tra caller trước khi xóa hoặc đổi contract.

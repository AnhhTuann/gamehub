# Giỏ hàng V0.2.0C

```mermaid
flowchart LR
  subgraph Before
    A[ProductCard và Drawer] --> B[Zustand local]
    C[Cart page] --> D[CartContext khác]
    B --> E[Checkout form giả và giá client]
    E --> F[Mutation bị khóa]
  end
  subgraph After
    G[RAWG và CheapShark metadata] --> H[Đối chiếu PostgreSQL Game]
    H --> I[GraphQL cookie và account binding]
    I --> J[PostgreSQL Cart và CartItem]
    J --> K[Zustand snapshot]
    K --> L[Navbar, Drawer, Cart, Checkout]
    L --> M[Quote, order snapshot và reservation]
  end
```

Đăng nhập trước khi thêm giỏ. Khách có thể xem catalog và được đưa về trang mua sau khi đăng nhập. Không có guest cart local hoặc merge. Zustand giữ snapshot trong bộ nhớ. API đọc lại giỏ sau mỗi mutation và sau khi xác minh phiên. Cart, drawer và navbar dùng chung số lượng và tổng server trả về. Khi account đổi hoặc session hết hạn, store loại bỏ snapshot và bỏ qua response thuộc thế hệ phiên trước.

Mỗi user có một Cart. Giỏ được tạo khi đọc hoặc ghi lần đầu và serialize theo lock trên User. CartItem unique theo cart/game. Add cộng quantity vào một dòng. Update đặt quantity tuyệt đối và yêu cầu expectedQuantity để từ chối ghi đè thay đổi từ tab khác. Remove/Clear chỉ tác động giỏ owner. Quantity từ 1 đến 10 mỗi dòng, tối đa 50 đơn vị mỗi giỏ/đơn. Giỏ trống hợp lệ để xem, checkout yêu cầu ít nhất một dòng. Add/update kiểm tra stock hiện tại, reservation chỉ phát sinh khi tạo đơn.

Game.id từ catalog PostgreSQL là định danh mua. RAWG ID dùng đối chiếu metadata đã định danh. CheapShark là liên kết deal ngoài. Không suy ra product từ title, ID của deal hoặc giá phía trình duyệt. Catalog fixture dùng rawgId âm riêng và mua qua Game.id.

[Ma trận API](GRAPHQL_COMMERCE.md) · [Preflight](COMMERCE_MIGRATION_PREFLIGHT.md)

## V0.3.0A

Cart vẫn lưu quantity và tài nguyên theo account. Giỏ chưa xác minh hoặc nhiều currency giữ dòng cũ, cho xóa dòng và không tạo quote có thể mua. [Money](MONEY_AND_CURRENCY.md).

## V0.3.0B

Một dòng cho mỗi SKU. Hai SKU cùng Game có thể nằm trong một giỏ. Giới hạn 1–10 mỗi dòng và 50 đơn vị mỗi giỏ. Dòng chờ duyệt hoặc chưa map có thể xóa. Cart giữ cùng account binding.

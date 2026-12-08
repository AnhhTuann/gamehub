# Money và currency V0.3.0A

## ADR

Chọn PostgreSQL NUMERIC và Prisma Decimal. Integer minor units phù hợp với provider tương lai khi currency đã biết, nhưng không biểu diễn chính xác dữ liệu legacy chưa rõ currency hoặc nhiều chữ số thập phân. BigInt cần mã hóa qua GraphQL. GraphQL Int chỉ có 32 bit. NUMERIC(650,340) giữ các chữ số trong biểu diễn thập phân round-trip của Float hữu hạn, kể cả subnormal. Cột Float gốc giữ bằng chứng của mọi giá trị, gồm NaN và Infinity.

| Mã ISO 4217 | Exponent |
|---|---:|
| VND | 0 |
| JPY | 0 |
| USD | 2 |
| EUR | 2 |
| KWD | 3 |

Đối chiếu List One ngày 2026-09-17. Các mã khác cần mở rộng policy trước khi bán. Currency không rõ dùng null. API trả UNKNOWN_CURRENCY. [SIX ISO 4217 List One](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml)

Catalog giới hạn 0–1.000.000 đơn vị chính một sản phẩm. Giỏ/đơn tối đa 50 đơn vị hàng hóa, với total tối đa 50.000.000 đơn vị chính. Normalize kiểm tra decimal string, exponent và range. Hàm normalize có half-up khi caller yêu cầu rõ ràng. Verified currency đòi amount đã khớp exponent. Add, subtract, compare và quantity multiplication dùng Decimal, kiểm tra range và từ chối khác currency. Checkout hiện không có phí giao hàng hay discount. FX nằm ngoài policy.

## Field inventory

| Trường trước A | Nguồn và nghĩa | Sau A |
|---|---|---|
| Game.price | Seed, catalog DB, addGame bị khóa. Float public và giá checkout cũ | priceAmount và currencyCode nullable. Float giữ tương thích |
| Cart.totalAmount | Cột Float legacy. Checkout C/D tính lại từ dòng giỏ | totalAmountExact lưu biểu diễn lịch sử. Giỏ API tính Decimal động cho một currency xác minh |
| Order.totalAmount | Tổng snapshot | totalAmountExact và currencyCode cho order mới. Copy giá trị cũ với currency null |
| Order.discount | Discount snapshot, order mới hiện dùng 0 | discountExact dùng order currency |
| Order.shippingFee | Phí snapshot, order mới hiện dùng 0 | shippingFeeExact dùng order currency |
| OrderItem.price | Giá đơn vị lúc tạo order | unitAmount qua flow API, currency kế thừa parent order |
| Payment.amount | Legacy provider amount, chưa có caller live | amountExact và currencyCode nullable. Không tạo Payment mới |
| Coupon.value | PERCENTAGE là tỷ lệ. FIXED là amount | valueExact giữ giá trị. Currency chỉ hợp lệ với FIXED. Coupon chưa áp dụng live |
| RAWG/CheapShark | Metadata hoặc deal bên ngoài | Giữ nguồn riêng. Không dùng để backfill currency hoặc định giá checkout |

Decimal là nguồn giá của order mới. Float đi kèm là compatibility mirror ghi cùng transaction và có CHECK đối chiếu. Float cũ là fallback đọc row legacy hoặc row từ writer trước cutover. Chỉ cân nhắc bỏ mirror sau khi kiểm kê mọi caller và hết rollback window. OrderItem luôn đọc snapshot qua các lần đổi giá catalog.

Money API trả amount dạng chuỗi, currency nullable và verification. Frontend hiển thị mã do server cấp, ví dụ USD 12.50, KWD 1.002 hoặc VND 12500, và có nhãn cho currency unknown. Giữ Float deprecated cho client cũ. C# có thể dùng decimal.TryParse với InvariantCulture cho amount verified trong range, hoặc minor unit integer theo provider. Giữ chuỗi cho snapshot vượt khả năng C# decimal.

## V0.3.0B

ProductPrice giữ một amount Decimal và một currency cho mỗi SKU. Bằng chứng legacy và Float mirrors được bảo toàn. Snapshot order vẫn dùng chính sách currency của V0.3.0A. [SKU identity](SKU_IDENTITY.md)

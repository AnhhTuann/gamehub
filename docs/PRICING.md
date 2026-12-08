# Giá và báo giá V0.2.0C

Nguồn chuẩn là `Game.price`. Giá hợp lệ hữu hạn trong khoảng 0 đến 100.000.000 đơn vị nhỏ nhất theo giới hạn nghiệp vụ, tương ứng 0 đến 1.000.000 đơn vị catalog với hai chữ số thập phân. Prisma Decimal chuyển chuỗi giá Float hiện có sang đơn vị nhỏ nhất, làm tròn half-up đến 2 chữ số, ví dụ 1.005 thành 1.01. Nhân quantity và cộng tổng bằng số nguyên nhỏ hơn giới hạn an toàn của JavaScript. Đơn V0.2.0C có shipping, discount và tax bằng 0. Giá đơn vị và tổng ghi vào cột Float legacy sau khi tính xong, sẵn sàng chuyển cột sang Decimal hoặc integer minor units ở V0.3.0.

Schema legacy thiếu currency. Web hiển thị đơn vị catalog và giữ số giá gốc, chờ đối soát currency theo từng tập dữ liệu ở V0.3.0. Payment gateway cần currency đã xác minh trước khi triển khai. Giá external deal có nhãn nguồn riêng.

Quote là SHA-256 của danh sách đã sắp theo Game.id, quantity và giá đơn vị nhỏ nhất. Checkout tính lại quote trong transaction, trả `PRICE_CHANGED` nếu danh sách hoặc giá làm tròn đã đổi. UI tải giỏ mới và yêu cầu người dùng bấm tạo đơn lại. Không có trường nhận giá hoặc tổng từ client. OrderItem giữ giá tại lúc tạo, độc lập với lần đổi giá catalog sau đó.

## V0.3.0A

Chính sách hai chữ số cho catalog units trong các phần lịch sử áp dụng V0.2.0. Từ A, xác minh currency và sử dụng exponent ISO tương ứng. [Chính sách hiện hành](MONEY_AND_CURRENCY.md).

## V0.3.0B

Checkout định giá theo ProductPrice. Quote `sku-money-v3` chứa SKU ID, quantity, exact amount và currency. Legacy committed fingerprint giữ nguyên để replay. [SKU identity](SKU_IDENTITY.md)

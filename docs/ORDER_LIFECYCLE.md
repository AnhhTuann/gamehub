# Vòng đời đơn V0.2.0C

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: Checkout commit và giữ hàng
  PENDING_PAYMENT --> CANCELLED: Owner hủy trước hạn
  PENDING_PAYMENT --> PAYMENT_EXPIRED: Tác vụ expire hoặc owner hủy sau hạn
```

Tạo đơn chỉ nhận thông tin liên hệ, quote và idempotency key. Dùng số điện thoại thật theo định dạng hợp lệ. Sản phẩm digital chưa yêu cầu địa chỉ vật lý. Portal hiển thị ID, thời gian, item, quantity, giá chụp lúc mua, trạng thái, hạn giữ và tùy chọn hủy. Giao diện chưa thu thập card/CVV. Checkout tạo reservation, payment và license delivery chưa khả dụng.

Idempotency key UUID theo account và createOrder, unique tại PostgreSQL. Fingerprint SHA-256 gồm quote và thông tin liên hệ đã trim. Cùng key/payload trả đơn gốc với trạng thái hiện hành, kể cả khi giỏ đã clear. Key trùng với payload khác trả CONFLICT. Key lưu cùng order suốt thời gian giữ hồ sơ, với chính sách archival cần duy trì dedupe trước khi xóa dữ liệu. Trình duyệt giữ key cho cùng lần thử trong phiên đang mở và chỉ retry theo thao tác người dùng. Sau reload, kiểm tra Portal để xác nhận đơn nếu response trước đó chưa về. Bản ghi key và stock rollback cùng đơn.

Legacy SUCCESS giữ nguyên ở DB và hiện UNVERIFIED. Legacy PENDING/FAILED vẫn đọc theo hợp đồng B. PAID, FULFILLED, REFUNDED và cập nhật arbitrary status tiếp tục khóa đến khi có provider và nghiệp vụ tương ứng.

## V0.2.0D

Checkout mới kiểm tra owner quota và worker health. Idempotency lookup chạy trước kiểm tra quota và health. Expiry chạy tự động qua worker. [Rate policy](RATE_LIMITING.md)

## V0.3.0A

Order mới chụp exact unit price và currency. Order legacy đọc snapshot gốc, SUCCESS tiếp tục là UNVERIFIED và replay dùng fingerprint cũ. [Cutover](MONEY_MIGRATION_ROLLBACK.md).

## V0.3.0B

Đơn mới lưu snapshot tại checkout và release bằng SKU ID. Đơn pending trước cutover giữ fingerprint, thời hạn và chỉ bổ sung SKU release reference. Lịch sử legacy có snapshot NULL.

# Tồn kho và reservation V0.2.0C

`Game.stockQuantity` là số lượng khả dụng. Giỏ không giữ hàng. Đơn `PENDING_PAYMENT` có `reservationExpiresAt` và các OrderItem chính là ledger của lượng đang giữ. Tổng logic trong phạm vi này bằng khả dụng cộng tổng lượng đang giữ. ProductKey inventory và fulfillment thuộc V0.5.0.

Tạo đơn lấy advisory lock transaction của workflow tồn kho và giảm khả dụng bằng UPDATE với điều kiện stock đủ và đơn giá khớp. Lock owner giữ quyền và serialize giỏ. Giảm tồn kho, tạo đơn/items và clear cart cùng commit. Nếu một dòng thất bại, tất cả ghi bị rollback. PostgreSQL CHECK chặn stock âm. Các game trong giỏ được đọc theo cùng thứ tự. Prisma transaction có timeout 10 giây, xung đột serialization/deadlock được ánh xạ thành CONFLICT để client có thể thử lại có chủ đích cùng key.

Reservation có hạn 15 phút. Owner có thể hủy. Tác vụ hết hạn chạy nhiều lần hoặc đồng thời được, lấy cùng inventory lock và chỉ release order đang pending. Status và tăng lại stock cùng transaction. Đơn hết hạn còn pending được reclaim khi command chạy. Chạy `npm --prefix backend run orders:expire` từ scheduler vận hành mỗi phút trước khi đưa checkout ra môi trường phục vụ. Mỗi transaction xử lý tối đa 25 order và command lặp tới khi hết batch. Command trả exit khác 0 khi gặp lỗi, có thể chạy lại. CI kiểm thử command từ process mới, cạnh tranh với yêu cầu cancel và tác vụ expire khác. Cấu hình lịch trên hosting nằm ngoài lượt thay đổi repo.

## V0.2.0D

Mỗi account giữ tối đa ba đơn pending và 50 đơn vị. Worker heartbeat kiểm soát checkout mới ở staging/production. [Background jobs](BACKGROUND_JOBS.md) · [Benchmark](audits/V0.2.0D_PERFORMANCE_BASELINE.md)

## V0.3.0A

Migration giữ nguyên stock và reservation deadline. Checkout khóa theo flow cũ và kiểm tra lại amount/currency trước khi ghi. [Đối soát reservation](MONEY_MIGRATION_PREFLIGHT.md).

## V0.3.0B

Inventory.available là nguồn ghi duy nhất. Reserved được tính từ số lượng trên order pending. Đơn terminal không release lại. [Đối soát](SKU_INVENTORY_RECONCILIATION.md)

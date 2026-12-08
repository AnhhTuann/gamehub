# Background jobs

Local chạy `npm --prefix backend run jobs:watch` bên cạnh API, cùng database và cùng GAMEHUB_HEARTBEAT_FILE nếu cần kiểm tra commerce readiness. Worker chạy ngay khi khởi động, sau đó theo chu kỳ một phút. Hạ tầng không cần thêm dịch vụ Redis hoặc timer trong browser.

Staging/production có thể dùng template [systemd service](../ops/systemd/gamehub-maintenance.service) và [timer](../ops/systemd/gamehub-maintenance.timer), hoặc scheduler tương đương chạy `npm --prefix backend run jobs:tick` mỗi phút. Template dùng Node sản phẩm tại /opt/gamehub/node/bin/node, một account OS chuyên dụng và tệp env chỉ operator đọc. Cấu hình API đọc cùng heartbeat file từ cùng DB target. Hai host riêng cần cơ chế heartbeat dùng chung được xác minh. Template chỉ là cấu hình trong repo.

Expiry lấy tối đa 25 order mỗi transaction và tối đa ba batch mỗi lượt, với thời gian admission 30 giây. Một transaction đã bắt đầu vẫn hoàn tất theo deadline DB. Session cleanup thêm một batch tối đa 250. SIGTERM/SIGINT ngăn batch tiếp theo và chờ thao tác hiện tại trước khi disconnect. Tick lỗi DB hoặc backlog chưa drain trả exit 1. Watch log lỗi và thử lại ở tick sau. Chạy nhiều worker dùng transaction advisory lock cho reservation và advisory lock riêng cho session cleanup.

Heartbeat ghi atomically sau lượt expiry và cleanup thành công, không cập nhật khi backlog chưa drain. Sau 150 giây không có lượt lành mạnh, `/health/commerce` trả 503 và staging/production từ chối checkout mới. Cancel và replay của đơn đã tạo vẫn khả dụng nếu DB còn sẵn sàng. Theo dõi heartbeat freshness và event maintenance.failed/backlog tại supervisor.

Khôi phục thủ công bằng `npm --prefix backend run orders:expire`. Lệnh xử lý số batch hữu hạn, log backlog nếu chạm trần. Chạy lại từng lượt hoặc khởi động lại scheduler và kiểm tra health. Release trạng thái terminal có thể chạy lại an toàn. Không chỉnh trực tiếp stock hoặc order status để thay tác vụ khôi phục.

## V0.3.0A

Worker release vẫn theo order status và deadline. Diễn tập restart, idempotent expiry và restore nằm tại [runbook](MONEY_MIGRATION_ROLLBACK.md).

## V0.3.0B

Expiration chỉ đọc các cột cần thiết và release Inventory theo SKU. Áp dụng [grants](../ops/postgres/catalog-worker.sql) trước khi khởi động worker mới và xác minh heartbeat mới.

## V0.3.0C

Metadata sync do operator chạy độc lập. Quota/cursor và lỗi provider không ảnh hưởng commerce heartbeat. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

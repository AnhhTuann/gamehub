# Rate limiting và lạm dụng reservation

Topology đã xác minh gồm một API process trên loopback, trực tiếp ở local hoặc qua một reverse proxy trên cùng host. Thông tin forwarded bị bỏ qua mặc định. Chỉ bật TRUST_LOOPBACK_PROXY=1 khi proxy ghi đè X-Forwarded-For ở hop gần nhất và có kiểm soát truy cập listener. IPv4-mapped addresses được chuẩn hóa. Khi chạy nhiều API process, mỗi process sẽ có budget riêng. Distributed limiting nằm ngoài topology được hỗ trợ cho tới khi chọn backend dùng chung.

| Key | Ngân sách mỗi cửa sổ 60 giây |
|---|---:|
| IP và GraphQL POST | 360 |
| IP và catalog | 180 |
| IP và cost | 3600, mỗi request tính ceil(cost / 500) |
| IP và login / register | 20 / 10 |
| Account và cost | 900 |
| Account và createOrder / cancelOrder | 12 / 24 |
| Account và logout / logoutAll | 30 mỗi thao tác |
| Account và mutation khác | 90 mỗi thao tác |

Map thời hạn ngắn, tối đa 4096 entry mỗi bộ đếm chung và 1000 entry cho auth. Khi đầy, key mới bị từ chối cho đến khi dọn. Rejection có Retry-After. Login/register giữ lỗi GraphQL đã có, với header retry cho cửa sổ đã dùng hết. Mỗi document chỉ có một mutation root, kể cả alias và fragments. Giới hạn account áp dụng theo phiên DB nên account header không cấp thêm quyền hay quota.

Checkout áp dụng tối đa ba order pending và 50 đơn vị đang giữ dưới owner/inventory locks. Replay hợp lệ kiểm tra trước quota và trước heartbeat gate, giữ nguyên reservation và deadline. Order quá hạn chưa được worker release vẫn tính vào quota. Retry không tự kéo dài reservation. Nhiều account độc lập vẫn có thể cùng chiếm hàng, do đó staging cần theo dõi nhu cầu và giới hạn ở proxy.

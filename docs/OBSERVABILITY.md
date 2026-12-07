# Observability

HTTP structured logs giữ requestId, status, durationMs và tên root chuẩn trong schema nếu có đúng một root. Tên operation do client tự đặt và variables nằm ngoài log. GraphQL log codes cho unauthorized, inventory conflict, request failure, quota và validation. Middleware có event riêng khi từ chối Origin, limits hoặc rate. Checkout/cancel ghi accepted event theo request ID. Không lưu query text, cookie, password, digest, phone, address hoặc DSN.

`GET /health/live` phản ánh process. `/health/ready` đo PostgreSQL. `/health/commerce` liên kết database readiness và heartbeat worker. Các endpoint chỉ báo trạng thái, không trả metadata. RAWG và CheapShark lỗi không ảnh hưởng readiness nội bộ.

Thu thập maintenance.complete, order.expiration_complete và maintenance.failed từ stdout của scheduler. Báo động khi heartbeat quá 150 giây, tick exit khác 0, backlog lặp lại hoặc DB timeout. Theo dõi tỉ lệ 429/503, budget GraphQL và p95 latency. Không dùng account ID hoặc tên operation do client đặt làm metric label. Các ngưỡng vận hành cần hiệu chỉnh ở staging theo workload.

# Metadata acquisition

```mermaid
flowchart LR
  Operator --> CLI
  CLI --> Quota[(Persistent quota)]
  CLI --> RAWG
  RAWG --> Normalize
  Normalize --> Stage[(Candidate and checkpoint)]
  Stage --> Review
  Review --> Apply
  Apply --> Catalog[(Metadata tables)]
  Catalog --> GraphQL
  GraphQL --> Browser
  Specials --> CheapShark
  Checkout --> Commerce[(SKU price and inventory)]
```

CLI chỉ dùng tài khoản import và database loopback dành cho phát triển/kiểm thử. Một lượt acquisition đọc tối đa 20 ID, giữ lease 60 giây và deadline 50 giây. Detail được gọi tuần tự. Checkpoint tăng cùng giao dịch ghi candidate. Operator review rồi apply từng dòng bằng giao dịch riêng. Giá bán và checkout dùng code path riêng.

HTTP client tạo URL từ host/route cố định, chọn địa chỉ IPv4 công khai từ DNS và dùng địa chỉ đó trực tiếp cho kết nối TLS. Mọi redirect đều bị từ chối. JSON tối đa 1 MiB và deadline mặc định 8 giây bao phủ kết nối và body. Retry tối đa ba attempt, có backoff/jitter và Retry-After. Log dùng mã lỗi và run ID.

CheapShark là feed tương tác được tắt mặc định. Khi bật, Specials gọi GraphQL, backend coalesces lượt fetch trong một phút và chỉ giữ kết quả normalize trong RAM. Feed lỗi trả unavailable. GraphQL công khai không gọi RAWG và không có mutation import.

# GraphQL API

API local ở `POST /graphql`. Query catalog public. Các operation private cần phiên hợp lệ và policy server. Operation quản trị chưa khả dụng trả `FORBIDDEN`. Xem mapping từng resolver và caller trong [GraphQL contract inventory](GRAPHQL_CONTRACT.md).

`GET /health/live` kiểm tra HTTP. `GET /health/ready` thực hiện `SELECT 1` qua Prisma và trả HTTP 503 khi fail hoặc quá 1 giây. HTTP có `X-Request-Id`. GraphQL errors tách code nghiệp vụ, lỗi hợp đồng GraphQL và lỗi nội bộ chung. Log chỉ ghi event, mã lỗi và request ID, không ghi câu truy vấn hay variables.

V0.2.0B cấp browser cookie qua login/register, `logout` và `logoutAll` thu hồi phiên. `user(id)` và `order(id)` chỉ trả bản ghi của owner. [RBAC](RBAC.md)

V0.2.0C mở giỏ self và create/cancel order. Commerce cần cookie session, Origin và header `X-GameHub-Account` khớp tài khoản. Quote và key UUID là bắt buộc khi tạo đơn. [Ma trận API](GRAPHQL_COMMERCE.md)

## V0.2.0D

GraphQL dùng JSON POST. catalogPage và orderHistory có cursor. /health/commerce kiểm tra PostgreSQL và worker heartbeat. [Api limits và mã lỗi](API_SECURITY.md)

## V0.3.0A

Catalog, cart và order có Money decimal string. [Contract và deprecation](GRAPHQL_CONTRACT.md#v030a).

## V0.3.0B

Game detail trả edition, metadata và biến thể có giới hạn. `addSkuToCart` nhận SKU ID. `addToCart` cũ chỉ dùng được khi đúng một SKU ACTIVE đáp ứng chính sách bán. [GraphQL contract](GRAPHQL_CONTRACT.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Ba query public catalogPage, catalogSuggestions và catalogFacets dùng PostgreSQL. games giữ UUID legacy. [Catalog search](CATALOG_SEARCH.md)

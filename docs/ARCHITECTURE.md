# Kiến trúc

## Current Architecture

Vite SPA định tuyến trong `App.tsx`. MainLayout dùng chung Navbar, Footer và CartDrawer. Apollo gửi request đến Express/Apollo Server trên cổng 4000. Resolver điều phối module catalog/account và auth/cart service qua cùng PrismaClient. PostgreSQL giữ dữ liệu nghiệp vụ. Web gửi riêng request đến RAWG, CheapShark và tải ảnh Steam/CDN. WPF gọi GraphQL bằng hợp đồng OmniWear. WinForms dùng login và collections trong bộ nhớ.

## Target Architecture

Giữ React, GraphQL, Prisma và hai desktop client. API kiểm tra phiên, quyền và ownership trước khi gọi dịch vụ nghiệp vụ. PostgreSQL là nguồn chuẩn của giá, số lượng, đơn, thanh toán và license. Danh mục ngoài enrich metadata. Webhook thanh toán xác minh trước khi cấp entitlement. WPF tập trung nhập kho và kiểm kê, WinForms tập trung vận hành nội bộ và tài khoản nhân viên. Xem [API](API.md), [Database](DATABASE.md) và [Roadmap](ROADMAP.md).

## Runtime backend V0.2.0A

`src/index.js` quản lý loopback HTTP, tín hiệu và pool Prisma. `src/app/createApp.js` cấu hình Express 5, Apollo 5, context, CORS và error boundary. GraphQL resolver điều phối auth/cart service và module catalog/account. Cùng một PrismaClient cho các module của runtime. CLI seed độc lập có lifecycle riêng. `src/database/readiness.js` giới hạn thời gian phản hồi và chia sẻ một truy vấn health đang chờ.

## V0.2.0B

GraphQL context xác minh AuthSession/active User, resolver gọi registry permission và module account scope. Web dùng Zustand in-memory và cookie HttpOnly. [Sơ đồ Before/After](AUTHENTICATION.md)

## V0.2.0C

Catalog PostgreSQL xác nhận Game.id, giá và stock. RAWG và CheapShark cung cấp metadata hoặc deal ngoài. Cart Service serialize cập nhật theo owner qua shared Prisma client. Order Service giữ stock, ghi snapshot và clear cart trong một transaction. Zustand chiếu cùng giỏ server cho tất cả caller. [Sơ đồ Before/After](CART.md)

## V0.2.0D

HTTP admission và GraphQL budget chạy trước session lookup. Prisma dùng một pool giới hạn mỗi process. Worker độc lập công bố heartbeat để API tách DB readiness và commerce readiness. [Threat model](THREAT_MODEL.md)

## V0.3.0A

Prisma Decimal là nguồn authoritative cho giao dịch mới. Float được giữ dưới dạng compatibility mirror. [Money ADR](MONEY_AND_CURRENCY.md).

## V0.3.0B

Game là aggregate nội dung. Checkout bắt đầu từ SKU ID và dùng ProductPrice + Inventory trong transaction giữ owner/inventory locks. Desktop giữ contract cũ, tích hợp tương lai dùng SKU ID cho nhập/xuất kho và Money amount chuỗi. [ERD](CATALOG_MODEL.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Catalog gọi search qua Prisma chung. SQL chọn trang, resolver tải quan hệ theo lô, không phụ thuộc provider. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

ThemeProvider và MotionConfig bao quanh router views. MainLayout sở hữu main, header, footer và CartDrawer. Native dialog ở top layer đóng theo location key. UI đọc store và GraphQL hiện có, không định giá hoặc quyết định quyền. [Hợp đồng](DESIGN_SYSTEM.md).

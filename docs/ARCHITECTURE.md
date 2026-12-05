# Kiến trúc

## Current Architecture

Vite SPA định tuyến trong `App.tsx`. MainLayout dùng chung Navbar, Footer và CartDrawer. Apollo gửi request đến Express/Apollo Server trên cổng 4000. Resolver gọi Prisma trực tiếp hoặc gọi auth/cart service. PostgreSQL giữ dữ liệu nghiệp vụ. Web gửi riêng request đến RAWG, CheapShark và tải ảnh Steam/CDN. WPF gọi GraphQL bằng hợp đồng OmniWear. WinForms dùng login và collections trong bộ nhớ.

## Target Architecture

Giữ React, GraphQL, Prisma và hai desktop client. API kiểm tra phiên, quyền và ownership trước khi gọi dịch vụ nghiệp vụ. PostgreSQL là nguồn chuẩn của giá, số lượng, đơn, thanh toán và license. Danh mục ngoài enrich metadata. Webhook thanh toán xác minh trước khi cấp entitlement. WPF tập trung nhập kho và kiểm kê, WinForms tập trung vận hành nội bộ và tài khoản nhân viên. Xem [API](API.md), [Database](DATABASE.md) và [Roadmap](ROADMAP.md).

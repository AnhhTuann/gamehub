# Ma trận chức năng

VERIFIED là hành vi đã kiểm thử thành công. IMPLEMENTED là mã chưa xác minh runtime. PARTIAL còn thiếu tích hợp. MOCK dùng dữ liệu giả. BROKEN có lỗi xác định từ hợp đồng hoặc chạy. MISSING chưa có. BLOCKED bị giới hạn môi trường. LEGACY thuộc hợp đồng cũ.

| Bề mặt | Trạng thái | Nguồn và bằng chứng |
|---|---|---|
| Home shell | VERIFIED | React mount trên Chrome local |
| Home catalog | PARTIAL | RAWG, CheapShark. Fixtures deals khi lỗi. Thiếu khóa RAWG audit |
| Shop | PARTIAL | GraphQL catalog nội bộ, cursor và tìm kiếm cơ bản |
| Product Detail | PARTIAL | RAWG detail, screenshot, giá/metadata ngoài và review trình bày |
| Cart page | VERIFIED | Quantity và giá từ giỏ PostgreSQL theo owner |
| Checkout | VERIFIED | Đặt đơn PENDING_PAYMENT và giữ hàng. Thanh toán chưa khả dụng |
| Auth page | VERIFIED | Login/register thật, cookie HttpOnly. Playwright qua PostgreSQL trên desktop/mobile |
| Auth Modal | IMPLEMENTED | Gọi cùng service đăng nhập/đăng ký thật như Auth page |
| Customer Portal orders | VERIFIED | MY_ORDERS sau login, phân quyền owner và response lỗi riêng |
| Customer Portal key, wishlist | MISSING | Giao diện báo chưa khả dụng |
| Admin route | VERIFIED | ADMIN tới shell được bảo vệ. Guest redirect, CUSTOMER nhận denied |
| Admin Orders, Catalog, Overview, phần quản trị còn lại | BLOCKED | Route chỉ hiển thị thông báo nghiệp vụ chưa khả dụng |
| News | PARTIAL | RAWG release feed, thiếu kiểm chứng nội dung ngoài |
| Specials | PARTIAL | CheapShark và fallback mock |
| Not Found | IMPLEMENTED | Catch-all client, có ảnh baseline |
| MainLayout, Navbar, Footer | IMPLEMENTED | Route shell, Navbar sử dụng auth Zustand và cart state riêng |
| Search Modal | PARTIAL | Search ngoài, cần kiểm chứng offline và bàn phím |
| Cart Drawer | VERIFIED | Dùng cùng Zustand snapshot với Cart, Navbar và Checkout |
| Product Card | IMPLEMENTED | Đối chiếu catalog và mua theo Game.id, hỗ trợ hai tỉ lệ ảnh |
| Order confirmation | VERIFIED | Hiển thị ID, trạng thái và hạn reservation từ API |
| HeroBanner, BrowseGameHub | PARTIAL | Banner và genre điều hướng dựng sẵn, ảnh ngoài |
| ProductReviews | MOCK | Nội dung trình bày, chưa nối Review |
| BrandLogo, LogoIcon, Button, CustomDropdown | IMPLEMENTED | UI dùng chung, chưa có test tương tác |
| GraphQL và DB catalog | VERIFIED | DB có 5 rows, games trả 5 |
| Auth backend | VERIFIED | bcrypt, cookie HttpOnly và AuthSession. Integration chạy trên PostgreSQL riêng |
| addGame | BLOCKED | API từ chối mọi role |
| API cart | VERIFIED | DT-10 sửa và có regression concurrent cart creation |
| users/orders/updateOrderStatus | BLOCKED | Fail closed trong V0.2.0A |
| Payment verification, key inventory, refund thật | MISSING | Chưa có gateway/webhook và quyền sở hữu khóa |
| WPF sản phẩm và kho | LEGACY / BROKEN | Operations không tồn tại trong SDL hiện hành |
| WinForms nhân viên, sản phẩm, login | MOCK | Dữ liệu bộ nhớ và thông tin đăng nhập mẫu |
| WPF và WinForms runtime | BLOCKED | Linux, thiếu SDK và Windows runtime |

### Bằng chứng phát triển V0.1.0B

Backend integration kiểm tra catalog, khách chưa đăng nhập và đăng ký/đăng nhập tài khoản tổng hợp qua API local. Lỗi API Cart có test xác nhận đúng Prisma contract failure. Browser smoke dùng fixture bên ngoài và không thay đổi trạng thái các tính năng catalog, checkout, portal hoặc admin. Windows build và runtime được theo dõi độc lập. [Test evidence](audits/V0.1.0B_TEST_EVIDENCE.md)

| Bề mặt | Trạng thái | Bằng chứng V0.1.0B |
|---|---|---|
| Auth API local | VERIFIED | Đăng ký, đăng nhập, `me` và khách chưa đăng nhập trên PostgreSQL test |
| WPF Release build | VERIFIED | Windows CI, SDK 8.0.428, 0 lỗi |
| WinForms Release build | VERIFIED | Windows CI, SDK 10.0.404, 0 lỗi |
| WPF và WinForms GUI | BLOCKED | Build Windows đã đạt, chưa có lượt chạy GUI |

### V0.2.0A

| Bề mặt | Trạng thái | Giới hạn |
|---|---|---|
| GraphQL catalog và health | VERIFIED | PostgreSQL test và HTTP integration |
| Checkout và cart writes | BLOCKED | Fail closed. Chờ V0.2.0C |
| users/orders/updateOrderStatus/addGame | BLOCKED | Fail closed. Chờ B/C |
| Order history API | VERIFIED | Chỉ owner active. Trạng thái legacy chưa xác minh trả UNVERIFIED |
| API Cart read | BROKEN | DT-10 tái xác nhận. Không thay schema |

## V0.2.0B

Browser đăng ký/login/logout dùng API thật. Customer Portal và Checkout yêu cầu session, admin shell yêu cầu ADMIN. Ở pha B, cart và nghiệp vụ quản trị còn BLOCKED. Hai desktop GUI vẫn BLOCKED. [RBAC](RBAC.md)

## V0.2.0C

| Bề mặt | Hành vi hiện hành |
|---|---|
| Cart, Navbar, Drawer | Giỏ PostgreSQL theo owner, Zustand snapshot thống nhất |
| Sản phẩm bán | GameHub catalog xác nhận ID, giá và stock |
| Checkout | Order PENDING_PAYMENT, quote và reservation có hạn. Thanh toán chưa khả dụng |
| Customer Portal | Lịch sử order thật và owner cancellation. Wishlist, keys và licenses chưa khả dụng |
| Admin, kho desktop | Boundary legacy và block giữ nguyên |

[Regression evidence](audits/V0.2.0C_COMMERCE_INTEGRITY.md)

## V0.2.0D

HTTP/GraphQL limits, single-instance rate, reservation quotas, expiry worker và session cleanup đã xác minh. Desktop Release builds giữ boundary hiện hành. GUI runtime còn BLOCKED. [Final verification](audits/V0.2.0_FINAL_VERIFICATION.md)

## V0.3.0A

Verified currency checkout đã có test local. Unknown currency browse-only, lịch sử vẫn đọc. SKU, payment và desktop runtime giữ scope milestone riêng. [V0.3.0](milestones/V0.3.0.md).

## V0.3.0B

Catalog quan hệ, hai SKU cùng Game, giá SKU, reservation và snapshot hoạt động trên PostgreSQL tổng hợp. Dataset thật chờ owner duyệt. [Bằng chứng](audits/V0.3.0B_CATALOG_SKU.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Shop, gợi ý, URL, sort, facet và SKU context VERIFIED local. Dữ liệu thật BLOCKED. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

Shared shell, SearchModal, CartDrawer, mobile navigation và theme được kiểm tra trên Chromium. AuthModal được kiểm tra mở/đóng qua showcase. Login thực qua /auth. Các trạng thái lịch sử phía trên không thay thế [ma trận route hiện hành](audits/V0.4.0A_DESIGN_SYSTEM.md).

## V0.4.0B

Home dùng facets, Shop lưu trạng thái vào URL, Search hỗ trợ bàn phím, Product Detail kiểm tra SKU theo game. Xem [hồ sơ storefront](milestones/V0.4.0B.md).

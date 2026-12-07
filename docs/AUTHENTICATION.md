# Authentication · V0.2.0B

```mermaid
flowchart LR
  subgraph Before
    A[Auth page] --> B[Fake AuthContext]
    C[AuthModal] --> D[JWT 7 ngày]
    D --> E[Zustand và localStorage]
  end
  subgraph After
    F[Auth page và AuthModal] --> G[GraphQL login hoặc register]
    G --> H[PostgreSQL AuthSession]
    G --> I[Cookie HttpOnly]
    I --> J[Verify session và User hiện hành]
    J --> K[Zustand in-memory và route guards]
  end
```

Browser dùng opaque session 256 bit, lưu HMAC digest trong PostgreSQL. Hạn tuyệt đối 8 giờ, không gia hạn ngầm. Cookie dùng HttpOnly, SameSite Strict, Path /, host-only. Production mode bắt buộc Secure và tên `__Host-gamehub_session`. Dev HTTP loopback dùng cookie khác tên. Frontend và API cần cùng site, dùng cùng hostname. Apollo gửi credentials và backend yêu cầu Origin trong allowlist để dùng cookie. Credentialed CORS không dùng wildcard. GraphQL xử lý POST cho auth mutations. Không cấp JWT hay refresh token, vì vậy không có rotation/reuse hoặc issuer/audience của JWT mới. Mọi bearer cũ đều nằm ngoài session policy.

Login/register cấp cookie mới. Logout thu hồi phiên hiện tại, logoutAll thu hồi các phiên của cùng chủ sở hữu. SQL trigger thu hồi khi role hoặc isActive thay đổi. Session lookup recheck User active, role hợp lệ và role snapshot. Login vẫn chấp nhận hash bcrypt legacy, đăng ký mới dùng tối thiểu 8 ký tự và tối đa 72 byte. Email mới trim và lowercase, lookup registration case-insensitive trong advisory lock theo email. Login thử exact trước rồi chỉ chấp nhận lookup case-insensitive khi có đúng một row. Hai tài khoản legacy khác hoa thường giữ nguyên dữ liệu và cần chính xác địa chỉ đã lưu khi có collision.

Login dùng generic invalid credentials với bcrypt dummy hash cho email chưa tồn tại. Rate limit in-process theo IP và loại thao tác trong cửa sổ 60 giây, 20 login và 10 đăng ký. Triển khai nhiều instance, shared rate limit, chính sách proxy, cleanup phiên hết hạn, password reset và email verification còn cần thiết kế. API không có endpoint thay đổi quyền hoặc vô hiệu hóa user. Trigger đảm bảo thu hồi khi DB cập nhật các trường này.

Zustand chỉ giữ user/status trong memory. App khởi động xác minh phiên qua GraphQL, xóa hai storage keys `token` và `user`, giữ cart và theme. Route trạng thái INITIALIZING/REFRESHING, ANONYMOUS, AUTHENTICATED, EXPIRED và ERROR có cách xử lý riêng. Apollo query auth và order dùng no-cache, clearStore khi đổi user hoặc logout. Header account kỳ vọng khiến request từ tab cũ fail closed sau khi cookie đổi chủ. API không retry mutation. Browser reconnect cần lần xác minh mới.

Logout gửi kèm ID của tài khoản đang hiển thị trước khi xóa state cục bộ. Nếu cookie đã chuyển sang tài khoản khác, API trả `UNAUTHENTICATED` và giữ cookie của tài khoản hiện hành.

## Desktop

WPF và WinForms giữ integration legacy tới V0.7.0. Login schema browser cần origin và cookie. Desktop hiện chưa được cấp bearer hoặc renewal credential riêng. Contract đích sẽ cấp session desktop ngắn hạn theo role từ server, cần Windows Credential Manager hoặc DPAPI cho credential có khả năng gia hạn, server-side logout và xử lý UNAUTHENTICATED, FORBIDDEN, network error riêng. WinForms GlobalState mock chưa đại diện cho phiên server. Windows build chỉ xác minh biên dịch.

## V0.2.0D

Giữ credential format và secret key từ B. Cleanup theo expiresAt giữ bảy ngày cho phiên hết hạn, còn trigger và logout thu hồi ngay. [Maintenance](SESSION_MAINTENANCE.md)

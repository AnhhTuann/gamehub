# GameHub · Modern Retro Dracula

V0.4.0A cung cấp nền dùng chung. Ưu tiên thông tin, ảnh được phép hiển thị và điều hướng nhanh. Dùng khoảng 80% bố cục hiện đại, 20% điểm nhấn retro. Giữ tương phản bằng mặt phẳng đơn sắc, đường viền và chữ rõ. Chỉ dùng hiệu ứng pixel hoặc bóng lệch ở nhãn ngắn.

## Token và màu

Nguồn chuẩn là [index.css](../frontend/src/index.css). Tailwind v4 đọc @theme và semantic custom properties trên html. Palette gốc theo thứ tự nền, sâu, mặt, chữ, purple, pink, cyan, green, yellow, orange, red và comment là `#282A36 #1E1F29 #44475A #F8F8F2 #BD93F9 #FF79C6 #8BE9FD #50FA7B #F1FA8C #FFB86C #FF5555 #6272A4`. Comment chỉ làm màu trang trí.

|Vai trò|Token|Dracula|Lavender|
|---|---|---|---|
|Nền / footer|bg-primary / bg-secondary|282a36 / 1e1f29|f5f3ff / ede9fe|
|Thẻ / nổi|bg-card / bg-elevated|383a4a / 97% cùng màu|ffffff / 95% trắng|
|Chữ / phụ|text-primary / text-secondary|f8f8f2 / bfc5d6|1e1b2e / 4c4563|
|Muted / disabled|text-muted / disabled|c2c6da|61577b|
|Viền trang trí / control|border-primary / border-secondary|44475a / 999fbf|d8d0f0 / 817598|
|Brand / chữ trên nút|accent / btn-primary-text|caa7ff / 1e1f29|6825c5 / ffffff|
|Focus và thông tin|focus / info|8be9fd|08617a|
|Thành công / khả dụng|success|50fa7b|116a34|
|Cảnh báo / chờ|warning|f1fa8c|825000|
|Lỗi / phá hủy|danger|ffabad|ae1936|
|Lớp phủ|overlay|đen 80%|1e1b2e 45%|

Không suy luận trạng thái từ màu. Luôn có chữ hoặc tên truy cập. Ánh xạ cũ bg-main → bg-primary, bg-surface → bg-card, text-main → text-primary, accent-purple → accent, accent-green → success, border-color → border-secondary. Giữ utility gamehub và theme để tương thích. B–E chuyển từng caller, quét cả @theme và TSX, chỉ bỏ alias khi hết tham chiếu và đã so ảnh hai theme.

## Chữ và kích thước

Inter, system-ui, sans-serif cho UI, tiêu đề game và tiền. Press Start 2P, monospace cho nhãn retro ngắn. Google Fonts dùng swap, vẫn có phụ thuộc mạng và yêu cầu gửi tới bên thứ ba. Không nhúng font vào repo. Kiểm tra cả khi offline. Giữ nguyên Unicode và dấu tiếng Việt, dùng wrap-anywhere cho chuỗi dài. Hạn chế clamp ở nội dung xem trước, hiển thị toàn bộ thông tin quyết định mua.

|Vai trò|px ở root 16|Weight / line-height|
|---|---|---|
|display|40–64|750 / 1.2|
|title H1|32–48|750 / 1.2|
|section H2|24–32|750 / 1.2|
|subtitle H3|20–24|750 / 1.2|
|Body, giá|14–16|400–650 / 1.5|
|Caption|12–13|500–600 / 1.4|

Heading dùng tracking -0.025em. Số tabular. Bước Tailwind 4px, gap nút 8, form 16–20, grid 24, pad thẻ 16–24, panel 16–32. Radius nhỏ 8, control 10, panel 16, dialog 20. shadow-panel chỉ dành cho lớp nổi. Breakpoint mặc định sm 640, md 768, lg 1024, xl 1280, 2xl 1536. Frame tối đa 1536px, gutter 16–48, section 32–80. Trang cũ được giữ khung hẹp hơn. Navbar sticky 72px, z 40, skip 60, dialog ở native top layer. Main giãn để footer ở cuối. POP giữ hành vi lịch sử trình duyệt, không ghi đè query.

## Hợp đồng React

- ThemeProvider đọc gamehub-theme rồi omniwear-theme khi thiếu. Light hoặc dark hợp lệ được lưu sang khóa mới. Giá trị lạ về dark. Inline bootstrap áp dụng trước React. Storage bị chặn thì toggle chỉ sống trong tab. Không xóa khóa cũ. CSS color-scheme đồng bộ native control.
- Button mặc định type button. Khai báo submit rõ trong form. Primary, secondary, outline, ghost, danger với sm/md/lg/icon và leading/trailing. Loading khóa bằng disabled thật. IconButton bắt buộc aria-label. Giữ kiểm tra busy, owner và idempotency ở luồng nghiệp vụ.
- Input nối label và lỗi qua id. CustomDropdown dùng select native. Skeleton có status và phần trang trí ẩn với công nghệ hỗ trợ. Dùng role alert cho lỗi cần xử lý. Chưa cần package UI hay wrapper cho mọi phần tử.
- Mount Dialog khi mở, truyền title và onClose, side left/right để làm drawer. Native showModal giữ nền inert. Escape chỉ đóng lớp trên, khóa scroll bằng :has, trả focus khi unmount. Dismissible false khi submit auth. Đổi location key dọn overlay. Search giữ debounce 300ms và phím mũi tên, Enter, Escape.
- Dùng duration fast 140, normal 200, slow 340ms. Ưu tiên opacity/transform. Reduced motion tắt CSS animation và transition, MotionConfig user giảm transform và ngừng autoplay hero. Motion opacity cũ có thể còn.
- Ảnh dùng aspect-cover 3/4, capsule 460/215, hero 21/9, video 16/9, thumbnail 1/1. Chỉ dùng projection public đã kiểm quyền, giữ credit. Dùng Gamepad2 hoặc logo dự án khi thiếu. Không lấy Game.image legacy trực tiếp.
- Mở /design trên Vite dev để kiểm tra bằng bàn phím và đổi theme. Ví dụ synthetic, dialog đăng nhập gọi dịch vụ thật nếu gửi. Chỉ dùng môi trường test. Production loại route bằng import.meta.env.DEV.

[Kiểm kê và giới hạn](audits/V0.4.0A_DESIGN_SYSTEM.md) · [QA](audits/V0.4.0A_VISUAL_QA.md)

## V0.4.0B

Storefront dùng ảnh 16∶9, minh họa SVG khi thiếu ảnh, tiêu đề xuống dòng và một liên kết cho cả thẻ. Sidebar chuyển thành Dialog dưới 1024px. Xem [hồ sơ storefront](milestones/V0.4.0B.md).

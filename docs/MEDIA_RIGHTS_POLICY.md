# Quyền sử dụng media

URL RAWG từ host media cố định chỉ được lưu ở dạng reference hạn chế, với nguồn, attribution, acquiredAt và vị trí. Importer không có quyền gán verified hoặc displayAllowed. GraphQL chỉ trả media có cả hai trạng thái và HTTPS, đồng thời bỏ đường đọc trực tiếp từ Game.image legacy. Giao diện dùng ảnh thay thế hoặc trạng thái trống.

Owner cần xác minh quyền hiển thị và ghi attribution trước khi bật displayAllowed. Storage và redistribution là quyền riêng. Milestone này chỉ xử lý reference, nên không có downloader, mirror, file derivative hoặc công cụ tái phân phối. Giữ link RAWG ở giao diện hiển thị metadata liên quan.

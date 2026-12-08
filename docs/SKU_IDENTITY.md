# Định danh và điều kiện bán SKU

SKU dùng UUID và mã unique độc lập với title. Edition có mã unique trong từng Game. Bộ edition, platform, store và region có unique constraint. PostgreSQL cho phép các bản nháp có trường NULL. CHECK của ACTIVE yêu cầu mọi thành phần của bộ định danh có giá trị, nhờ đó NULL không vượt qua uniqueness của sản phẩm đang bán.

Mã `legacy-<Game.id>` xác định mapping chuyển tiếp duy nhất. Edition chuyển tiếp có code `legacy-unverified`, tên NULL. Tạo thêm SKU chỉ từ tổ hợp được xác minh. Giữ SKU ID khi đổi giá, đổi tên hiển thị hoặc archive.

API yêu cầu ACTIVE, SKU và edition đã xác minh, đủ platform/store/activation, giá exact có currency hợp lệ và đủ stock. V0.3.0B hỗ trợ mua SKU có phạm vi `GLOBAL` đã được owner xác minh. API có thể hiển thị hạn chế đã xác minh của SKU khác. Việc mở bán các khu vực cụ thể cần nguồn region buyer đáng tin cậy. Metadata thiếu tiếp tục chặn mua.

Một SKU có đúng một bản ghi giá hiện hành nếu đã định giá. Currency do giá có thẩm quyền xác định. Cart và order đồng nhất currency và không quy đổi. Với Game có nhiều SKU ACTIVE, compatibility fields không trả giá mua đại diện và card dẫn đến trang chọn biến thể.

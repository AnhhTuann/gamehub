# Technical debt

| Mục | Hiện trạng | Đích |
|---|---|---|
| DT-01 | productService/orderService gọi productVariant và trường OmniWear. Resolver hiện dùng implementation khác | V0.2.0 kiểm kê caller, test hợp đồng rồi quyết định giữ archive hoặc thay |
| DT-02 | WPF dùng operation sản phẩm/kho cũ. WinForms hướng dẫn cũ và mock | V0.7.0 tách mục đích, tích hợp hợp đồng role-aware |
| DT-03 | Context và Zustand giỏ hàng lệch mô hình. AuthContext giữ phiên UI riêng, Apollo đọc token từ Zustand được khởi tạo qua localStorage | V0.1.0B lập kế hoạch bỏ đường state trùng |
| DT-04 | Admin khoảng 1.674 dòng, nhiều state/UI/fixture cùng file | V0.6.0 tách theo chức năng khi có API |
| DT-05 | frontend queries cũ, ứng viên dependency không dùng gồm @google/genai, express, dotenv. Backend axios chưa thấy import trong src | V0.1.0B kiểm tra import, lock và build trước khi giảm dependency |
| DT-06 | OmniWear trong namespaces, tên DB, theme key và docs | Đổi từng boundary. Giữ alias migration localStorage và project references, cùng PR rollback |
| DT-07 | README con cũ, preview thiếu, scaffold metadata | Root đã thay hướng dẫn. V0.1.0B đồng bộ docs con |
| DT-08 | Hình ảnh/font ngoài, cửa sổ RAWG cố định, thiếu asset license inventory | V0.4.0 kiểm tra tải, fallback và giấy phép |
| DT-09 | Thiếu suite tự động, test account policy, CI và budget performance | V0.1.0B tạo harness, V0.8.0 mở rộng |

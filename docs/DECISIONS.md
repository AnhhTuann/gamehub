# Quyết định

| Quyết định | Lý do | Rollback |
|---|---|---|
| Tag archive trên 6b60de9 | HEAD sạch, khớp origin/main trước khi sửa | Checkout archive ở worktree riêng |
| Bỏ tracking bin/obj WPF | Output MSBuild, NuGet và compiler từ csproj, local vẫn giữ | Lấy lại từ archive nếu cần nghiên cứu |
| Đổi metadata frontend | react-example là tên scaffold. Giữ mọi phiên bản dependency | Revert manifest và lockfile cùng nhau |
| DB/schema và desktop identifiers giữ nguyên | Tránh phá dữ liệu và project references | Không phát sinh migration để hoàn tác |
| Audit không sửa runtime | Duy trì phạm vi foundation và tránh đổi hợp đồng nửa chừng | Các sửa đổi triển khai theo milestone |

# Quyết định

| Quyết định | Lý do | Rollback |
|---|---|---|
| Tag archive trên 6b60de9 | HEAD sạch, khớp origin/main trước khi sửa | Checkout archive ở worktree riêng |
| Bỏ tracking bin/obj WPF | Output MSBuild, NuGet và compiler từ csproj, local vẫn giữ | Lấy lại từ archive nếu cần nghiên cứu |
| Đổi metadata frontend | react-example là tên scaffold. Giữ mọi phiên bản dependency | Revert manifest và lockfile cùng nhau |
| DB/schema và desktop identifiers giữ nguyên | Tránh phá dữ liệu và project references | Không phát sinh migration để hoàn tác |
| Audit không sửa runtime | Duy trì phạm vi foundation và tránh đổi hợp đồng nửa chừng | Các sửa đổi triển khai theo milestone |
| V0.1.0B dùng Node 22, pin npm và hai SDK | Duy trì Vite/Prisma và target desktop hiện tại | Revert pin và đối chiếu lại npm ci, build Windows |
| Compose project/volume mới, seed upsert | Tách khỏi volume OmniWear và ngăn ghi đè dữ liệu | Dừng bằng db:down, volume vẫn có thể sao lưu và truy cập riêng |
| JWT lấy từ môi trường | Gỡ fallback trước V0.2.0. Token cũ yêu cầu login lại | Cấp khóa mới và restart, giữ yêu cầu secret |
| CI và tests tách UI fixture khỏi DB thật | Giữ bằng chứng theo từng contract | Revert workflow độc lập, không cần rollback schema |

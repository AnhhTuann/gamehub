# GameHub desktop

| Project | SDK pin | Vai trò và trạng thái |
|---|---|---|
| [OmniWear.Warehouse](OmniWear.Warehouse) | .NET 8.0.428 | WPF kho. Có cấu hình `GAMEHUB_GRAPHQL_URL`, contract kho cũ cần migration |
| [OmniWear.WinForms](OmniWear.WinForms) | .NET 10.0.404 | WinForms vận hành. Login và dữ liệu vẫn dùng mock |

Trên Windows, vào thư mục từng project rồi chạy `dotnet --version`, `dotnet restore`, `dotnet build --configuration Release --no-restore` và `dotnet list package --vulnerable --include-transitive`. SDK được chọn bằng `global.json`. Build CI là bằng chứng biên dịch. Kiểm thử GUI, xác thực desktop và contract kho nằm trong V0.7.0.

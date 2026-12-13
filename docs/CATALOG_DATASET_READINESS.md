# V0.3.0D | Mức sẵn sàng của dữ liệu

| Phạm vi | Trạng thái | Bằng chứng và điều kiện còn thiếu |
|---|---|---|
| Kỹ thuật | VERIFIED local | Schema C, staging, review, apply, search, taxonomy, kiểm tra quyền ảnh, isolation commerce trên PostgreSQL tổng hợp. [Kiểm thử](audits/V0.3.0_FINAL_VERIFICATION.md) |
| Nguồn RAWG | BLOCKED | Thiếu xác nhận của owner về quyền sử dụng, lưu trữ, attribution, tài khoản, credential và quota. Không bật tùy chọn approval, không gọi API thật trong D |
| CheapShark | VERIFIED giới hạn ở C | [Pilot](audits/V0.3.0C_METADATA_ACQUISITION.md) gồm 2 request, 12 deal, 0 lưu. Không suy ra quota hay giá nội bộ |
| Nội dung thật | BLOCKED | 0 Game thực nhập từ provider. Trong tập nhập đó có 0 description, genre, developer, publisher, platform, external identity và media được phép hiển thị. Không có mẫu để tính tỷ lệ bao phủ. Chưa kiểm kê DB của owner |
| Media thật | BLOCKED | Cần chứng cứ quyền theo tài sản và attribution, HTTPS, verified và displayAllowed. Giữ logo dự án cho ảnh thiếu |
| Thương mại | BLOCKED | Cần bằng chứng quyền phân phối, nhà cung cấp, mapping SKU, edition, platform, store, region, activation, loại tiền, giá và tồn được duyệt độc lập |
| Deployment | BLOCKED | Chưa có nghiệm thu dữ liệu, rotation GH-12 và kiểm định vận hành production |

Benchmark tăng từ 100 tới 1.000 rồi 10.000 Game tổng hợp trong một cluster riêng. Fixture integration và metadata riêng có 3 Game seed và 3 Game nhập từ adapter kiểm thử. Không cộng các mức benchmark hoặc đổi fixture thành số lượng thực.

## Pilot tùy chọn

Owner kiểm tra [quyền nguồn](CATALOG_DATA_SOURCES.md), [quy trình và cấp role](CATALOG_IMPORT_RUNBOOK.md) và [khôi phục](CATALOG_IMPORT_RECOVERY.md). Cấu hình CATALOG_DATABASE_URL cho role importer riêng, RAWG_API_KEY và quota tại backend. Chỉ owner có bằng chứng mới bật RAWG_USAGE_APPROVED. Không đưa biến vào frontend. Kiểm tra loopback, backup, restore, mapping và quyền trước khi stage.

```sh
npm --prefix backend run catalog -- sources
npm --prefix backend run catalog -- import --limit 10 --dry-run
npm --prefix backend run catalog -- import --limit 10 --stage
npm --prefix backend run catalog -- review --run-id RUN_ID
```

Sau duyệt riêng mới dùng `npm --prefix backend run catalog -- review --run-id RUN_ID --apply`. Đối soát bằng `npm --prefix backend run catalog -- report` và hash dữ liệu thương mại. Không mở rộng pilot trước khi có budget và quyền.

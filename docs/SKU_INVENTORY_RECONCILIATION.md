# Đối soát tồn kho SKU

Chụp số dòng và số lượng trước migration. Trong cửa sổ maintenance, ngay sau migration và trước khi seed hoặc khởi động worker, chạy `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/catalog-reconcile.sql`. Đối chiếu từng Game và toàn bộ dataset, kiểm tra thiếu mapping/references, duplicate và sai tồn. Mỗi mapping chuyển đúng available từ Game sang Inventory. Reserved đếm OrderItem của đơn PENDING_PAYMENT, kể cả deadline đã qua mà worker chưa release.

| Game tổng hợp | Available trước → sau | Reserved trước → sau |
|---|---:|---:|
| …0201 | 3 → 3 | 3 → 3 |
| …0202 | 5 → 5 | 0 → 0 |
| Tổng | 8 → 8 | 3 → 3 |

Rehearsal có 2 Game trước/sau, 2 mapping, 2 SKU, 5 order trước/sau, 2 CartItem trước/sau, 0 reference thiếu, 0 duplicate mapping, 0 sai lệch tồn và 2 SKU chưa xác minh. Hai reservation của hai owner cùng trỏ SKU chuyển tiếp của Game …0201. Cancel và worker sau cutover đưa tồn của SKU này từ 3 lên 6 qua hai lượt release. Dataset thật chưa được đối soát trong milestone này. [Bằng chứng](audits/V0.3.0B_CATALOG_SKU.md)

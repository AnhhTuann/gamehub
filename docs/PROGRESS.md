# Tiến độ

V0.1.0A ghi nhận baseline Git, kiểm kê, build web, schema/Prisma, PostgreSQL và smoke GraphQL local. Xem [completion gate](milestones/V0.1.0.md) và [audit](audits/V0.1.0A_FULL_AUDIT.md) để biết bằng chứng và phần chưa xác minh.

V0.1.0B đã xác minh workflow dev, test và CI qua fresh clone và bốn job GitHub Actions. Trạng thái phát hành dựa vào [gate V0.1.0B](milestones/V0.1.0.md#v010b) và [bằng chứng kiểm thử](audits/V0.1.0B_TEST_EVIDENCE.md).

V0.2.0 gồm pha A về kiến trúc/dependency, B về RBAC, C về toàn vẹn giao dịch và D về hardening. Theo dõi [gate pha A](milestones/V0.2.0.md) và [security matrix](SECURITY_TRACKING.md).

V0.2.0B triển khai cookie session, RBAC, kiểm tra ownership và auth web. [Gate và bằng chứng](milestones/V0.2.0.md).

V0.2.0C triển khai migration, giỏ PostgreSQL, checkout giữ hàng và Portal order thật. [Tiến độ và bằng chứng](audits/V0.2.0C_COMMERCE_INTEGRITY.md)

## V0.2.0D

V0.2.0D có evidence local và release gate theo SHA CI. [Final verification](audits/V0.2.0_FINAL_VERIFICATION.md)

## V0.3.0A

V0.3.0A có implementation, migration rehearsal và browser evidence. Currency thật chưa được owner xác minh. [Gate và bằng chứng](milestones/V0.3.0.md).

## V0.3.0B

Catalog V0.3.0B đã chuyển commerce sang SKU. Trạng thái kiểm tra và release theo [audit](audits/V0.3.0B_CATALOG_SKU.md).

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

[Đối soát A–D](audits/V0.3.0_FINAL_VERIFICATION.md). Không nghiệm thu dữ liệu thật. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

Đã triển khai nền UI dùng chung và kiểm thử local. Trạng thái phát hành đối chiếu [QA](audits/V0.4.0A_VISUAL_QA.md) và Actions trên đúng SHA. B–E chưa triển khai. GUI Windows, quyền dữ liệu, mapping thương mại và production vẫn BLOCKED.

## V0.4.0B

Đã triển khai Home, Shop, Search, ProductCard và Product Detail. Đối chiếu CI theo SHA phát hành trong [hồ sơ storefront](milestones/V0.4.0B.md).

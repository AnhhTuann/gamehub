# Roadmap đề xuất

Thứ tự có thể điều chỉnh theo kết quả audit.

## V0.1.0A | Full Project Audit & Restoration Foundation

| Hạng mục | Nội dung |
|---|---|
| Objectives | Bảo tồn và xác định trạng thái thực tế |
| Scope | Audit, docs, skills, hygiene |
| Dependencies | Baseline Git và môi trường local |
| Tasks | Kiểm kê web/API/DB/desktop, xử lý artifact và ghi phát hiện |
| Risks | Nhầm mock là runtime |
| Deliverables | Audit, ma trận, archive, báo cáo |
| Acceptance criteria | Mọi hệ và blocker được ghi |
| Testing requirements | Build web, schema, smoke DB/API, Git recovery |
| Completion gate | Gate tại milestones/V0.1.0.md |

## V0.1.0B | Repository Cleanup & Development Baseline

| Hạng mục | Nội dung |
|---|---|
| Objectives | Giảm ma sát khi clone và chạy |
| Scope | Runbook, cấu hình local, lint và CI baseline |
| Dependencies | Audit và quyết định đặt tên |
| Tasks | Chỉnh docs con, schema workflow, test runner, dead code review |
| Risks | Xóa nhầm caller legacy |
| Deliverables | Onboarding tái tạo và CI cơ bản |
| Acceptance criteria | Clone sạch chạy theo docs |
| Testing requirements | CI, smoke và dry-run bootstrap |
| Completion gate | Runbook được xác minh trên môi trường mới |

## V0.2.0 | Backend Architecture & Security

- **V0.2.0A** thiết lập module backend, Prisma lifecycle, health, error boundary và dependency security. Khóa thao tác chưa có policy hoặc đảm bảo toàn vẹn.
- **V0.2.0B** bổ sung xác thực, phân quyền và RBAC. Phụ thuộc nền tảng A, tập trung role matrix, ownership và active session.
- **V0.2.0C** xử lý Cart, Order và Inventory Integrity. Cần policy từ B và quyết định migration cho DT-10. Kiểm tra concurrency, idempotency và server pricing.
- **V0.2.0D** hoàn thiện API hardening và xác minh. Sau B/C, bổ sung giới hạn API, đánh giá runtime risk và kiểm tra release.

[Milestone và điều kiện nghiệm thu](milestones/V0.2.0.md)

## V0.3.0 | Database & Game Catalog

- **A** — Database Audit, Currency & Money Migration.
- **B** — Game Catalog, Platform, Edition & SKU.
- **C** — Metadata Acquisition, Import & Synchronization.
- **D** — Catalog API, Search, Filtering & Final Verification.

[Milestone V0.3.0](milestones/V0.3.0.md)

| Hạng mục | Nội dung |
|---|---|
| Objectives | Catalog và dữ liệu có ràng buộc |
| Scope | SKU, metadata, quan hệ, tiền tệ |
| Dependencies | V0.2.0, inventory model |
| Tasks | Migration, backfill, index, đồng bộ RAWG metadata |
| Risks | Dữ liệu không đồng nhất |
| Deliverables | Schema và migration reversible |
| Acceptance criteria | Đối soát rows, giá và FK |
| Testing requirements | Migrate test DB, rollback, truy vấn mẫu |
| Completion gate | Khôi phục dữ liệu thử nghiệm thành công |

## V0.4.0 | Storefront UI/UX Redesign

| Hạng mục | Nội dung |
|---|---|
| Objectives | Nâng chất lượng trải nghiệm Dracula |
| Scope | Storefront, auth, catalog và responsive |
| Dependencies | API catalog ổn định và baseline ảnh |
| Tasks | Token, layouts, keyboard, empty/error và assets |
| Risks | Ảnh ngoài và mất nhận diện |
| Deliverables | Giao diện gốc cùng design tokens |
| Acceptance criteria | Luồng duyệt game dùng dữ liệu thật |
| Testing requirements | Visual, keyboard, breakpoint, performance |
| Completion gate | Review UX và regression đạt |

## V0.5.0 | E-commerce Core & Digital Key Delivery

| Hạng mục | Nội dung |
|---|---|
| Objectives | Mua và nhận quyền sử dụng |
| Scope | Giỏ, đơn, thanh toán, refund, kho key |
| Dependencies | V0.2.0 và V0.3.0 |
| Tasks | Server pricing, idempotency, verified payment, key allocation |
| Risks | Cấp trùng, oversell, mất tiền |
| Deliverables | Flow sandbox end-to-end |
| Acceptance criteria | Một thanh toán hợp lệ cấp đúng key |
| Testing requirements | Concurrent, retries, webhook và refund |
| Completion gate | Đối soát payment/order/key sandbox |

## V0.6.0 | Admin Dashboard & Business Management

| Hạng mục | Nội dung |
|---|---|
| Objectives | Vận hành trên dữ liệu chuẩn |
| Scope | Orders, catalog, quyền, audit |
| Dependencies | V0.2.0, V0.3.0, V0.5.0 |
| Tasks | Tách UI modules, nối mutations, audit log, báo cáo |
| Risks | Thao tác nhầm hoặc lộ PII |
| Deliverables | Admin thật theo role |
| Acceptance criteria | Thao tác có server guard và lịch sử |
| Testing requirements | Test CRUD, vai trò và audit |
| Completion gate | Không còn fixture trong luồng quản trị thật |

## V0.7.0 | WPF & WinForms Integration

| Hạng mục | Nội dung |
|---|---|
| Objectives | Khôi phục hai desktop client |
| Scope | WPF kho, WinForms vận hành |
| Dependencies | V0.6.0, Windows SDKs |
| Tasks | API auth, inventory, employees, hợp đồng versioned |
| Risks | SDK lệch và drift SDL |
| Deliverables | Hai Windows builds và runbook |
| Acceptance criteria | Cả hai chạy chức năng riêng với API |
| Testing requirements | Windows build, login, lỗi mạng, quyền |
| Completion gate | Windows runtime và API integration đạt |

## V0.8.0 | Testing, Security & Optimization

| Hạng mục | Nội dung |
|---|---|
| Objectives | Tăng độ tin cậy trước staging |
| Scope | CI, E2E, security, accessibility, performance |
| Dependencies | V0.2.0–V0.7.0 |
| Tasks | Coverage, load test, audit dependencies và budget |
| Risks | Coverage giả hoặc benchmark lệch |
| Deliverables | Suite và báo cáo đo đạc |
| Acceptance criteria | Luồng quan trọng đủ bằng chứng và mục tiêu đo được |
| Testing requirements | E2E, stress, phục hồi và scan |
| Completion gate | Không còn blocker release |

## V0.9.0 | Deployment & Release Candidate

| Hạng mục | Nội dung |
|---|---|
| Objectives | Xác nhận bản ứng viên ở staging |
| Scope | TLS, observability, migration và rollback |
| Dependencies | V0.8.0 đạt |
| Tasks | Dựng staging, diễn tập deploy/rollback, RC artifact |
| Risks | Khác biệt môi trường và dữ liệu |
| Deliverables | RC và runbook rollback |
| Acceptance criteria | Smoke staging và recovery đạt |
| Testing requirements | Staging E2E, backup restore và canary |
| Completion gate | Phê duyệt RC |

## V1.0.0 | Production Release

| Hạng mục | Nội dung |
|---|---|
| Objectives | Phát hành có khả năng vận hành |
| Scope | Production được duyệt |
| Dependencies | RC đã ký duyệt, backup và alert |
| Tasks | Release theo checklist, monitor, bàn giao |
| Risks | Sự cố vận hành, payment, data loss |
| Deliverables | Release artifacts, support và changelog |
| Acceptance criteria | SLO và đối soát duy trì trong kỳ theo dõi |
| Testing requirements | Production smoke an toàn và theo dõi |
| Completion gate | Phê duyệt go-live sau smoke và monitoring |

## V0.2.0D

Xem bằng chứng A–D trong [final verification](audits/V0.2.0_FINAL_VERIFICATION.md). V0.3.0 xử lý catalog, SKU, currency và migration giá. Production release vẫn thuộc V1.0.0.

## V0.3.0B

V0.3.0B cung cấp nền tảng SKU và provenance. V0.3.0C thu thập metadata có nguồn, tách biệt khỏi thẩm quyền định giá và mở bán. [Bằng chứng B](audits/V0.3.0B_CATALOG_SKU.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

[Đề xuất V0.4.0](V0.4.0_DESIGN_HANDOFF.md) chỉ là tài liệu bàn giao. [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

A tập trung theme, token, primitive, navigation và QA. B kế tiếp dành cho Home và catalog. C cho nguồn ngoài, D cho giao dịch và tài khoản, E cho admin và QA tổng thể. [Handoff](V0.4.0_DESIGN_HANDOFF.md).

## V0.4.0B

Phạm vi B dừng ở storefront. C dành cho Specials, News và media, chưa triển khai. Theo dõi [hồ sơ storefront](milestones/V0.4.0B.md).

# Kiểm thử baseline

Arch Linux x86_64, kernel 6.18.66-1-lts, Node 20.20.2, npm 10.8.2, Git 2.56.1, Docker 29.10.1, Docker Compose 5.8.1, PostgreSQL 15.20 và Prisma 5.22.0.

| Command hoặc lượt kiểm tra | Exit | Kết quả |
|---|---|---|
| `npm ci` frontend | 0 | 285 packages |
| `npm ci` backend | 0 | 211 packages |
| `npm run lint` frontend | 0 | tsc --noEmit |
| `npm run build` frontend | 0 | Vite 6.4.2, 3059 modules. JS 1092 kB, gzip 322.89 kB, cảnh báo chunk >500 kB |
| `npx --no-install prisma validate` | 0 | Schema hợp lệ |
| `npx --no-install prisma generate` | 0 | Client 5.22.0 |
| `docker exec gamehub-local-db psql -U gamehub -d gamehub -Atc 'show server_version; select count(*) from "Game";'` | 0 | 15.20, 5 rows trên DB local riêng dựng ở lượt chạy trước |
| `npm run dev` backend | đang chạy | Nodemon, GraphQL localhost:4000 |
| `npm run dev -- --host 127.0.0.1 --port 3001 --strictPort` | đang chạy | Vite, storefront và admin HTTP 200 |
| curl POST GraphQL `{ games { id } }` và `{ games { title } }` | 0 | Mỗi request trả 5 records, không lỗi GraphQL |
| Chrome headless DOM storefront | 0 | React render. Catalog ngoài chưa xác minh |
| Chrome headless screenshot | 0 × 33 | 11 routes × 3 viewport. File local ở `/tmp/gamehub-v010a-screens`, tắt DNS ngoài |
| `npm audit --json` frontend | 1 | 14 findings, 1 critical, 8 high, 4 moderate, 1 low |
| `npm audit --json` backend | 1 | 14 findings, 1 critical, 9 high, 4 moderate |
| `dotnet --info` | 127 | BLOCKED. Thiếu SDK, chưa chạy build WPF/WinForms |
| Test suite tự động | — | 0 test cases, chưa thấy runner trong manifests |

Ảnh Chromium dùng 1440×900, 768×1024, 390×844 ở chế độ khách. Product dùng `/product/1`, trang 404 dùng `/route-missing`. Ảnh không chứng minh checkout, auth, API bên thứ ba, contrast, focus hoặc viewport constraints. Thử Windows với từng SDK tương ứng rồi kiểm tra login, lỗi endpoint, grids, quyền kho và phiên token. Lần audit dùng DB local đã có fixture và chỉ chạy lệnh đọc.

Kiểm tra foundation gồm `git diff --exit-code archive/legacy-gamehub HEAD` trước khi sửa, detached worktree khôi phục có SHA đúng và status sạch, validator skill trả 0 cho 24/24 skills, và kiểm tra liên kết cho 46 Markdown files. Không có tài khoản thật hoặc dữ liệu thanh toán dùng trong kiểm tra.

## V0.1.0B

`npm test` chạy Vitest/React Testing Library và Node unit tests. `npm --prefix backend run test:integration` dùng PostgreSQL test thật và API Express/Apollo qua HTTP. `npm run test:e2e` kiểm tra route trên browser từ Vite production build, dùng fixture RAWG. `DT-10` có test nhận diện lỗi Prisma đã biết với điều kiện hẹp. Kết quả hiển thị PASS trong Node runner khi bắt đúng lỗi. Báo cáo tính riêng dòng đó là expected failure nghiệp vụ. [Bằng chứng theo lượt chạy](audits/V0.1.0B_TEST_EVIDENCE.md)

## V0.2.0A

Unit test kiểm tra CLI thiếu secret, bind failure, timeout readiness, shutdown và redaction với injected dependency. HTTP integration dùng PostgreSQL thật để kiểm tra catalog, auth, CORS, privacy, operation gates và health. Frontend documents được kiểm tra với SDL. Playwright route smoke vẫn dùng fixture ngoài. [Bằng chứng](audits/V0.2.0A_BACKEND_ARCHITECTURE.md)

## V0.2.0B

Backend CI cài frontend và chạy thêm `GAMEHUB_LIVE_AUTH=1 npm --prefix frontend run test:e2e` với API sống, PostgreSQL test và browser origin phù hợp. Route visual fixture suite tách riêng. [Evidence](audits/V0.2.0B_AUTHENTICATION_RBAC.md)

## V0.2.0C

DT-10 được thay bằng test thành công cho concurrent cart creation. Backend integration kiểm tra stock contention, stale account, quote, rollback, idempotency và command expiry. `GAMEHUB_LIVE_AUTH=1 npm --prefix frontend run test:e2e` chạy cả auth và commerce trên PostgreSQL thật. [Bằng chứng](audits/V0.2.0C_COMMERCE_INTEGRITY.md)

## V0.2.0D

Chạy benchmark bằng node backend/test/benchmark.js với PostgreSQL test loopback. E2E mobile thay thời điểm hết hạn của fixture order rồi chạy worker thật. [QA evidence](audits/V0.2.0D_SECURITY_HARDENING.md)

## V0.3.0A

Chạy money unit/backend integration, browser live và rehearsal PostgreSQL độc lập theo [bằng chứng](audits/V0.3.0A_DATABASE_CURRENCY.md).

## V0.3.0B

Rehearsal PostgreSQL V0.3.0A → B nằm trong `backend/test/money-upgrade.sh`, kèm fresh, dirty và restore. E2E live chọn hai biến thể trên desktop/mobile. [Bằng chứng](audits/V0.3.0B_CATALOG_SKU.md)

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

## V0.3.0D

Live suite bổ sung catalog.e2e.spec.ts. [Lệnh và kết quả](audits/V0.3.0_FINAL_VERIFICATION.md). [Catalog search](CATALOG_SEARCH.md)

## V0.4.0A

Chạy `npm test`, `npm run build`, `npm run test:e2e`. Chạy metadata-integration trước live suite trong gamehub_test. Xem [quy trình ảnh, zoom, contrast và giới hạn](audits/V0.4.0A_VISUAL_QA.md).

## V0.4.0B

Tách Playwright mô phỏng truy vấn công khai khỏi 14 ca live qua API và gamehub_test. Lệnh và số liệu tại [hồ sơ storefront](milestones/V0.4.0B.md).

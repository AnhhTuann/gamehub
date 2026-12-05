# GameHub Storefront

React, Vite, TypeScript và Apollo. [Runbook root](../docs/DEVELOPMENT.md) mô tả cách chạy API và PostgreSQL. Cấu hình GraphQL và RAWG qua `.env.example` trong thư mục này.

`npm run typecheck`, `npm run lint`, `npm test` và `npm run build` dùng sau `npm ci`. Với Playwright, chạy `npx --no-install playwright install chromium` và `npm run test:e2e` sau build. Các route browser dùng dữ liệu fixture cho API ngoài. [Ma trận nguồn dữ liệu](../docs/FEATURE_MATRIX.md)

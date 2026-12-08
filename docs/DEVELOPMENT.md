# Phát triển GameHub

## Yêu cầu

- Node **22.23.5** theo `.nvmrc`, npm **10.9.11**. Node 22 còn được hỗ trợ theo [lịch Node.js](https://github.com/nodejs/Release#release-schedule). Hai lockfile độc lập dùng `npm ci`.
- Docker đang chạy, plugin Compose hỗ trợ `up --wait`. PostgreSQL **15.20** chạy trong container, không cần cài `psql` trên host.
- Windows dùng Docker Desktop với Linux containers. Chạy các lệnh npm dưới đây trong PowerShell hoặc terminal Linux. WPF cần SDK **8.0.428**, WinForms cần **10.0.404**. Chạy `dotnet` trong thư mục từng dự án để SDK pin có hiệu lực.

## Fresh clone

```text
git clone --branch restoration/v1 https://github.com/AnhhTuann/gamehub.git
cd gamehub
npm run doctor
npm run setup
npm run db:up
npm run db:validate
npm run db:init
npm run db:seed
npm run dev
```

`setup` tạo các file môi trường còn thiếu với secret ngẫu nhiên, cài bằng lockfile khi checksum thay đổi và generate Prisma Client. Nó giữ file môi trường đã tồn tại. Lệnh `db:init` chỉ áp dụng schema cho URL Compose tương ứng, dùng `migrate deploy` với SQL versioned. Nếu Prisma báo thay đổi mất dữ liệu, dừng và xem xét migration. Lệnh `db:seed` thêm một game tổng hợp bằng upsert, chạy lại giữ nguyên bản ghi. `dev` kiểm tra cổng, tình trạng DB và GraphQL catalog trước khi chạy Vite.

Trong terminal khác, chạy `npm run smoke`, `npm run typecheck`, `npm run lint`, `npm run build` và `npm test`. API mặc định ở `http://127.0.0.1:4000/graphql`, web ở `http://127.0.0.1:3001`. Dùng Ctrl+C để dừng web và API, sau đó `npm run db:down` để dừng Compose và giữ named volume. Trên host đã có dịch vụ dùng các cổng mặc định, đặt cổng khác trước khi chạy setup. [Troubleshooting](TROUBLESHOOTING.md)

## Biến môi trường

| Tệp local | Biến | Sử dụng |
|---|---|---|
| `.env` | `GAMEHUB_DB_PASSWORD`, `GAMEHUB_DB_PORT` (55432), `GAMEHUB_DB_NAME` (gamehub_dev) | Compose loopback, đối chiếu URL trước db:init |
| `.env` | `GAMEHUB_WEB_PORT` (3001), `GAMEHUB_API_PORT` (4000) | Cổng của workflow, áp dụng vào env app khi setup tạo file |
| `backend/.env` | `DATABASE_URL`, `JWT_SECRET`, `PORT`, `DEV_ORIGINS` | Runtime backend. Cần JWT ngẫu nhiên tối thiểu 32 ký tự. Đổi secret khiến token cũ hết hiệu lực |
| `frontend/.env` | `VITE_GRAPHQL_URL` | Cấu hình trình duyệt. Mọi biến `VITE_` được xem là công khai |
| Windows process | `GAMEHUB_GRAPHQL_URL` | Endpoint WPF. WinForms vẫn dùng dịch vụ mock |
| Smoke process | `GAMEHUB_GRAPHQL_URL`, `GAMEHUB_REQUIRE_FIXTURE` | Ghi đè endpoint và yêu cầu fixture catalog |

CheapShark gọi endpoint công khai, không cần khóa. RAWG cần khóa phát triển do bạn quản lý nếu muốn kiểm thử catalog ngoài. Gắn khóa RAWG vào Vite làm khóa hiển thị cho người dùng trình duyệt. Việc chuyển RAWG qua backend được theo dõi riêng.

## PostgreSQL test độc lập

Trong **fresh clone riêng**, trước setup, đặt `COMPOSE_PROJECT_NAME=gamehub-test-<id>`, `GAMEHUB_DB_NAME=gamehub_test`, `GAMEHUB_DB_PORT=55433` bằng `export` trên Linux hoặc `$env:TEN_BIEN = 'gia-tri'` trên PowerShell. Giữ các biến đó trong shell khi chạy Compose. Hoàn thành các bước setup, up, init và seed. Từ thư mục `backend`, chạy `npm run test:integration`. Test chạy trên loopback, yêu cầu database tên chính xác `gamehub_test`, dùng dữ liệu tổng hợp. GitHub Actions cấp một PostgreSQL service mới mỗi job. [Chi tiết kiểm thử](TESTING.md)

## Sao lưu và phục hồi local

Dùng shell Bash trên Linux hoặc Windows WSL để giữ định dạng binary của dump. Chạy với đúng Compose project và database. Tạo dump ngoài repo hoặc giữ file `.dump` đã được ignore.

```sh
docker compose exec -T postgres pg_dump -U gamehub -d gamehub_dev -Fc > gamehub-dev.dump
docker compose exec -T postgres pg_restore --list < gamehub-dev.dump
docker compose exec -T postgres createdb -U gamehub gamehub_restore
docker compose exec -T postgres pg_restore -U gamehub --exit-on-error --single-transaction -d gamehub_restore < gamehub-dev.dump
docker compose exec -T postgres psql -U gamehub -d gamehub_restore -c 'SELECT count(*) FROM "Game";'
```

Phục hồi vào database mới, đối chiếu dữ liệu trước khi đổi URL. Giữ dump local vì có thể chứa tài khoản, đơn hàng hoặc thông tin liên hệ. Volume OmniWear cũ thuộc Compose project trước đây và cần quy trình sao lưu riêng khi di chuyển.

### Backend health V0.2.0A

Sau khi chạy dev, gọi `GET /health/live` để kiểm tra HTTP và `GET /health/ready` để kiểm tra DB. Readiness trả 503 nếu kết nối thất bại hoặc truy vấn health vượt một giây. Khi chẩn đoán, đối chiếu header `X-Request-Id` với log `graphql.errors` hoặc `http.error`. SIGINT/SIGTERM drain HTTP rồi disconnect Prisma. Checkout và admin GraphQL tạm khóa theo [contract inventory](GRAPHQL_CONTRACT.md).

Từ V0.2.0B `db:init` dùng `prisma migrate deploy`. Database đã có từ db push cần đánh giá drift và baseline resolution theo [migration runbook](AUTH_SESSION_MIGRATION.md).

## V0.2.0D

Worker local dùng npm --prefix backend run jobs:watch cùng DB đã init. Đặt GAMEHUB_HEARTBEAT_FILE là đường dẫn tuyệt đối dùng chung với API nếu cần kiểm tra commerce health. [Runbook worker](BACKGROUND_JOBS.md)

## V0.3.0C

Cấu hình `RAWG_API_KEY` và `CATALOG_DATABASE_URL` ở backend của operator. Clone và CI không cần key thật. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)

# GitHub Actions

Workflow Development baseline chạy với push và PR vào `restoration/v1` hoặc `main`. Quyền job là `contents: read`, các lượt chạy cùng ref được hủy khi có commit mới. Không có bước deploy hoặc merge.

| Job | Kiểm tra |
|---|---|
| Frontend (Ubuntu 24.04) | Lockfile, TypeScript, ESLint, Prettier phạm vi test, Vitest/React Testing Library, build Vite, Playwright Chromium bằng fixture |
| Backend | Lockfile, ESLint và Prettier, PostgreSQL service tạm, Prisma validate/generate, schema và seed chạy hai lần, Node test runner và HTTP smoke |
| Windows | Một job mỗi project trên Windows. SDK pin riêng, NuGet restore, Release build, kiểm tra advisory và lưu MSBuild binlog |

Job backend sinh JWT tạm và mask giá trị trong log. PostgreSQL service chỉ phục vụ job CI cô lập. Playwright chặn mạng ngoài và cấp fixture cho RAWG. Kiểm thử browser chứng minh route và trạng thái UI có thể render. Kết nối API và PostgreSQL được chứng minh ở job backend. Hai job Windows đo biên dịch và analyzer, với GUI và contract runtime còn phải xác minh.

Dùng `gh run list --branch restoration/v1` rồi `gh run view RUN_ID --json headSha,status,conclusion,jobs,url` để đối chiếu đúng SHA. Khi job lỗi, tải log bằng `gh run view RUN_ID --log-failed`.

V0.2.0C dùng `prisma migrate deploy` cho database test mới. Job backend chạy browser auth/commerce với database thật. Kịch bản dirty/clean upgrade và backup/restore được kiểm thử trên Compose project riêng. [Evidence](audits/V0.2.0C_COMMERCE_INTEGRITY.md)

## V0.2.0D

Pin action theo commit, audit ngưỡng High, scan chữ ký credential dòng thay đổi và Prisma migration diff. Backend job chạy security tests, maintenance và live mobile expiry. Trace live nằm trong job.

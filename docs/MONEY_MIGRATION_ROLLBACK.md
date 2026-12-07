# Cutover và recovery

1. Lập preflight và snapshot stock/deadline/key. Backup rồi restore vào DB riêng để đối chiếu ID, hash nguyên dòng, AuthSession và trigger.
2. Tạm ngừng commerce writes và worker. Chờ transaction hiện tại hoàn tất. Expansion và backfill chạy trong một transaction migration. Các cột Float giữ nguyên và mã legacy vẫn null.
3. Chạy drift check, preflight, đọc legacy và thử replay. So sánh stock khả dụng và deadline. Khởi động worker trước, drain backlog, kiểm tra heartbeat và release đúng một lần.
4. Đưa API/browser mới vào sử dụng. Quote money-v2 giữ dạng hash 64 ký tự. Giỏ đã xác minh nhận PRICE_CHANGED khi gửi quote cũ chưa tạo đơn. Replay đơn đã tồn tại kiểm tra fingerprint cũ trước quota và currency checks.
5. Nếu apply fail, đối chiếu rollback và Prisma migration state trước khi resolve. Nếu rollback app về V0.2.0, giữ checkout khóa vì app cũ chưa chặn unknown currency. Worker có thể tiếp tục chạy manual expiry không mở checkout.
6. Nếu có giao dịch mới, giữ DB hiện tại và forward recovery. Chỉ chuyển sang backup trước cutover khi đã bảo toàn dữ liệu sau watermark. Xác minh session rotation và tồn kho trước khi chuyển endpoint.

`bash backend/test/money-upgrade.sh` yêu cầu loopback gamehub_test và tạo hai DB mới gamehub_test_money / gamehub_test_money_restore. Đặt GAMEHUB_MONEY_TEST_CONTAINER nếu chạy PostgreSQL tools trong container. Script dump V0.2.0, apply A, so snapshot cột cũ, restore backup và apply lại. Chạy lại migrate deploy exit 0. API restart giữ replay. Cancel hai lượt chỉ release một lần. Worker restart release 0 sau lượt đã dọn. Không reset DB có sẵn.

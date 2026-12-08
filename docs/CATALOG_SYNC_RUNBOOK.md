# Runbook đồng bộ

`npm --prefix backend run catalog -- sync --limit 10 --stage` ưu tiên source ID chưa quan sát hoặc cũ nhất. `--page` dùng cho cửa sổ bounded. Kiểm tra candidate trước `review --apply`. Khi process bị ngắt, dùng `catalog -- resume --run-id RUN_ID --stage` sau khi lease hết nếu process không đóng được. Cursor và scope ID đã commit giúp tránh fetch lại phần đã stage.

Quota phút/ngày/tháng theo UTC và tổng request theo run được ghi trước outbound attempt. Mọi retry đều tính quota. HTTP 429 tạo cooldown persistent cho RAWG. Worker thương mại vẫn dùng heartbeat độc lập. Không có scheduler tự bật trong milestone.

# V0.3.0D | Cursor catalog

first mặc định 20, phạm vi 1–50. RELEVANCE không có từ khóa dùng NEWEST theo createdAt, không dùng ngày nhập làm ngày phát hành. TITLE_ASC/DESC dùng nhãn chuẩn hóa. RATING_DESC dùng rating lưu trữ. RELEASE_DATE_ASC/DESC dùng ngày ISO hợp lệ. PRICE_ASC/DESC dùng giá thấp nhất khớp trong một currency. Mọi mode NULLS LAST và Game.id tăng dần. Không có giá xác minh thì không tham gia sort giá.

Cursor base64url canonical tối đa 512 ký tự chứa [1, sort, SHA-256 của từ khóa chuẩn hóa và điều kiện, MD5 của khóa sort dạng JSON array, Game ID]. Digest kiểm tra tính nhất quán, không xác thực người gửi. SQL tìm lại anchor trong đúng tập đã lọc, đối chiếu digest và so sánh trực tiếp kiểu khóa trong DB. Giữ anchor khi select rồi kiểm tra và bỏ dòng đó. Lấy dư một dòng phát hiện trang sau. Không offset, không parse giá thành Number. Truy vấn kế tiếp vẫn có thể cần tính lại toàn bộ rank.

Cursor UUID cũ, sai mode, sai fingerprint, mất anchor hoặc thay đổi giá trị khóa bị BAD_USER_INPUT. Quay lại trang đầu. Thay đổi first hợp lệ. Không khóa snapshot qua nhiều HTTP request. Khi bản ghi khác chuyển qua ranh giới trang có thể lặp hoặc thiếu, cần refresh. orderHistory dùng hợp đồng cũ độc lập.

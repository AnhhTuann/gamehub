# Provenance và quyền cập nhật

`MetadataRun` giữ mode, scope, danh sách ID, cursor, lease và tổng request. `MetadataCandidate` chứa payload normalize, tham chiếu, hash, thời điểm quan sát và quyết định review. `MetadataObservation` giữ bản quan sát mới nhất đã được apply theo source ID. Raw response và credential không được lưu.

`ExternalIdentifier` và `Game.rawgId` xác định identity. Hai association khác nhau được quarantine kèm Game IDs để review. Title và release date không được dùng làm khóa merge. Genre dùng RAWG ID hiện có nếu có chứng cứ. Credits và platform mới dùng định danh theo namespace RAWG. Store được giữ trong observation cho review, tách khỏi DistributionStore dùng để bán SKU.

Apply khởi tạo title, description, release date và rating cho Game mới. Với Game hiện hữu, apply giữ nội dung đã có và cập nhật observation hoặc bổ sung quan hệ. Provider trả trường rỗng hoặc 404 sẽ không xóa dữ liệu. Quan sát cũ hơn không ghi đè quan sát mới hơn.

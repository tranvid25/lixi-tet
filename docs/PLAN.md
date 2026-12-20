# Kế hoạch "Xin xăm cả nhà"

Cập nhật: 2026-12-20

## 1. Yêu cầu và tình trạng

"Đã test" = bấm trên giao diện thật ở máy, mỗi người một trình duyệt riêng, BE chạy với D1 cục bộ.

| # | Yêu cầu | Tình trạng |
|---|---|---|
| 1 | Chủ phòng đặt tên phòng, có link và mã ngắn | Đã test |
| 2 | Bấm link / nhập mã, nhập tên, chọn con giáp, cả phòng thấy; không đăng ký | Đã test, kể cả trùng tên và vào muộn |
| 3 | Lắc ống xăm: tên quẻ, lời phán, Tiền/Tình/Sức khỏe, lời khuyên; không rút lại được | Bấm để rút: đạt. Lắc điện thoại: còn lỗi |
| 4 | Chủ phòng lật cùng lúc | Đã test, kể cả lật khi thiếu người và rút bù |
| 5 | 5 câu bình chọn ẩn danh, người thắng nhận danh hiệu | Đã test |
| 6 | Lì xì chủ xị: STK/QR, ghi ai góp, tổng quỹ, chọn người nhận, chia bao chẵn nghìn, bốc, bảng ai nhận bao nhiêu; người góp không bốc | Đã test |
| 7 | Lì xì vui: lời chúc, thử thách, quyền đẩy; hoặc bỏ qua lì xì | Đã test |
| 8 | Thiệp dọc: tên phòng, quẻ, danh hiệu, bao to nhất; lưu hình, copy chữ | Đã test 1, 4, 30 người; đủ danh hiệu. Tên phòng dài còn bị cắt |

## 2. Việc còn lại

### Bước 1: Gemini sửa 3 lỗi còn lại (chi tiết ở `STATUS.md`)

- Lắc điện thoại.
- Tên phòng dài bị cắt trên thiệp.
- Người vào sau không được chọn sẵn làm người nhận lì xì.

### Bước 2: Deploy lên Cloudflare

Chủ dự án đăng nhập Cloudflare, rồi làm theo `backend/README.md`. Kết quả là một link gửi vào group, không cần tài khoản Claude.

### Bước 3: Thử trên điện thoại thật

iPhone và Android, mạng 4G và Wi-Fi: vào bằng link, lắc quẻ, tải ảnh QR, lưu thiệp, copy, chia sẻ, khoá màn hình rồi mở lại.

### Bước 4: Chơi thử cả nhà

Đọc lại câu chữ trong `backend/src/content.js`, câu nào nhạt thì sửa.

### Để sau

Chủ đề sinh nhật, tất niên, họp lớp; tên miền riêng.

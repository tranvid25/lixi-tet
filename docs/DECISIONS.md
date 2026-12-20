# Quyết định

## Kỹ thuật

| Mục | Chọn | Lý do |
|---|---|---|
| Ngôn ngữ BE | JavaScript (ESM) | Chủ dự án chọn |
| Chạy trên | Cloudflare Workers | Chủ dự án chọn Cloudflare |
| Database | D1, mỗi phòng một dòng JSON, ảnh QR ở cột riêng | Chủ dự án chọn |
| Realtime | WebSocket qua một Durable Object cho mỗi phòng, chỉ đẩy `version` | Durable Object cũng xếp hàng các thao tác, hai người không bốc trùng bao |
| Web FE | Workers Static Assets từ `frontend/dist` | Một link cho cả web và API |
| Dọn dữ liệu | Cron mỗi ngày xoá phòng quá 7 ngày | Phòng có chứa số tài khoản |
| Port khi dev | `8787` | Không đụng Vite (5173) |
| Test | `node:test` + `wrangler` chạy cục bộ | Thử đúng Worker + D1 |
| CORS | `Access-Control-Allow-Origin: *` | Xác thực bằng Bearer token, không dùng cookie |

## Đặt tên

- Field JSON: `camelCase`, tiếng Anh. Nội dung hiển thị: tiếng Việt.
- URL: chữ thường, gạch nối (`open-remaining`).
- Mã lỗi: `UPPER_SNAKE_CASE`.
- ID: `p_xxxxxxxx` (người), `q07` (quẻ), `v01` (câu vote), `b1` (bao).
- Mã phòng: 6 ký tự, bỏ các ký tự dễ nhầm (0, O, 1, I, L).
- Tiền: số nguyên VND, không dùng số thực.

## Sản phẩm (BE chọn chỗ đề bài chưa nói)

1. Người rút thấy quẻ của mình ngay; người khác chỉ thấy sau khi lật.
2. Chủ phòng được lật dù còn người chưa rút (`force`).
3. Tổng quỹ và danh sách người góp cả phòng thấy; số tiền từng người chỉ chủ phòng (và chính người đó) thấy.
4. Số bao = số người nhận × số bao mỗi người (1-5).
5. Hoà phiếu thì đồng danh hiệu.
6. Mỗi phòng tối đa 30 người, quẻ trong một phòng không trùng nhau.
7. Kho nội dung: 36 quẻ, 30 câu vote, 20 lời chúc, 20 thử thách (`backend/src/content.js`).

## Giới hạn đã biết

- Mất `token` (xoá trình duyệt, đổi máy) thì phải vào lại bằng tên khác. Chủ phòng mất token thì phải tạo phòng mới.
- Ai có link đều vào được và thấy thông tin nhận tiền của chủ phòng. Chỉ gửi link vào group tin cậy.
- Chưa giới hạn tốc độ tạo phòng; nếu bị spam thì bật Rate Limiting của Cloudflare.
- Ảnh QR được tải lại mỗi lần phòng đổi, nên FE cần nén nhỏ.
- App không kiểm tra được ai đã chuyển tiền thật; chủ phòng tự xác nhận.

## Công cụ / skill

| Skill | Tình trạng |
|---|---|
| [ponytail](https://github.com/DietrichGebert/ponytail) | Áp dụng luật của nó (tóm tắt trong `AGENTS.md`), không cài plugin |
| [graphify](https://github.com/Graphify-Labs/graphify) | Chưa cài: nó thêm hook vào Claude Code, mà BE mới có 3 file nguồn |
| [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Skill giao diện, thuộc phần FE |

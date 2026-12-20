# Luật làm việc chung: "Xin xăm cả nhà"

Web chơi quẻ Tết và lì xì, responsive (ưu tiên điện thoại). Hai agent làm song song trong cùng thư mục này.

## Ai làm gì

| Bên | Agent | Được sửa | Không được đụng |
|---|---|---|---|
| Backend | Claude | `/backend`, `/docs`, `AGENTS.md`, `CLAUDE.md` | `/frontend` |
| Frontend | Gemini | `/frontend`, mục "FE cần BE" trong `docs/STATUS.md` | mọi thứ còn lại |

File ở thư mục gốc (ví dụ `package.json` chung) thì không tạo khi chưa hỏi chủ dự án.

## Cách phối hợp

- `docs/API_CONTRACT.md` là nguồn sự thật. Code hai bên phải khớp nó.
- Đổi contract: BE sửa file, tăng phiên bản, ghi vào `STATUS.md`. FE cần đổi thì ghi yêu cầu, không tự sửa.
- Đọc `docs/STATUS.md` trước khi bắt đầu; cập nhật mục của mình khi xong một việc.
- Quy ước tên và port: xem `docs/DECISIONS.md`.
- FE không chờ BE: cứ mock đúng theo contract.
- BE: Cloudflare Workers + D1 (`backend/README.md`). Chạy `npm test` trong `backend` sau khi sửa.

## Viết code (theo ponytail)

1. Việc này có cần không? Không ai yêu cầu thì không làm.
2. Đã có trong dự án thì dùng lại.
3. Ưu tiên thư viện chuẩn / tính năng nền tảng, rồi mới tới dependency đã cài. Không thêm dependency cho vài dòng code.
4. Viết lượng code nhỏ nhất mà vẫn đủ. Không trừu tượng hoá "để sau này".
5. Sửa bug ở gốc, sau khi đã tìm hết chỗ gọi.
6. Chỗ có logic (tiền, ngẫu nhiên, phân quyền) phải có test.
7. Không bao giờ cắt: kiểm tra đầu vào, bảo mật, chống mất dữ liệu, accessibility, và điều chủ dự án đã yêu cầu.

## An toàn

- App không giữ và không chuyển tiền, chỉ ghi và hiển thị.
- Không log, không commit số tài khoản, ảnh QR, token, hay file database.
- Server quyết định quẻ, bao lì xì và quyền xem; FE không tự sinh ngẫu nhiên các thứ này.

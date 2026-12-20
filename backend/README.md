# Backend "Xin xăm cả nhà"

Cloudflare Workers + D1 + Durable Objects. API: [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

## Chạy ở máy

```sh
cd backend
npm install
npm run dev     # build web rồi chạy ở http://localhost:8787 (API ở /api)
npm test
```

Cần `npm install` trong `frontend` một lần.

Thử nhiều người trên một máy: các tab cùng trình duyệt dùng chung một người chơi, nên mở thêm cửa sổ ẩn danh hoặc trình duyệt khác.
Thử bằng điện thoại cùng Wi-Fi: `npm run dev -- --ip 0.0.0.0`, rồi mở `http://<IP máy tính>:8787`.

## Deploy lần đầu

1. `npx wrangler login` (mở trình duyệt, đăng nhập Cloudflare).
2. `npx wrangler d1 create xinxam`, rồi dán `database_id` vào `wrangler.jsonc`.
3. `npm run deploy` trong `backend` (tự build web). Link có dạng `https://xin-xam-ca-nha.<tài-khoản>.workers.dev`.

Những lần sau chỉ cần bước 3.

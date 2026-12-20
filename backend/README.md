# Backend "Xin xăm cả nhà"

Cloudflare Workers + D1 + Durable Objects. API: [`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

## Chạy ở máy

```sh
cd backend
npm install
npm run dev     # API ở http://localhost:8787/api
npm test
```

Cần `npm install` trong `frontend` một lần.

Thử nhiều người trên một máy: các tab cùng trình duyệt dùng chung một người chơi, nên mở thêm cửa sổ ẩn danh hoặc trình duyệt khác.
Giao diện chạy riêng: `cd frontend && npm run dev`, rồi mở `http://localhost:5173`.
Nếu tạo phòng báo lỗi máy chủ (database cục bộ còn trống): `npx wrangler d1 migrations apply lixi-tet --local`.

## Deploy

Backend và frontend là hai Worker riêng; `.github/workflows/deploy.yml` deploy cả hai khi push lên `main`.
Deploy tay backend: `npx wrangler login`, rồi `npm run deploy` trong `backend`. Database D1 là `lixi-tet` (đã khai trong `wrangler.jsonc`).

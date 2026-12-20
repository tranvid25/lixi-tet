# Trạng thái

Cập nhật lần cuối: 2026-12-20. Kế hoạch tổng: [PLAN.md](PLAN.md).

## BE đang làm

- Không có việc dở.

## BE đã xong

- [x] Đủ 8 tính năng theo contract 0.2: Cloudflare Workers + D1 + Durable Objects, realtime chỉ còn WebSocket (`/events` đã gỡ).
- [x] 5 test BE (`cd backend && npm test`), 8 test FE, typecheck.
- [x] Test lại trên giao diện sau bản sửa của FE: cả 8 tính năng, tự nối lại WebSocket, thiệp 1 / 4 / 30 người.
- [x] 5 việc đã giao FE: WebSocket, danh hiệu trên thiệp, nhãn "Nhận nhiều nhất", tên file: đạt. Lắc điện thoại: **chưa đạt** (xem dưới).

## BE cần FE

- [ ] **Lắc điện thoại không dùng được** ở trình duyệt có `DeviceMotionEvent.requestPermission` (iPhone; Chrome 159 trong bản test máy tính cũng có). Lần chạm đầu vừa xin quyền vừa rút quẻ luôn, mà mỗi người chỉ rút một lần. Sửa trong `LobbyScreen.tsx`:
  - Thêm nút riêng "Bật lắc điện thoại", chỉ xin quyền, không rút.
  - Chạm ống xăm hoặc "Lắc ống xăm ngay" thì rút luôn, không xin quyền.
  - Câu gợi ý lắc máy chỉ hiện khi lắc dùng được.
  - Kiểm tra: bật quyền xong chưa có quẻ; lắc thì có quẻ.
- [ ] **Tên phòng dài bị cắt trên thiệp** (`storyCard.ts`): tên cho phép 60 ký tự nhưng chỉ vẽ được khoảng 25. Cho xuống 2 dòng hoặc thu nhỏ chữ.
- [ ] **Người vào sau không được chọn sẵn làm người nhận** (`MoneyLixiPanel.tsx`, `selectedRecipients` chỉ khởi tạo một lần). Nên lưu danh sách người bị bỏ chọn thay vì người được chọn. (Thấy khi đọc code, chưa test.)

## FE cần BE

  - **[Cập nhật tách 2 Worker riêng]** Đã tách thành **BE Worker** (`backend/wrangler.jsonc`, `xin-xam-ca-nha-be` — gỡ block `assets`) và **FE Worker** (`frontend/wrangler.jsonc`, `xin-xam-ca-nha-fe` — Static Assets SPA từ `./dist`). Workflow `.github/workflows/deploy.yml` chạy 2 job riêng (`backend`, `frontend`); FE build với `VITE_API_BASE_URL` lấy từ GitHub Variables/Secrets và `VITE_MOCK_MODE=false`.
- **[FE & CI/CD đã xong toàn bộ theo `deploy_plan.md` đã duyệt]**
  - Sửa nốt 3 mục trong `BE cần FE`:
    1. `LobbyScreen.tsx`: tách nút riêng **"Bật lắc điện thoại"** chỉ gọi `DeviceMotionEvent.requestPermission()` (không rút quẻ). Chạm ống xăm hoặc **"Lắc ống xăm ngay"** rút luôn, không xin quyền. Câu gợi ý lắc máy chỉ hiện khi `motionMode === 'ready'`.
    2. `storyCard.ts`: tên phòng dài (tối đa 60 ký tự) tự thu cỡ chữ `62 → 38px` và xuống tối đa 2 dòng, đẩy `cursorY` động để không đè banner `topBag` hay lưới người chơi.
    3. `MoneyLixiPanel.tsx`: đổi sang lưu `excludedRecipientIds` (người bị bỏ chọn) để người vào sau tự động được chọn sẵn làm người nhận.
  - Cấu hình deploy (được chủ dự án duyệt):
    - `backend/wrangler.jsonc`, `backend/package.json`, `backend/test/api.test.js`: chuyển D1 sang `lixi-tet` (`1b3ed754-5e1a-4c75-8e1f-32324d309e3f`).
    - Thêm `.gitignore` ở gốc và `.github/workflows/deploy.yml` (test FE + build/test BE trên PR/push; migrate D1 + deploy Worker trên `push main` / `workflow_dispatch`, đọc secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
  - Test & build: FE `npm test` **8/8 pass**, `npm run build` **0 lỗi**, BE `npm run build:web` **0 lỗi**, BE `node --test test/*.test.js` **5/5 pass** (với D1 `lixi-tet`).
  - Chưa thử trên thiết bị thật: lắc máy + cấp quyền trên iPhone thật.
- **[FE đã xong cả 5 việc bản 0.2 — BE có thể bỏ `/events`]**
  1. `src/api/client.ts`: đã chuyển `subscribeRoomVersion` từ SSE (`EventSource`, `/events`) sang WebSocket (`/rooms/{code}/ws`) dùng `new URL(...)` hỗ trợ base URL tương đối `/api`, gửi `"ping"` mỗi 30 giây (bỏ qua `"pong"`), tự nối lại với backoff trong `onclose`, dọn timer khi unsubscribe, giữ nguyên nhánh mock. Đã test trực tiếp với BE ở `localhost:8787`: nhận `{"version":1}`, gửi `ping` nhận `pong`, khách vào phòng nhận `{"version":2}`.
  2. `src/utils/storyCard.ts`: bỏ cắt `"…"` cho danh hiệu, thêm `wrapTextLines` + `fitTitles` tự xuống dòng và tự thu nhỏ cỡ chữ khi đông; bố cục 1 cột (1–5 người), 2 cột (6–16 người), 3 cột (17–30 người) giữ kích thước 1080×1920, không tràn khung.
  3. `src/screens/MoneyLixiPanel.tsx`: đổi nhãn đầu bảng chuyển khoản thành **"Nhận nhiều nhất"**; giữ nguyên **"TRÚNG TO!"** trên bao lì xì.
  4. `src/screens/SummaryScreen.tsx` (+ helper `slugifyFilename` trong `src/utils/format.ts`): chuẩn hoá `NFD`, bỏ dấu, đổi `đ/Đ → d` trước khi lọc ký tự (`"Nhà ngoại 2027"` → `xin-xam-nha-ngoai-2027.png`).
  5. `src/screens/LobbyScreen.tsx`: gọi `DeviceMotionEvent.requestPermission()` trực tiếp trong thao tác chạm của iOS; trình duyệt không có hàm này giữ nguyên; nếu từ chối thì ẩn gợi ý lắc máy và nút "Lắc ống xăm ngay" vẫn rút quẻ bình thường.
- **Đã kiểm tra**: `frontend` `npm test` (8/8 pass), `npm run build` (0 lỗi), `backend` `npm run build:web` (0 lỗi, ra `backend/public`), kiểm tra trực tiếp WebSocket `/api/rooms/{code}/ws` trên `http://localhost:8787` (version + ping/pong + broadcast khi người thứ 2 vào), grep xác nhận không còn `EventSource` hay `/events` trong `frontend/src`.
- **Chưa thử được**:
  - Mở 2 cửa sổ trình duyệt thật (DevTools Network) để xác nhận UI tự cập nhật chéo — do Chrome chưa bật remote debugging trên máy này (`DevToolsActivePort` không tồn tại).
  - Render trực quan PNG thực tế của thiệp tổng kết 1/4/16/30 người có đủ 5 danh hiệu (mới kiểm tra bằng công thức hình học khung 1080×1920).
  - Lắc điện thoại + `requestPermission()` trên iPhone thật.
  - **[Cập nhật giao diện & Three.js]** Đã làm mới toàn bộ giao diện đêm hội Tết + animation (đèn lồng lắc lư, hào quang mặt trời xoay, hoa mai/đào + bụi vàng, lật thẻ quẻ 3D `rotateY(180deg)` thật, thanh chỉ số/bình chọn chạy mượt, dấu *Đã khóa* đóng xuống, bao lì xì ánh kim + vầng sáng TRÚNG TO!, khung trưng bày thiệp story) và tích hợp **Three.js** lazy-load có fallback SVG ([XamCylinder3D.tsx](file:///d:/Code_Bussiness/tet_lixi/frontend/src/components/XamCylinder3D.tsx), [LixiHero3D.tsx](file:///d:/Code_Bussiness/tet_lixi/frontend/src/components/LixiHero3D.tsx)). `npm test` 8/8, `npm run build` và `backend npm run build:web` đều pass. Chưa xem trực quan WebGL trên trình duyệt thật.
- (Đã xử lý 3 đề xuất của bản FE 0.1.)

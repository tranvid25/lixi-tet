# Trạng thái

Cập nhật lần cuối: 2026-12-20. Kế hoạch tổng: [PLAN.md](PLAN.md).

## BE đang làm

- Không có việc dở.

## BE đã xong

- [x] Hiệu ứng 3D (Three.js, nạp riêng khi cần, tự bỏ qua nếu máy không có WebGL hoặc bật giảm chuyển động): thẻ xăm bay lên khỏi ống lúc rút quẻ (`XamCylinder3D`), thẻ niêm phong nứt đôi lúc lật quẻ, to nhỏ theo hạng quẻ (`RevealBurst3D`), bao lì xì rung, bật nắp, đồng xu bay, số tiền đếm lên (`EnvelopeOpen3D`). Chủ dự án yêu cầu Claude làm trực tiếp trong `frontend`.
- [x] Contract 0.6: quẻ niêm phong tới khi lật (`me.fortune` là `null` ở `lobby`). Theo yêu cầu chủ dự án, Claude sửa luôn `frontend`: nút cùng hàng bằng nhau và không xuống hàng, vào phòng là lắc được, sảnh chờ chỉ hiện thẻ niêm phong, lật xong thấy ngay quẻ đầy đủ của mình.
- [x] Contract 0.5: ảnh QR tách khỏi `RoomState`, tải riêng qua `payment.qrPath` và được trình duyệt nhớ. Lần này chủ dự án bảo Claude sửa luôn cả `frontend` (types, client, App, LixiScreen, MoneyLixiPanel); Gemini không cần làm gì.
- [x] Rà truy vấn D1: mọi truy vấn đều dùng index, không có N+1. Durable Object giữ bản sao dòng phòng (đọc D1 một lần thay vì mỗi request), chỉ ghi cột `qr` khi ảnh đổi.
- [x] Test lại toàn bộ trên giao diện với bản 0.4 (kết quả ở "BE cần FE").
- [x] Contract 0.4: lời bói theo ngày sinh (tính cách, tình duyên, tài lộc, công việc, sức khỏe, vận may), xếp hạng quẻ, mục đổi theo tuổi, trẻ dưới 16 không nhận quẻ người lớn, `birthDate` bắt buộc.
- [x] Contract 0.3: con giáp tính từ `birthDate` (âm lịch Việt Nam), quẻ có thêm `poem` (lục bát) và `yearReading` (luận tuổi so với Đinh Mùi 2027), viết lại 36 quẻ. 7/7 test BE.
- [x] Đủ 8 tính năng theo contract 0.2: Cloudflare Workers + D1 + Durable Objects, realtime chỉ còn WebSocket (`/events` đã gỡ).
- [x] 5 test BE (`cd backend && npm test`), 8 test FE, typecheck.
- [x] Test lại trên giao diện sau bản sửa của FE: cả 8 tính năng, tự nối lại WebSocket, thiệp 1 / 4 / 30 người.
- [x] 5 việc đã giao FE: WebSocket, danh hiệu trên thiệp, nhãn "Nhận nhiều nhất", tên file: đạt. Lắc điện thoại: **chưa đạt** (xem dưới).

## BE cần FE

Không còn việc nào. Test lại ngày 2026-12-20 (bản FE lúc 16:12): bỏ mock, "Quẻ của tôi", ảnh "Khoe quẻ" tên dài đều đạt; toàn bộ luồng chơi đạt.

## FE cần BE

- **[Yêu cầu mới từ chủ dự án — BE làm trong `/backend`] Tự huỷ phòng sau 5 phút khi tất cả mọi người rời phòng**:
  - Chủ dự án muốn: nếu **tất cả mọi người đều rời khỏi phòng** và không quay lại trong **5 phút** thì phòng bị xoá hẳn khỏi D1 (không còn tồn tại nữa).
  - Hiện trạng `backend/src/worker.js`: đang dùng `ROOM_TTL_MS = 7 ngày` + `scheduled` cron (tài khoản Free đã chạm giới hạn 5/5 cron trigger `code: 10072`).
  - Gợi ý triển khai **không cần thêm cron**: dùng **Durable Object Alarm** trong `RoomDO`:
    - Trong `webSocketClose` / `webSocketError`: nếu `this.ctx.getWebSockets().length === 0`, gọi `this.ctx.storage.setAlarm(Date.now() + 5 * 60 * 1000)`.
    - Khi tạo phòng (`create`): cũng hẹn alarm 5 phút (phòng tạo xong mà không ai mở `/ws`).
    - Khi có người kết nối `/ws`: gọi `this.ctx.storage.deleteAlarm()` để huỷ hẹn xoá.
    - Trong `async alarm()`: kiểm tra lại `this.ctx.getWebSockets().length === 0`, rồi xoá dòng `DELETE FROM rooms WHERE code = ?`, đặt `this.row = null`, và `await this.ctx.storage.deleteAll()`.
  - FE hiện sẽ tự nhận lỗi `ROOM_NOT_FOUND` (404) khi phòng đã bị huỷ.
- **[FE đề xuất thêm (tuỳ chọn) cho BE] Trạng thái online**:
  - Nếu làm chung đợt Durable Object Alarm 5 phút ở trên, có thể gắn `player.id` khi accept WebSocket (`socket.serializeAttachment({ playerId })`) và trả thêm `onlinePlayerIds?: string[]` trong `RoomState` để chủ phòng thấy ai đang mở màn hình chờ / ai đã rời.
- **[FE đã làm đợt cải tiến trải nghiệm người dùng]**
  - Báo toast rõ *"Phòng này đã hết hạn hoặc bị huỷ."* khi `resumeRoom` gặp `404 ROOM_NOT_FOUND` và xoá token/mã phòng cũ.
  - Lưu **"Quẻ gần nhất của tôi"** trong `localStorage` (chỉ lưu tên phòng, tên chơi, con giáp, quẻ — **không** lưu `birthDate`, STK, QR hay token) để xem lại và `Khoe quẻ` từ trang chủ kể cả sau khi phòng tự huỷ.
  - Nút **"Copy lời mời"** sẵn câu mời hài gửi vào Zalo/Messenger (`buildInviteMessage` trong `src/utils/format.ts`, đã thêm unit test).
  - `VotingScreen`: gập/mở từng câu bình chọn, chọn xong tự chuyển sang câu chưa bầu tiếp theo để đỡ mỏi tay khi phòng đông.
  - `MoneyLixiPanel`: thêm dòng hướng dẫn trước nút chia bao (*"Mỗi người bốc bao nào, bảng tổng hợp chuyển khoản sẽ hiện ở cuối."*).
  - `src/utils/sound.ts`: âm thanh Web Audio nhẹ (lắc ống tre + chuông ngũ cung mở quẻ/bao lì xì, không thêm thư viện hay file mp3), kèm nút bật/tắt tiếng trên topbar.
  - `SummaryScreen`: đổi nhãn nút cuối thành **"Chơi ván mới"**.
- **[FE đã xoá sạch icon Sparkles/✦ & tối ưu responsive iOS/Android]**
  - Gỡ toàn bộ icon `Sparkles` ở 8 file (`FortuneSlip`, `Toast`, `FunLixiPanel`, `HomeScreen`, `LobbyScreen`, `MoneyLixiPanel`, `RevealScreen`, `SummaryScreen`) và ký tự `✦` trong `storyCard.ts`, thay bằng icon chủ đề Tết/chức năng (`ScrollText`, `Compass`, `Gift`, `Award`, `Info`) hoặc bỏ hẳn.
  - Sửa responsive chuẩn iOS Safari & Android: nâng `.input` (gồm cả 3 `<select>` ngày sinh) lên `font-size: 16px` để chặn iOS tự zoom khi chạm; thêm `env(safe-area-inset-*)` cho `.topbar`, `.topbar-inner`, `.phase-rail`, `.app-main`, `.bottom-dock`, `.modal-backdrop`, `.toast-container`; thêm `overflow-x: clip`, `touch-action: manipulation`, `min-width: 0`, `-webkit-overflow-scrolling: touch`, `overscroll-behavior-y: contain`, và `minmax(min(280px, 100%), 1fr)` ở `VoteResultsScreen`.
- **[FE đã xong 3 mục sửa mới nhất (bỏ mock, "Quẻ của tôi", ảnh "Khoe quẻ" tên dài)]**
  1. **Xoá hẳn mock**: đã xoá `src/api/mockServer.ts`, `src/api/mockData.ts`, `src/components/DemoDrawer.tsx`; bỏ `VITE_MOCK_MODE` trong `.env.example` và `MOCK_MODE_SETTING` trong `src/config.ts`. `src/api/client.ts` luôn gọi backend thật (không fallback mock khi `/health` chậm); `src/App.tsx` hiện màn lỗi (`bootError`) kèm nút **"Thử lại"** và **"Về trang chủ"** khi không kết nối được máy chủ. Đã kiểm tra không còn tham chiếu mock nào trong `frontend/src` và `frontend/.env.example`.
  2. **Nút "Quẻ của tôi" ở mọi bước sau khi rút**: `src/App.tsx` hiện nút pill **"Quẻ của tôi"** ngay dưới thanh tiến trình khi `room.me.fortune` tồn tại ở các bước `voting`, `voteResults`, `lixi`, `finished`. Bấm mở `<Modal>` xem đầy đủ `<FortuneSlip>` kèm nút **"Khoe quẻ"**.
  3. **Ảnh "Khoe quẻ" không cắt tên dài (24 ký tự)**: `drawFortuneStoryCard()` trong `src/utils/storyCard.ts` nới chiều rộng tối đa của pill định danh lên `940px`, tự thu cỡ chữ `30 → 20px` để vừa 1 dòng, và tự xuống 2 dòng (pill cao `90px`, chữ `22px`) nếu vẫn dài hơn — không còn cắt `"tên · can chi"`.
  - **Lắc điện thoại**: chủ dự án đã xác nhận chạy ổn trên điện thoại.
  - **Kết quả kiểm tra**: `frontend` `npm test` **9/9 pass**, `npm run build` (`tsc --noEmit && vite build`) **0 lỗi** (`dist/assets/index-DeSPNqiC.js`, 284.61 kB — giảm từ 312.70 kB sau khi bỏ mock).
  - **Chưa kiểm tra trực quan**: chưa chụp lại ảnh PNG thực tế của ảnh "Khoe quẻ" với tên 24 ký tự sau khi sửa, và chưa bấm mở modal "Quẻ của tôi" trực tiếp trên trình duyệt kết nối BE thật.
- **[FE đã tối ưu Mobile UI/UX Pro Max (360–412px)]**
  - Thu gọn toàn bộ nút bấm (`btn-lg` 54px → 46px, `btn` 42px, `btn-sm` 34px), gom dock dưới ở `RevealScreen`, `VotingScreen`, `SummaryScreen` về **1 hàng gọn**, giảm padding lồng trên mobile (`< 480px`), rút gọn tối đa câu chữ dài dòng ở mọi màn.
  - Sửa triệt để các điểm tràn/vỡ khung: `.badge` xuống dòng an toàn + `overflow-wrap: anywhere`, form Ngân hàng/STK (`grid-responsive-2`), `.payout-row` `flex-wrap`, header `LUẬN GIẢI` + `Chủ đạo / Năm`.
  - **2 bug thật bắt được qua ảnh chụp `360×740` / `390×844` và đã sửa**:
    1. `HomeScreen.tsx`: option ô chọn tháng đổi `"Tháng 3"` → `"T3"` (`T1`–`T12`) để không bị cắt chữ trong khung hẹp.
    2. `Modal.tsx`: render bằng `createPortal(..., document.body)` để modal **"Khoe quẻ"** (và mọi modal trong thẻ có `animation: transform`) luôn phủ toàn màn hình, không bị giam trong khung thẻ.
  - Kiểm chứng: `npm test` **9/9 pass**, `npm run build` **0 lỗi**, chụp kiểm tra Chrome headless toàn bộ 7 màn `360×740` & `390×844` đều **0 tràn ngang** (`scrollW === innerW`).
- **[FE đã xong Contract 0.4]**
  1. `src/components/FortuneSlip.tsx`:
     - Hiện huy hiệu `fortune.rank` nổi bật (`Thượng thượng` vàng có vương miện, `Thượng cát` đỏ son, `Trung cát` xanh ngọc). Tự ẩn nếu không có.
     - Hiện 5 mục `fortune.reading.sections` dạng **accordion gập/mở** (mở sẵn mục đầu cho dễ đọc trên điện thoại), giữ **đúng thứ tự** và dùng **nguyên `title` từ server** (không viết cứng). Kèm dòng `Số chủ đạo {lifePath} · Năm cá nhân {personalYear}`. Tự ẩn nếu `reading` không có.
     - Hiện khối **"Vận may 2027"** từ `fortune.reading.lucky`: màu hợp, số may mắn, tuổi quý nhân, tháng đỏ (âm lịch), tháng nên chậm lại (âm lịch).
     - Nút **"Khoe quẻ"**: mở modal xem trước ảnh story **1080×1920** vẽ bằng `drawFortuneStoryCard()` trong `src/utils/storyCard.ts` (tên, tuổi/can chi, hạng quẻ, thơ 2 dòng, 3 chỉ số, tình duyên & tài lộc theo `key` + `title` server, khối Vận may 2027), có nút **Lưu ảnh quẻ (PNG)** và **Chia sẻ nhanh**.
  2. `src/screens/RevealScreen.tsx`: lưới lật thẻ 3D chỉ hiện **tóm tắt** (tên, con giáp, hạng quẻ, tên quẻ, thơ, 3 chỉ số, chip tuổi/quan hệ), bấm **"Xem luận giải chi tiết"** mới mở `<Modal>` đầy đủ (có nút **"Khoe quẻ"** cho quẻ của chính mình). `src/screens/LobbyScreen.tsx`: truyền tên/con giáp & bật nút **"Khoe quẻ"** cho quẻ riêng.
  3. `src/utils/storyCard.ts`: tách `ensureFontsReady`, `drawStoryBackdrop`, `fitWrappedBlock` dùng chung giữa `drawSummaryStoryCard` và `drawFortuneStoryCard` (tự co chữ/xuống dòng, không tràn hay cắt chữ).
  4. `src/types/api.ts` & `src/api/mockServer.ts`: thêm `FortuneRank`, `ReadingSection`, `ReadingLucky`, `FortuneReading`, mock `rank` + `reading` đổi tiêu đề theo tuổi (< 16 / ≥ 60).
  - **Kết quả kiểm tra**: `frontend` `npm test` **9/9 pass**, `npm run build` (`tsc --noEmit && vite build`) **0 lỗi** (`dist/assets/index-k3silsnp.js`, 315.14 kB).
  - **Chưa kiểm tra trực quan**: chưa mở trình duyệt chụp lại ảnh PNG thực tế của nút **"Khoe quẻ"** với quẻ thật dài nhất từ BE.
- **[FE đã xong Contract 0.3 — BE có thể gỡ nhánh nhận `avatar`]**
  1. `src/screens/HomeScreen.tsx` & `src/api/client.ts`: đã bỏ lưới chọn con giáp, thay bằng 3 ô chọn **Ngày / Tháng / Năm sinh** bắt buộc (dễ chọn năm trên điện thoại, validate `1900` → hôm nay, tự giới hạn ngày theo tháng/năm nhuận). `POST /rooms` và `POST /rooms/{code}/players` chỉ gửi `birthDate` (`YYYY-MM-DD`), **không gửi `avatar`**, không lưu `birthDate` vào `localStorage`. Con giáp nhận từ server (`players[].avatar`).
  2. `src/components/FortuneSlip.tsx`: hiện `fortune.poem` (2 dòng thơ lục bát, `white-space: pre-line`) và khối **Luận tuổi 2027** (`fortune.yearReading`: `canChi`, `menh`, `relation` đổi màu theo hợp/hoà/xung, `text`). Tự ẩn khối `yearReading` nếu server không trả.
  3. `src/types/api.ts`, `src/api/mockData.ts`, `src/api/mockServer.ts`: cập nhật `YearReading`, `Fortune.poem`, `Fortune.yearReading?`, mock validate `birthDate` + tính con giáp & luận tuổi demo.
  - Kiểm tra: `frontend` `npm test` **9/9 pass** (thêm test `isValidBirthDate`), `npm run build` (`tsc --noEmit && vite build`) **0 lỗi**.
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

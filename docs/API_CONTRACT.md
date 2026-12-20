# API Contract: "Xin xăm cả nhà"

Phiên bản 0.6 (đã code và test). Chỉ backend (Claude) được sửa file này.
FE cần đổi gì thì ghi vào mục "BE cần FE" / "FE cần BE" trong [STATUS.md](STATUS.md).

## 1. Quy ước chung

- Base URL dev: `http://localhost:8787/api`. Khi deploy, web và API là hai Worker riêng: FE build với `VITE_API_BASE_URL` = link của backend + `/api`.
- Body và response là JSON UTF-8, gửi `Content-Type: application/json`. Body tối đa 1,5 MB.
- Xác thực: header `Authorization: Bearer <token>`. `token` nhận được khi tạo phòng hoặc vào phòng, FE lưu trong `localStorage` theo mã phòng.
- Cột **Quyền**: `-` không cần token, `P` người trong phòng, `H` chủ phòng.
- `{code}`: mã phòng 6 ký tự, không phân biệt hoa thường.
- Link mời do FE tự ghép: `<origin của FE>/?room={code}`
- Tiền: số nguyên VND. Thời gian: chuỗi ISO 8601 UTC.
- **Mọi endpoint ghi (POST/PUT/DELETE) của người trong phòng trả về `RoomState` mới nhất** (mục 3), trừ khi ghi khác.

### Lỗi

```json
{ "error": { "code": "NAME_TAKEN", "message": "Tên này có người dùng rồi" } }
```

`message` là tiếng Việt, FE hiển thị thẳng được. FE rẽ nhánh theo `code`.

Lỗi chung cho mọi endpoint (các bảng dưới không lặp lại):

| HTTP | code | Khi nào |
|---|---|---|
| 400 | `VALIDATION` | Thiếu hoặc sai kiểu field, JSON hỏng |
| 401 | `UNAUTHORIZED` | Thiếu token, hoặc token không thuộc phòng này |
| 403 | `HOST_ONLY` | Endpoint `H` mà người gọi không phải chủ phòng |
| 404 | `ROOM_NOT_FOUND` | Sai mã hoặc phòng đã bị xoá |
| 404 | `NOT_FOUND` | Sai URL |
| 409 | `WRONG_PHASE` | Hành động không hợp lệ ở bước hiện tại |
| 413 | `TOO_LARGE` | Body quá 1,5 MB |
| 500 | `INTERNAL` | Lỗi server |

## 2. Các bước của phòng (`phase`)

```
lobby -> revealed -> voting -> voteResults -> lixi -> finished
```

| phase | Diễn ra gì | Chuyển tiếp bằng |
|---|---|---|
| `lobby` | Vào phòng, rút quẻ | `POST /reveal` |
| `revealed` | Cả phòng xem quẻ | `POST /vote/open` |
| `voting` | Bình chọn | `POST /vote/close` |
| `voteResults` | Công bố danh hiệu | `PUT /lixi/mode` hoặc `POST /finish` |
| `lixi` | Chơi lì xì | `POST /finish` |
| `finished` | Thiệp tổng kết | hết |

Chủ phòng được bỏ qua bình chọn: từ `revealed` gọi thẳng `PUT /lixi/mode` hoặc `POST /finish`.
Vào phòng được ở mọi bước trừ `finished`. Người vào muộn vẫn rút quẻ được.

## 3. `RoomState`

Server lọc theo người gọi: thứ chưa được phép xem thì **không có trong response** (FE không cần tự giấu).

```jsonc
{
  "code": "K7MP2X",
  "name": "Nhà ngoại 2027",
  "phase": "lobby",
  "version": 12,                 // tăng mỗi lần phòng thay đổi
  "me": {
    "playerId": "p_a1b2c3",
    "isHost": false,
    "fortune": null,             // Fortune | null, quẻ của mình; chỉ có sau khi lật
    "votes": {},                 // { questionId: playerId } phiếu của mình
    "funBag": null,              // FunBag | null
    "contribution": null         // số tiền của chính mình đã được chủ phòng ghi nhận
  },
  "players": [                   // theo thứ tự vào phòng
    {
      "id": "p_a1b2c3",
      "name": "Bé Na",
      "avatar": "meo",
      "isHost": false,
      "hasDrawn": true,
      "hasVoted": false,
      "fortune": null            // Fortune | null, chỉ có sau khi lật
    }
  ],
  "reveal": null,                // sau khi lật: { "revealedAt": "...", "order": ["p_..."] }
  "vote": null,                  // Vote | null
  "lixi": null                   // Lixi | null
}
```

### Kiểu dữ liệu

```jsonc
// avatar (12 con giáp)
"ty" | "suu" | "dan" | "meo" | "thin" | "ran" | "ngo" | "mui" | "than" | "dau" | "tuat" | "hoi"
// Tý, Sửu, Dần, Mão, Thìn, Tỵ (= "ran"), Ngọ, Mùi, Thân, Dậu, Tuất, Hợi

// Fortune
{
  "id": "q07",
  "name": "Quẻ Lương Về",
  "poem": "Ví ơi ta bảo ví này,\nTheo ta năm mới cho đầy nghe chưa.",  // 2 câu lục bát, ngăn bằng \n
  "verdict": "Lời phán hài...",
  "stats": { "money": 4, "love": 2, "health": 5 },   // 1..5, đã cộng trừ theo luận tuổi
  "advice": "Một lời khuyên...",
  "rank": "Thượng cát",          // "Thượng thượng" | "Thượng cát" | "Trung cát"
  "yearReading": {               // luận tuổi so với năm Đinh Mùi 2027
    "canChi": "Đinh Sửu",
    "menh": "Giản Hạ Thủy",
    "relation": "lục xung",      // "tam hợp" | "lục hợp" | "bình hoà" | "tứ hành xung" | "lục xung" | "lục hại" | "hình, phá" | "năm tuổi"
    "text": "Lời luận tuổi..."
  },
  "reading": {                   // lời bói, chỉ phụ thuộc ngày sinh
    "lifePath": 9,               // số chủ đạo: 1..9, 11, 22
    "personalYear": 3,           // năm cá nhân 2027: 1..9
    "sections": [                // đúng 5 mục, FE hiện theo thứ tự, dùng `title` của server
      { "key": "self",   "title": "Tính cách",  "text": "..." },
      { "key": "love",   "title": "Tình duyên", "text": "..." },  // dưới 16: "Bạn bè"; từ 60: "Tình cảm"
      { "key": "money",  "title": "Tài lộc",    "text": "..." },  // dưới 16: "Heo đất"
      { "key": "work",   "title": "Công việc",  "text": "..." },  // dưới 16: "Học hành"; từ 60: "Gia đạo"
      { "key": "health", "title": "Sức khỏe",   "text": "..." }
    ],
    "lucky": {
      "colors": ["đen", "trắng"],
      "numbers": [1, 6],
      "friends": ["Tỵ", "Dậu", "Tý"],   // tuổi quý nhân
      "goodMonths": [4, 8, 11],          // tháng âm
      "carefulMonth": 6                  // tháng âm nên chậm lại
    }
  }
}

// Vote (có từ lúc mở bình chọn)
{
  "questions": [ { "id": "v1", "text": "Ai giàu nhất năm 2027?", "title": "Đại gia tương lai" } ],  // luôn 5 câu, bốc ngẫu nhiên mỗi phòng; đừng gắn cứng id
  "votedCount": 3,
  "results": null                // sau khi đóng:
  // [ { "questionId": "v1", "winnerIds": ["p_..."], "tally": [ { "playerId": "p_...", "count": 3 } ] } ]
  // Hoà phiếu: nhiều winnerIds. Không ai bầu: winnerIds = [].
}

// Lixi
{
  "mode": "money",               // "money" | "fun" | "none"
  "money": null,                 // Money | null (mode = money)
  "fun": null                    // Fun | null (mode = fun)
}

// Money
{
  "payment": null,               // { "bankName": "", "accountNumber": "", "accountName": "", "qrPath": "/rooms/K7MP2X/qr/..." | null }
  "total": 500000,
  "contributorIds": ["p_..."],
  "contributions": [],           // [ { "playerId", "amount" } ], CHỈ chủ phòng; người khác không có field này
  "recipientIds": [],
  "bagsPerPerson": 1,
  "bags": [],                    // [ { "id": "b1", "openedBy": "p_..." | null, "amount": 120000 | null } ]
                                 // amount = null khi chưa lật
  "payouts": null                // khi lật hết: [ { "playerId", "amount" } ], sắp giảm dần
}

// Fun
{
  "opened": [                    // bao đã lật, cả phòng xem
    { "playerId": "p_...", "bag": { "type": "dare", "text": "Hát một bài", "passedTo": null, "fromPlayerId": null } }
  ]
}

// FunBag
{
  "type": "wish",                // "wish" (lời chúc) | "dare" (thử thách) | "pass" (quyền đẩy)
  "text": "...",                 // với "pass": thử thách sẽ được đẩy đi
  "passedTo": null,              // playerId sau khi đã đẩy
  "fromPlayerId": null           // không dùng ở me.funBag
}
```

Thử thách được người khác đẩy sang nằm trong `lixi.fun.opened` dưới dạng một mục có `playerId` = người nhận, `bag.type = "dare"`, `bag.fromPlayerId` = người đẩy.

## 4. Endpoint

### 4.1 Hệ thống

**GET `/health`** (`-`) → `200 { "ok": true }`

### 4.2 Vào phòng

**POST `/rooms`** (`-`): tạo phòng, người tạo là chủ phòng.

```json
{ "roomName": "Nhà ngoại 2027", "playerName": "Mẹ", "birthDate": "1975-03-14" }
```

→ `201 { "token": "...", "room": RoomState }`
`roomName` 1-60 ký tự, `playerName` 1-24 ký tự (đã trim).

**Ngày sinh và con giáp.** `birthDate` là ngày dương lịch `YYYY-MM-DD`, từ 1900 tới hôm nay, sai thì `400 VALIDATION`.
Server tự tính con giáp theo âm lịch Việt Nam (sinh trước Tết tính là năm trước) và trả ở `players[].avatar`; FE không cho chọn con giáp.
Server không lưu và không trả ngày sinh, chỉ giữ năm âm lịch, số chủ đạo và năm cá nhân để bói.
`birthDate` bắt buộc; `avatar` gửi kèm bị bỏ qua.

**GET `/rooms/{code}/preview`** (`-`): màn hình nhập tên.

→ `200 { "code": "K7MP2X", "name": "Nhà ngoại 2027", "playerCount": 4, "takenAvatars": ["thin"], "joinable": true }`

**POST `/rooms/{code}/players`** (`-`): vào phòng.

```json
{ "playerName": "Bé Na", "birthDate": "2015-08-02" }
```

→ `201 { "token": "...", "room": RoomState }`
Lỗi: `409 NAME_TAKEN` (không phân biệt hoa thường), `409 ROOM_FULL` (30 người), `409 WRONG_PHASE` (đã kết thúc).
Trùng con giáp được phép.

**GET `/rooms/{code}`** (`P`) → `200 RoomState`

**GET `/rooms/{code}/ws`** (`-`): WebSocket, thay cho SSE `/events` của bản 0.1. `/events` đã gỡ.

Server gửi ngay khi kết nối và mỗi lần phòng đổi:

```json
{"version":13}
```

Nhận `version` mới hơn thì gọi `GET /rooms/{code}`. Kênh này không chứa dữ liệu phòng.
Muốn giữ kết nối, client có thể gửi chuỗi `ping`, server trả `pong` (không phải JSON).
Đứt kết nối thì tự nối lại.

### 4.3 Rút quẻ và lật quẻ

**POST `/rooms/{code}/fortune`** (`P`): rút quẻ. Body rỗng.
→ `200 RoomState`. Ở `lobby` quẻ được niêm phong: `me.fortune` vẫn `null`, biết đã rút qua `players[].hasDrawn`. Rút sau khi lật thì `me.fortune` có ngay. Gọi lại lần nữa vẫn giữ đúng quẻ cũ, không lỗi.
Được rút ở mọi bước trừ `finished`. Rút sau khi đã lật thì quẻ hiện ngay cho cả phòng.

**POST `/rooms/{code}/reveal`** (`H`)

```json
{ "force": false }
```

→ `200 RoomState`, `phase = revealed`. FE diễn hiệu ứng lật lần lượt theo `reveal.order`.
Lỗi: `409 NOT_ALL_DRAWN` (còn người chưa rút; gửi `force: true` để lật luôn), `409 WRONG_PHASE`.

### 4.4 Bình chọn

**POST `/rooms/{code}/vote/open`** (`H`): `revealed` → `voting`. Body rỗng.

**PUT `/rooms/{code}/vote`** (`P`): gửi hoặc sửa phiếu khi còn `voting`.

```json
{ "votes": { "v1": "p_a1b2c3", "v2": "p_d4e5f6" } }
```

Được gửi thiếu câu; mỗi lần gửi thay toàn bộ phiếu cũ. Được bầu cho chính mình.
Lỗi: `400 VALIDATION` (questionId hoặc playerId không tồn tại), `409 WRONG_PHASE`.

**POST `/rooms/{code}/vote/close`** (`H`): `voting` → `voteResults`. Body rỗng.

Ẩn danh: không endpoint nào trả ai bầu cho ai.

### 4.5 Lì xì

**PUT `/rooms/{code}/lixi/mode`** (`H`)

```json
{ "mode": "money" }
```

`mode`: `money` | `fun` | `none`. → `phase = lixi`.
Đổi mode được khi chưa chia bao (money) và chưa ai lật bao (fun). Đổi mode thì mất dữ liệu mode cũ.
Lỗi: `409 LIXI_STARTED`, `409 WRONG_PHASE` (chỉ từ `revealed`, `voteResults`, `lixi`).

#### Kiểu chủ xị (tiền thật; app chỉ ghi sổ)

**PUT `/rooms/{code}/lixi/money/payment`** (`H`): thông tin nhận tiền của chủ phòng.

```json
{ "bankName": "VCB", "accountNumber": "0123456789", "accountName": "NGUYEN THI A", "qrImage": null }
```

Phải có ảnh QR hoặc `accountNumber`. `qrImage` là data URL `png`/`jpeg`/`webp`, tối đa 1 MB (FE nên thu nhỏ ảnh trước khi gửi).
Không gửi field `qrImage` = giữ ảnh đang lưu; `null` = gỡ ảnh.

**GET `/rooms/{code}/qr/{qrId}`** (`-`): ảnh QR (nhị phân). Đường dẫn lấy từ `payment.qrPath`, ghép sau base URL, dùng thẳng cho `<img src>`.
Không cần token vì `qrId` khó đoán và chỉ người trong phòng thấy. Trình duyệt nhớ ảnh (`immutable`); ảnh đổi thì đường dẫn đổi.
Lỗi: `404 NOT_FOUND` (ảnh đã đổi hoặc bị gỡ).

**PUT `/rooms/{code}/lixi/money/contributions/{playerId}`** (`H`): đánh dấu một người đã góp.

```json
{ "amount": 200000 }
```

Bội số của 1.000, từ 0 đến 100.000.000. `0` = xoá.
Lỗi: `404 PLAYER_NOT_FOUND`, `409 BAGS_LOCKED` (đã chia bao).

**POST `/rooms/{code}/lixi/money/bags`** (`H`): chia bao.

```json
{ "recipientIds": ["p_...", "p_..."], "bagsPerPerson": 1 }
```

Số bao = số người nhận × `bagsPerPerson` (1-5). Số tiền mỗi bao ngẫu nhiên, bội số 1.000, ít nhất 1.000, tổng đúng bằng quỹ.
Lỗi: `409 CONTRIBUTOR_CANNOT_RECEIVE`, `409 FUND_TOO_SMALL` (quỹ < số bao × 1.000), `409 BAGS_LOCKED` (đã có bao), `404 PLAYER_NOT_FOUND`.

**DELETE `/rooms/{code}/lixi/money/bags`** (`H`): huỷ để chia lại. Lỗi: `409 LIXI_STARTED` (đã có người lật).

**POST `/rooms/{code}/lixi/money/bags/{bagId}/open`** (`P`): bốc và lật một bao.
Lỗi: `403 NOT_RECIPIENT`, `404 BAG_NOT_FOUND`, `409 BAG_TAKEN` (người khác nhanh tay hơn), `409 BAG_LIMIT` (đã bốc đủ phần).

**POST `/rooms/{code}/lixi/money/bags/open-remaining`** (`H`): người vắng mặt, chủ phòng lật hộ. Bao còn lại chia cho người nhận còn thiếu.

#### Kiểu vui (không tiền)

**POST `/rooms/{code}/lixi/fun/bag`** (`P`): bốc bao của mình. Body rỗng. Gọi lại trả bao cũ.

**POST `/rooms/{code}/lixi/fun/pass`** (`P`): dùng quyền đẩy thử thách.

```json
{ "toPlayerId": "p_..." }
```

Lỗi: `409 NO_PASS` (bao của bạn không phải "pass" hoặc đã dùng), `400 VALIDATION` (đẩy cho chính mình), `404 PLAYER_NOT_FOUND`.

### 4.6 Kết thúc

**POST `/rooms/{code}/finish`** (`H`): → `phase = finished`. Gọi được từ `revealed`, `voteResults`, `lixi`.
Lỗi: `409 BAGS_UNOPENED` (còn bao tiền chưa lật, gọi `open-remaining` trước).

**GET `/rooms/{code}/summary`** (`P`): dữ liệu vẽ thiệp. Chỉ khi `finished`.

```jsonc
{
  "roomName": "Nhà ngoại 2027",
  "players": [
    { "id": "p_...", "name": "Bé Na", "avatar": "meo", "fortuneName": "Quẻ Lương Về", "titles": ["Đại gia tương lai"] }
  ],
  "topBag": { "playerId": "p_...", "amount": 250000 },  // một bao đơn lẻ to nhất (hoà thì 1 người); null nếu không chơi chủ xị
  "shareText": "Chữ để copy gửi vào group..."
}
```

FE tự vẽ ảnh khổ dọc và làm nút lưu hình / copy.

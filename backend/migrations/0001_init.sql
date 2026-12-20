CREATE TABLE rooms (
  code      TEXT PRIMARY KEY,
  data      TEXT NOT NULL,     -- JSON toàn bộ phòng
  qr        TEXT,              -- ảnh QR của chủ phòng (data URL)
  createdAt INTEGER NOT NULL   -- epoch ms
);
CREATE INDEX rooms_createdAt ON rooms (createdAt);

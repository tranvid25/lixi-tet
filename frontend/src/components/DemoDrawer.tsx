import React, { useState } from 'react';
import { Wrench, UserPlus, Sparkles, Vote } from 'lucide-react';
import type { RoomState } from '../types/api.ts';
import { mockServer } from '../api/mockServer.ts';
import { Modal } from './Modal.tsx';
import { ZodiacBadge } from './ZodiacBadge.tsx';

interface DemoDrawerProps {
  room: RoomState;
  onSwitchPlayer: (playerId: string, token: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const DemoDrawer: React.FC<DemoDrawerProps> = ({
  room,
  onSwitchPlayer,
  onToast,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="demo-fab"
        onClick={() => setOpen(true)}
        aria-label="Mở bảng điều khiển Demo"
      >
        <Wrench size={14} />
        Demo
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Công cụ Demo (Mock Mode)">
        <div className="stack">
          <p className="field-hint">
            Backend chưa chạy nên web đang mô phỏng đầy đủ API contract tại trình duyệt. Dùng nút dưới để test mọi vai trò thật nhanh:
          </p>

          <div className="stack-sm">
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-block"
              onClick={() => {
                mockServer.demoAddGuests(room.code, 4);
                onToast('Đã thêm khách giả lập vào phòng!', 'success');
              }}
            >
              <UserPlus size={15} /> Thêm 4 người chơi giả lập
            </button>

            {room.phase === 'lobby' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={() => {
                  mockServer.demoAutoDrawAll(room.code);
                  onToast('Cả phòng đã tự rút quẻ xong!', 'success');
                }}
              >
                <Sparkles size={15} /> Cho cả phòng tự rút quẻ
              </button>
            )}

            {room.phase === 'voting' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={() => {
                  mockServer.demoAutoVoteAll(room.code);
                  onToast('Cả phòng đã tự gửi phiếu bầu!', 'success');
                }}
              >
                <Vote size={15} /> Cho cả phòng tự bình chọn
              </button>
            )}
          </div>

          <div className="divider-gold">Chuyển góc nhìn người chơi</div>

          <div className="stack-sm">
            {room.players.map((p) => {
              const active = p.id === room.me.playerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`payout-row ${active ? 'top' : ''}`}
                  style={{ width: '100%' }}
                  onClick={() => {
                    const tok = mockServer.demoGetTokenForPlayer(room.code, p.id);
                    if (tok) {
                      onSwitchPlayer(p.id, tok);
                      setOpen(false);
                      onToast(`Đang xem dưới tên: ${p.name}`, 'info');
                    }
                  }}
                >
                  <div className="row" style={{ gap: 8 }}>
                    <ZodiacBadge avatar={p.avatar} size={30} />
                    <span style={{ fontWeight: 700, fontSize: 13.5 }}>{p.name}</span>
                  </div>
                  <span className={`badge ${p.isHost ? 'badge-gold' : 'badge-neutral'}`}>
                    {active ? 'Đang xem' : p.isHost ? 'Chủ phòng' : 'Khách'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
};

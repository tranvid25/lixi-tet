import React, { Suspense, useState } from 'react';
import { Wallet, PartyPopper, Flag, Gift } from 'lucide-react';
import type { LixiMode, PaymentInput, RoomState } from '../types/api.ts';
import { MoneyLixiPanel } from './MoneyLixiPanel.tsx';
import { FunLixiPanel } from './FunLixiPanel.tsx';

const LixiCoin3D = React.lazy(() =>
  import('../components/LixiHero3D.tsx').then((m) => ({ default: m.LixiCoin3D }))
);

interface LixiScreenProps {
  room: RoomState;
  onSetLixiMode: (mode: LixiMode) => Promise<void>;
  onSetPayment: (payment: PaymentInput) => Promise<void>;
  onSetContribution: (playerId: string, amount: number) => Promise<void>;
  onCreateBags: (recipientIds: string[], bagsPerPerson: number) => Promise<void>;
  onDeleteBags: () => Promise<void>;
  onOpenBag: (bagId: string) => Promise<void>;
  onOpenRemaining: () => Promise<void>;
  onOpenFunBag: () => Promise<void>;
  onPassDare: (toPlayerId: string) => Promise<void>;
  onFinish: () => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onCelebrate: () => void;
}

export const LixiScreen: React.FC<LixiScreenProps> = (props) => {
  const { room, onSetLixiMode, onFinish, onToast } = props;
  const [busy, setBusy] = useState(false);

  const mode = room.lixi?.mode ?? 'none';
  const moneyLocked = (room.lixi?.money?.bags.length ?? 0) > 0;
  const funLocked = (room.lixi?.fun?.opened.length ?? 0) > 0;
  const canSwitchMode = room.me.isHost && !moneyLocked && !funLocked;
  const unopenedBags =
    mode === 'money' ? (room.lixi?.money?.bags.filter((b) => !b.openedBy).length ?? 0) : 0;

  const switchMode = async (next: LixiMode) => {
    if (next === mode) return;
    setBusy(true);
    try {
      await onSetLixiMode(next);
      onToast(
        next === 'money'
          ? 'Đã chuyển sang Lì xì chủ xị!'
          : next === 'fun'
          ? 'Đã chuyển sang Lì xì vui!'
          : 'Đã bỏ qua phần lì xì.',
        'info'
      );
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không đổi được chế độ.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await onFinish();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Chưa kết thúc được phòng.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-main wide">
      <div className="stack-lg anim-fade-up">
        <header className="section-heading">
          {mode !== 'none' && (
            <Suspense fallback={<div style={{ height: 112 }} />}>
              <LixiCoin3D size={112} />
            </Suspense>
          )}
          <span className="section-eyebrow">
            <Gift size={13} />
            Phần Lì xì Tết 2027
          </span>
          <h1 className="section-title">
            {mode === 'money'
              ? 'Lì xì chủ xị'
              : mode === 'fun'
              ? 'Lì xì vui cả nhà'
              : 'Bỏ qua lì xì'}
          </h1>
          <p className="section-sub">
            {mode === 'money'
              ? 'Ghi sổ quỹ · chia bao chẵn nghìn'
              : mode === 'fun'
              ? 'Lời chúc · Thử thách · Đẩy kèo'
              : 'Sẵn sàng tạo thiệp tổng kết'}
          </p>
        </header>

        {/* Host Mode Switcher */}
        {canSwitchMode && (
          <div className="row-wrap" style={{ justifyContent: 'center', gap: 8 }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'money' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => switchMode('money')}
              disabled={busy}
            >
              <Wallet size={14} /> Chủ xị
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'fun' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => switchMode('fun')}
              disabled={busy}
            >
              <PartyPopper size={14} /> Vui
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'none' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => switchMode('none')}
              disabled={busy}
            >
              Bỏ qua
            </button>
          </div>
        )}

        {mode === 'money' && (
          <MoneyLixiPanel
            room={room}
            onSetPayment={props.onSetPayment}
            onSetContribution={props.onSetContribution}
            onCreateBags={props.onCreateBags}
            onDeleteBags={props.onDeleteBags}
            onOpenBag={props.onOpenBag}
            onOpenRemaining={props.onOpenRemaining}
            onToast={onToast}
            onCelebrate={props.onCelebrate}
          />
        )}

        {mode === 'fun' && (
          <FunLixiPanel
            room={room}
            onOpenFunBag={props.onOpenFunBag}
            onPassDare={props.onPassDare}
            onToast={onToast}
            onCelebrate={props.onCelebrate}
          />
        )}

        {mode === 'none' && (
          <section className="card" style={{ textAlign: 'center', padding: 28 }}>
            <p style={{ color: 'var(--ink-700)', fontSize: 15 }}>
              Phần lì xì đã được bỏ qua. Chủ phòng có thể bấm tạo thiệp tổng kết ngay bên dưới!
            </p>
          </section>
        )}
      </div>

      {room.me.isHost && (
        <div className="bottom-dock">
          <div className="bottom-dock-inner">
            <button
              type="button"
              className="btn btn-gold btn-lg btn-block"
              onClick={handleFinish}
              disabled={busy || unopenedBags > 0}
            >
              <Flag size={16} />
              {unopenedBags > 0
                ? `Còn ${unopenedBags} bao chưa mở`
                : 'Tạo thiệp tổng kết'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

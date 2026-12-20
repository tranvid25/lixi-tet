import React, { useState } from 'react';
import { Award, Crown, Wallet, PartyPopper, SkipForward, Flag } from 'lucide-react';
import type { LixiMode, RoomState } from '../types/api.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';

interface VoteResultsScreenProps {
  room: RoomState;
  onSetLixiMode: (mode: LixiMode) => Promise<void>;
  onFinish: () => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const VoteResultsScreen: React.FC<VoteResultsScreenProps> = ({
  room,
  onSetLixiMode,
  onFinish,
  onToast,
}) => {
  const [busy, setBusy] = useState(false);
  const questions = room.vote?.questions ?? [];
  const results = room.vote?.results ?? [];
  const playerMap = new Map(room.players.map((p) => [p.id, p]));

  const chooseMode = async (mode: LixiMode) => {
    setBusy(true);
    try {
      await onSetLixiMode(mode);
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không chọn được chế độ lì xì.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await onFinish();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không thể kết thúc phòng.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-main wide">
      <div className="stack-lg anim-fade-up">
        <header className="section-heading">
          <span className="section-eyebrow">
            <Award size={13} />
            Bảng vàng danh hiệu
          </span>
          <h1 className="section-title">Ai là huyền thoại năm 2027?</h1>
          <p className="section-sub">
            Kết quả tổng hợp ẩn danh từ cả phòng. Hoà phiếu thì cùng nhận danh hiệu!
          </p>
        </header>

        <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {questions.map((q, idx) => {
            const res = results.find((r) => r.questionId === q.id);
            const winners = (res?.winnerIds ?? [])
              .map((id) => playerMap.get(id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            const maxVotes = res?.tally[0]?.count ?? 0;

            return (
              <section
                key={q.id}
                className="card card-ornate stack-sm anim-pop-in"
                style={{ animationDelay: `${idx * 90}ms` }}
              >
                <div className="row-between">
                  <span className="badge badge-gold">Hạng mục #{idx + 1}</span>
                  {winners.length > 1 && <span className="badge badge-peach">Đồng danh hiệu</span>}
                </div>

                <h2 style={{ fontSize: 18, color: 'var(--crimson-900)' }}>{q.text}</h2>

                {winners.length > 0 ? (
                  <div className="card-soft winner-banner stack-sm">
                    <div className="row" style={{ gap: 6, fontSize: 12, fontWeight: 800, color: 'var(--gold-800)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      <span className="anim-crown"><Crown size={14} /></span>
                      {q.title}
                    </div>
                    <div className="row-wrap" style={{ gap: 10 }}>
                      {winners.map((w) => (
                        <div key={w.id} className="row" style={{ gap: 8 }}>
                          <ZodiacBadge avatar={w.avatar} size={38} ring />
                          <div>
                            <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--crimson-900)' }}>
                              {w.name}
                            </div>
                            <div className="tabular" style={{ fontSize: 12, color: 'var(--gold-800)' }}>
                              {maxVotes} phiếu
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="card-soft" style={{ fontSize: 13, color: 'var(--ink-500)' }}>
                    Chưa có ai nhận được phiếu cho câu hỏi này.
                  </div>
                )}

                {res && res.tally.length > 0 && (
                  <div className="stack-sm" style={{ marginTop: 4 }}>
                    {res.tally.slice(0, 4).map((entry, ti) => {
                      const p = playerMap.get(entry.playerId);
                      if (!p) return null;
                      const pct = maxVotes > 0 ? (entry.count / maxVotes) * 100 : 0;
                      return (
                        <div key={entry.playerId} className="stack-sm" style={{ gap: 3 }}>
                          <div className="row-between" style={{ fontSize: 12.5 }}>
                            <span style={{ fontWeight: 600 }}>{p.name}</span>
                            <span className="tabular" style={{ color: 'var(--ink-500)' }}>
                              {entry.count} phiếu
                            </span>
                          </div>
                          <div className="vote-bar-track">
                            <div
                              className="vote-bar-fill"
                              style={{
                                width: `${pct}%`,
                                animationDelay: `${220 + idx * 80 + ti * 70}ms`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Host next step: Choose Lì xì mode */}
        {room.me.isHost ? (
          <section className="card stack">
            <div className="section-heading" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
              <span className="section-eyebrow">Bước tiếp theo · Chọn kiểu lì xì</span>
              <h2 style={{ fontSize: 22, color: 'var(--crimson-900)' }}>Cả nhà chơi lì xì kiểu nào?</h2>
            </div>

            <div className="stack-sm">
              <button type="button" className="mode-card" onClick={() => chooseMode('money')} disabled={busy}>
                <div className="mode-icon" style={{ background: 'linear-gradient(145deg, #c8282b, #7f1418)', color: '#F6E5B8' }}>
                  <Wallet size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--crimson-900)' }}>
                    Lì xì chủ xị (tiền thật)
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-500)', marginTop: 2 }}>
                    Mọi người chuyển vào QR chủ phòng, chủ phòng ghi sổ tổng quỹ. App chia ngẫu nhiên bao chẵn nghìn và xuất bảng chuyển khoản.
                  </p>
                </div>
              </button>

              <button type="button" className="mode-card" onClick={() => chooseMode('fun')} disabled={busy}>
                <div className="mode-icon" style={{ background: 'linear-gradient(145deg, #f0cb63, #b2801f)', color: '#460B0D' }}>
                  <PartyPopper size={24} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--crimson-900)' }}>
                    Lì xì vui (không dùng tiền)
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-500)', marginTop: 2 }}>
                    Mỗi người bốc một bao chứa lời chúc, thử thách vui hoặc quyền đẩy thử thách cho người khác.
                  </p>
                </div>
              </button>

              <button type="button" className="mode-card" onClick={handleFinish} disabled={busy}>
                <div className="mode-icon" style={{ background: 'var(--gold-100)', color: 'var(--ink-700)', border: '1px solid var(--border-gold)' }}>
                  <SkipForward size={22} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--ink-900)' }}>
                    Bỏ qua lì xì, làm thiệp tổng kết
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-500)', marginTop: 2 }}>
                    Chốt phòng và xuất ngay thiệp story khổ dọc để lưu hình hoặc gửi vào group.
                  </p>
                </div>
              </button>
            </div>
          </section>
        ) : (
          <div className="banner banner-gold" style={{ justifyContent: 'center' }}>
            <Flag size={16} />
            <span>Chờ chủ phòng chọn chế độ lì xì hoặc chuyển sang thiệp tổng kết nhé!</span>
          </div>
        )}
      </div>
    </main>
  );
};

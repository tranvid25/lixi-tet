import React, { useEffect, useState } from 'react';
import { ShieldCheck, Check, Send, Lock } from 'lucide-react';
import type { RoomState } from '../types/api.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';

interface VotingScreenProps {
  room: RoomState;
  onSubmitVote: (votes: Record<string, string>) => Promise<void>;
  onCloseVote: () => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const VotingScreen: React.FC<VotingScreenProps> = ({
  room,
  onSubmitVote,
  onCloseVote,
  onToast,
}) => {
  const questions = room.vote?.questions ?? [];
  const [draft, setDraft] = useState<Record<string, string>>(() => ({ ...room.me.votes }));
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);

  // Keep draft synced if user switches mock player or reloads
  useEffect(() => {
    setDraft({ ...room.me.votes });
  }, [room.me.playerId]);

  const answeredCount = questions.filter((q) => Boolean(draft[q.id])).length;
  const savedCount = questions.filter((q) => Boolean(room.me.votes[q.id])).length;
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(room.me.votes);

  const pickOption = (questionId: string, playerId: string) => {
    setDraft((prev) => ({ ...prev, [questionId]: playerId }));
  };

  const handleSaveVotes = async () => {
    if (answeredCount === 0) {
      onToast('Bạn chọn ít nhất 1 câu trước khi gửi nhé.', 'info');
      return;
    }
    setSaving(true);
    try {
      await onSubmitVote(draft);
      onToast('Đã lưu phiếu bầu ẩn danh của bạn!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Chưa gửi được phiếu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseVote = async () => {
    setClosing(true);
    try {
      await onCloseVote();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không đóng được bình chọn.', 'error');
    } finally {
      setClosing(false);
    }
  };

  return (
    <main className="app-main wide">
      <div className="stack-lg anim-fade-up">
        <header className="section-heading">
          <span className="section-eyebrow">
            <ShieldCheck size={13} />
            Bình chọn ẩn danh
          </span>
          <h1 className="section-title">5 câu hỏi đầu xuân</h1>
          <p className="section-sub">
            Không ai biết bạn bầu cho ai — kể cả chủ phòng. Bầu cho chính mình cũng hoàn toàn hợp lệ!
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 4 }}>
            <span className="badge badge-gold tabular">
              Đã chọn {answeredCount}/{questions.length} câu
            </span>
            <span className="badge badge-jade tabular">
              Cả phòng: {room.vote?.votedCount ?? 0}/{room.players.length} người đã gửi
            </span>
          </div>
        </header>

        <div className="stack">
          {questions.map((q, idx) => {
            const chosenId = draft[q.id];
            return (
              <section
                key={q.id}
                className="card stack-sm anim-fade-up"
                style={{ animationDelay: `${idx * 75}ms` }}
              >
                <div className="row-between" style={{ alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <span className="badge badge-crimson" style={{ marginBottom: 6 }}>
                      Câu {idx + 1} · Danh hiệu: {q.title}
                    </span>
                    <h2 style={{ fontSize: 20, color: 'var(--crimson-900)' }}>{q.text}</h2>
                  </div>
                  {chosenId && (
                    <span className="badge badge-jade" style={{ flexShrink: 0 }}>
                      <Check size={12} />
                      Đã chọn
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                    gap: 8,
                    marginTop: 6,
                  }}
                >
                  {room.players.map((p) => {
                    const selected = chosenId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`vote-option ${selected ? 'selected' : ''}`}
                        onClick={() => pickOption(q.id, p.id)}
                        aria-pressed={selected}
                      >
                        <ZodiacBadge avatar={p.avatar} size={30} ring={selected} />
                        <span
                          style={{
                            fontSize: 13.5,
                            fontWeight: selected ? 700 : 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flex: 1,
                          }}
                        >
                          {p.name}
                          {p.id === room.me.playerId ? ' (bạn)' : ''}
                        </span>
                        {selected && <Check size={15} style={{ color: 'var(--crimson-700)', flexShrink: 0 }} />}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div className="bottom-dock">
        <div className="bottom-dock-inner">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={handleSaveVotes}
            disabled={saving || answeredCount === 0}
          >
            <Send size={17} />
            {saving
              ? 'Đang gửi phiếu…'
              : savedCount > 0 && !hasChanges
              ? 'Đã gửi phiếu (bạn vẫn sửa được)'
              : savedCount > 0
              ? 'Cập nhật phiếu bầu'
              : `Gửi phiếu bầu (${answeredCount}/${questions.length})`}
          </button>

          {room.me.isHost && (
            <button
              type="button"
              className="btn btn-gold btn-sm btn-block"
              onClick={handleCloseVote}
              disabled={closing}
            >
              <Lock size={14} />
              {closing ? 'Đang khoá & tổng hợp…' : `Khoá phiếu & công bố danh hiệu (${room.vote?.votedCount ?? 0}/${room.players.length})`}
            </button>
          )}
        </div>
      </div>
    </main>
  );
};

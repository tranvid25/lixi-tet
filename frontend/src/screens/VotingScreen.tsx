import React, { useEffect, useState } from 'react';
import { ShieldCheck, Check, Send, Lock, ChevronDown } from 'lucide-react';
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
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(
    () => questions.find((q) => !room.me.votes[q.id])?.id ?? questions[0]?.id ?? null
  );
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);

  // Keep draft synced if player changes or reloads
  useEffect(() => {
    setDraft({ ...room.me.votes });
  }, [room.me.playerId]);

  const answeredCount = questions.filter((q) => Boolean(draft[q.id])).length;
  const savedCount = questions.filter((q) => Boolean(room.me.votes[q.id])).length;
  const hasChanges = JSON.stringify(draft) !== JSON.stringify(room.me.votes);
  const playerMap = new Map(room.players.map((p) => [p.id, p]));

  const pickOption = (questionId: string, playerId: string) => {
    const nextDraft = { ...draft, [questionId]: playerId };
    setDraft(nextDraft);
    // Tự mở câu tiếp theo chưa bầu để khỏi phải cuộn dài khi phòng đông
    const currentIdx = questions.findIndex((q) => q.id === questionId);
    const nextUnanswered =
      questions.slice(currentIdx + 1).find((q) => !nextDraft[q.id]) ??
      questions.find((q) => !nextDraft[q.id]);
    setOpenQuestionId(nextUnanswered ? nextUnanswered.id : null);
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
          <h1 className="section-title">5 câu bình chọn</h1>
          <p className="section-sub">Ẩn danh · được tự bầu</p>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 2 }}>
            <span className="badge badge-gold tabular">
              {answeredCount}/{questions.length} câu
            </span>
            <span className="badge badge-jade tabular">
              {room.vote?.votedCount ?? 0}/{room.players.length} đã gửi
            </span>
          </div>
        </header>

        <div className="stack">
          {questions.map((q, idx) => {
            const chosenId = draft[q.id];
            const chosenPlayer = chosenId ? playerMap.get(chosenId) : undefined;
            const isOpen = openQuestionId === q.id;
            return (
              <section
                key={q.id}
                className="card stack-sm anim-fade-up"
                style={{ animationDelay: `${idx * 65}ms` }}
              >
                <button
                  type="button"
                  onClick={() => setOpenQuestionId(isOpen ? null : q.id)}
                  aria-expanded={isOpen}
                  style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="badge badge-crimson" style={{ marginBottom: 6 }}>
                      Câu {idx + 1}/{questions.length} · {q.title}
                    </span>
                    <h2 style={{ fontSize: 19, color: 'var(--crimson-900)' }}>{q.text}</h2>
                    {!isOpen && chosenPlayer && (
                      <div className="row" style={{ gap: 6, marginTop: 6, fontSize: 13, fontWeight: 700, color: 'var(--jade-700)' }}>
                        <ZodiacBadge avatar={chosenPlayer.avatar} size={22} />
                        <span>Đã chọn: {chosenPlayer.name}{chosenPlayer.id === room.me.playerId ? ' (bạn)' : ''}</span>
                      </div>
                    )}
                  </div>
                  <div className="row" style={{ gap: 6, flexShrink: 0, marginTop: 2 }}>
                    {chosenId && (
                      <span className="badge badge-jade">
                        <Check size={12} />
                      </span>
                    )}
                    <ChevronDown
                      size={18}
                      style={{
                        color: 'var(--ink-500)',
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 100%), 1fr))',
                      gap: 8,
                      marginTop: 4,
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
                )}
              </section>
            );
          })}
        </div>
      </div>

      <div className="bottom-dock">
        <div className="bottom-dock-inner">
          <div className="dock-row">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleSaveVotes}
              disabled={saving || answeredCount === 0}
            >
              <Send size={15} />
              {saving
                ? 'Đang gửi…'
                : savedCount > 0 && !hasChanges
                ? 'Đã gửi'
                : savedCount > 0
                ? 'Cập nhật'
                : `Gửi (${answeredCount}/${questions.length})`}
            </button>

            {room.me.isHost && (
              <button
                type="button"
                className="btn btn-gold btn-lg"
                onClick={handleCloseVote}
                disabled={closing}
              >
                <Lock size={14} />
                {closing ? 'Chốt…' : `Chốt (${room.vote?.votedCount ?? 0}/${room.players.length})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

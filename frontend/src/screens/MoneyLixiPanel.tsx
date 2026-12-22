import React, { Suspense, useRef, useState } from 'react';
import {
  ShieldAlert,
  QrCode,
  Copy,
  Upload,
  Trash2,
  Gift,
  RefreshCw,
  Crown,
  CheckCircle2,
  ZoomIn,
  Coins,
  UserCheck,
  Eye,
} from 'lucide-react';
import { API_BASE_URL } from '../config.ts';
import type { PaymentInput, RoomState } from '../types/api.ts';
import { formatVnd, isValidVndContribution } from '../utils/format.ts';
import { compressQrImage, copyToClipboard } from '../utils/image.ts';
import { playRevealSound } from '../utils/sound.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Modal } from '../components/Modal.tsx';

const EnvelopeOpen3D = React.lazy(() =>
  import('../components/EnvelopeOpen3D.tsx').then((m) => ({ default: m.EnvelopeOpen3D }))
);

interface MoneyLixiPanelProps {
  room: RoomState;
  onSetPayment: (payment: PaymentInput) => Promise<void>;
  onSetContribution: (playerId: string, amount: number) => Promise<void>;
  onCreateBags: (recipientIds: string[], bagsPerPerson: number) => Promise<void>;
  onDeleteBags: () => Promise<void>;
  onOpenBag: (bagId: string) => Promise<void>;
  onOpenRemaining: () => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onCelebrate: () => void;
}

export const MoneyLixiPanel: React.FC<MoneyLixiPanelProps> = ({
  room,
  onSetPayment,
  onSetContribution,
  onCreateBags,
  onDeleteBags,
  onOpenBag,
  onOpenRemaining,
  onToast,
  onCelebrate,
}) => {
  const money = room.lixi?.money;
  const playerMap = new Map(room.players.map((p) => [p.id, p]));
  const isHost = room.me.isHost;

  // Payment setup form state
  const [bankName, setBankName] = useState(money?.payment?.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState(money?.payment?.accountNumber ?? '');
  const [accountName, setAccountName] = useState(money?.payment?.accountName ?? '');
  // undefined = giữ ảnh đang lưu, string = ảnh mới chọn, null = gỡ ảnh
  const [qrImage, setQrImage] = useState<string | null | undefined>(undefined);
  const savedQrUrl = money?.payment?.qrPath ? API_BASE_URL + money.payment.qrPath : null;
  const previewQr = qrImage === undefined ? savedQrUrl : qrImage;
  const [savingPayment, setSavingPayment] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [showPaymentEditor, setShowPaymentEditor] = useState(!money?.payment);
  const fileRef = useRef<HTMLInputElement>(null);

  // Contribution edit modal
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [contribInput, setContribInput] = useState('');
  const [savingContrib, setSavingContrib] = useState(false);

  // Bag splitter state — store excluded IDs so late joiners are pre-selected automatically
  const contributorSet = new Set(money?.contributorIds ?? []);
  const eligibleRecipients = room.players.filter((p) => !contributorSet.has(p.id));
  const [excludedRecipientIds, setExcludedRecipientIds] = useState<string[]>([]);
  const [bagsPerPerson, setBagsPerPerson] = useState(1);
  const [splitting, setSplitting] = useState(false);
  const [openingBagId, setOpeningBagId] = useState<string | null>(null);
  // bao vừa mở: phát hiệu ứng 3D (bao rung, bật nắp, đồng xu bay, số tiền đếm lên)
  const [fxBagId, setFxBagId] = useState<string | null>(null);

  if (!money) return null;

  const hasBags = money.bags.length > 0;
  const anyOpened = money.bags.some((b) => Boolean(b.openedBy));
  const unopenedCount = money.bags.filter((b) => !b.openedBy).length;
  const isRecipient = money.recipientIds.includes(room.me.playerId);
  const myOpenedCount = money.bags.filter((b) => b.openedBy === room.me.playerId).length;
  const remainingPicks = isRecipient ? Math.max(0, money.bagsPerPerson - myOpenedCount) : 0;

  const openedAmounts = money.bags.map((b) => b.amount ?? 0).filter((a) => a > 0);
  const maxOpenedAmount = openedAmounts.length > 0 ? Math.max(...openedAmounts) : 0;

  const contribAmountMap = new Map(
    (money.contributions ?? []).map((c) => [c.playerId, c.amount])
  );

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressQrImage(file);
      setQrImage(dataUrl);
      onToast('Đã thu nhỏ và sẵn sàng lưu mã QR!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không xử lý được ảnh QR.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewQr && !accountNumber.trim()) {
      onToast('Vui lòng nhập số tài khoản hoặc tải ảnh mã QR.', 'error');
      return;
    }
    setSavingPayment(true);
    try {
      await onSetPayment({
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim().toUpperCase(),
        qrImage,
      });
      setShowPaymentEditor(false);
      setQrImage(undefined);
      onToast('Đã cập nhật thông tin nhận lì xì!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không lưu được thông tin.', 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const openContribEditor = (playerId: string) => {
    const current = contribAmountMap.get(playerId) ?? 0;
    setEditingPlayerId(playerId);
    setContribInput(current > 0 ? String(current) : '');
  };

  const handleSaveContrib = async (amountToSave?: number) => {
    if (!editingPlayerId) return;
    const raw = amountToSave ?? Number((contribInput || '0').replace(/[^\d]/g, ''));
    if (!isValidVndContribution(raw)) {
      onToast('Nhập số tiền chẵn nghìn (bội số 1.000₫, tối đa 100 triệu).', 'error');
      return;
    }
    setSavingContrib(true);
    try {
      await onSetContribution(editingPlayerId, raw);
      setEditingPlayerId(null);
      onToast(raw === 0 ? 'Đã xoá ghi nhận đóng góp.' : `Đã ghi nhận ${formatVnd(raw)}!`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Chưa cập nhật được quỹ.', 'error');
    } finally {
      setSavingContrib(false);
    }
  };

  const toggleRecipient = (id: string) => {
    setExcludedRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const excludedSet = new Set(excludedRecipientIds);
  const cleanSelectedRecipients = eligibleRecipients
    .filter((p) => !excludedSet.has(p.id))
    .map((p) => p.id);
  const plannedBagCount = cleanSelectedRecipients.length * bagsPerPerson;

  const handleSplitBags = async () => {
    if (cleanSelectedRecipients.length === 0) {
      onToast('Chọn ít nhất 1 người nhận nhé.', 'error');
      return;
    }
    if (money.total < plannedBagCount * 1000) {
      onToast(`Quỹ cần tối thiểu ${formatVnd(plannedBagCount * 1000)} để chia ${plannedBagCount} bao.`, 'error');
      return;
    }
    setSplitting(true);
    try {
      await onCreateBags(cleanSelectedRecipients, bagsPerPerson);
      onCelebrate();
      onToast(`Đã chia ${plannedBagCount} bao lì xì! Mời mọi người bốc nào.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không chia được bao.', 'error');
    } finally {
      setSplitting(false);
    }
  };

  const fxBag = fxBagId ? money.bags.find((b) => b.id === fxBagId) : undefined;
  // so với bao trung bình: càng lớn hơn trung bình, hiệu ứng càng to
  const fxRatio = fxBag?.amount != null && money.bags.length > 0 ? fxBag.amount / (money.total / money.bags.length) : 1;

  const handleOpenEnvelope = async (bagId: string) => {
    if (openingBagId || remainingPicks <= 0) return;
    setOpeningBagId(bagId);
    try {
      await onOpenBag(bagId);
      setFxBagId(bagId);
      playRevealSound();
      onCelebrate();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không mở được bao.', 'error');
    } finally {
      setOpeningBagId(null);
    }
  };

  const handleCopyPayouts = async () => {
    if (!money.payouts) return;
    const lines = [`Bảng chuyển lì xì — ${room.name} (Tổng: ${formatVnd(money.total)})`];
    money.payouts.forEach((entry, idx) => {
      const p = playerMap.get(entry.playerId);
      lines.push(`${idx + 1}. ${p?.name ?? entry.playerId}: ${formatVnd(entry.amount)}`);
    });
    const ok = await copyToClipboard(lines.join('\n'));
    onToast(ok ? 'Đã copy bảng ai nhận bao nhiêu!' : 'Không copy được.', ok ? 'success' : 'error');
  };

  const editingPlayer = editingPlayerId ? playerMap.get(editingPlayerId) : null;

  return (
    <div className="stack-lg">
      {/* Honesty Notice */}
      <div className="banner banner-gold" style={{ padding: '9px 12px', fontSize: 12.5 }}>
        <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <span><strong>Chỉ ghi sổ, không giữ tiền.</strong> Góp không bốc, bốc không góp.</span>
      </div>

      {/* Total Fund Hero */}
      <section className="card card-crimson" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--gold-300)' }}>
          Tổng quỹ lì xì hiện tại
        </div>
        <div className="tabular" style={{ fontSize: 'clamp(34px, 9vw, 46px)', fontWeight: 800, color: '#FFF6DF', margin: '6px 0' }}>
          {formatVnd(money.total)}
        </div>
        <div className="row-wrap" style={{ justifyContent: 'center' }}>
          <span className="badge" style={{ background: 'rgba(255,253,248,0.16)', color: '#FFF6DF' }}>
            {money.contributorIds.length} người góp
          </span>
          {hasBags && (
            <span className="badge badge-gold">
              {money.bags.length - unopenedCount}/{money.bags.length} bao đã mở
            </span>
          )}
        </div>
        {!isHost && room.me.contribution ? (
          <div style={{ marginTop: 10, fontSize: 13, color: 'var(--gold-200)' }}>
            Chủ phòng đã xác nhận bạn góp <strong>{formatVnd(room.me.contribution)}</strong>
          </div>
        ) : !isHost && contributorSet.has(room.me.playerId) ? (
          <div style={{ marginTop: 10, fontSize: 13, color: 'var(--gold-200)' }}>
            Chủ phòng đã xác nhận phần góp của bạn (số tiền chi tiết chỉ chủ phòng xem).
          </div>
        ) : null}
      </section>

      {/* Payment Info & QR */}
      <section className="card stack">
        <div className="row-between">
          <div className="row" style={{ gap: 8 }}>
            <QrCode size={18} style={{ color: 'var(--crimson-700)' }} />
            <h3 style={{ fontSize: 18, color: 'var(--crimson-900)' }}>Thông tin chuyển khoản chủ phòng</h3>
          </div>
          {isHost && money.payment && !showPaymentEditor && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPaymentEditor(true)}>
              Sửa QR
            </button>
          )}
        </div>

        {isHost && showPaymentEditor ? (
          <form onSubmit={handleSavePayment} className="stack">
            <div className="grid-responsive-2">
              <div className="field">
                <label htmlFor="bank-name" className="field-label">Ngân hàng</label>
                <input
                  id="bank-name"
                  className="input"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="VCB, MB, Techcombank..."
                />
              </div>
              <div className="field">
                <label htmlFor="acc-num" className="field-label">Số tài khoản</label>
                <input
                  id="acc-num"
                  className="input mono"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="0123456789"
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="acc-name" className="field-label">Tên chủ tài khoản</label>
              <input
                id="acc-name"
                className="input"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="NGUYEN VAN A"
              />
            </div>

            <div className="field">
              <span className="field-label">Ảnh mã QR (tự thu nhỏ dưới 1 MB)</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleQrFile}
                hidden
              />
              {previewQr ? (
                <div className="row" style={{ gap: 12, alignItems: 'center' }}>
                  <img
                    src={previewQr}
                    alt="Xem trước mã QR"
                    style={{ width: 96, height: 96, objectFit: 'contain', borderRadius: 12, border: '1px solid var(--border-gold)', background: '#fff' }}
                  />
                  <div className="stack-sm">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                      <Upload size={14} /> Đổi ảnh QR
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQrImage(null)}>
                      <Trash2 size={14} /> Gỡ ảnh
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => fileRef.current?.click()}
                  style={{ borderStyle: 'dashed' }}
                >
                  <Upload size={16} /> Tải ảnh mã QR ngân hàng
                </button>
              )}
            </div>

            <div className="row" style={{ gap: 8 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={savingPayment}>
                {savingPayment ? 'Đang lưu…' : 'Lưu thông tin'}
              </button>
              {money.payment && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setShowPaymentEditor(false);
                    setQrImage(undefined);
                  }}
                >
                  Huỷ
                </button>
              )}
            </div>
          </form>
        ) : money.payment ? (
          <div className="row" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            {savedQrUrl && (
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                aria-label="Phóng to mã QR"
                style={{
                  position: 'relative',
                  width: 120,
                  height: 120,
                  padding: 6,
                  borderRadius: 14,
                  background: '#fff',
                  border: '1.5px solid var(--gold-500)',
                  flexShrink: 0,
                }}
              >
                <img src={savedQrUrl} alt="Mã QR chuyển khoản" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                <span
                  style={{
                    position: 'absolute',
                    right: 4,
                    bottom: 4,
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: 'rgba(35,21,18,0.72)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <ZoomIn size={13} />
                </span>
              </button>
            )}
            <div className="stack-sm" style={{ flex: 1, minWidth: 180 }}>
              {money.payment.bankName && (
                <span className="badge badge-gold" style={{ alignSelf: 'flex-start' }}>
                  {money.payment.bankName}
                </span>
              )}
              {money.payment.accountName && (
                <div style={{ fontWeight: 700, fontSize: 15 }}>{money.payment.accountName}</div>
              )}
              {money.payment.accountNumber && (
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontSize: 18, fontWeight: 800, color: 'var(--crimson-800)' }}>
                    {money.payment.accountNumber}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      const ok = await copyToClipboard(money.payment?.accountNumber ?? '');
                      onToast(ok ? 'Đã copy số tài khoản!' : 'Không copy được.', ok ? 'success' : 'error');
                    }}
                  >
                    <Copy size={13} /> Copy STK
                  </button>
                </div>
              )}
              <p className="field-hint">Chuyển trực tiếp qua app ngân hàng rồi báo chủ phòng xác nhận nhé.</p>
            </div>
          </div>
        ) : (
          <p className="field-hint">Chủ phòng chưa cập nhật số tài khoản hoặc mã QR.</p>
        )}
      </section>

      {/* Host Contribution Recorder */}
      {isHost && !hasBags && (
        <section className="card stack">
          <div className="row-between">
            <div className="row" style={{ gap: 8 }}>
              <Coins size={18} style={{ color: 'var(--gold-700)' }} />
              <h3 style={{ fontSize: 17, color: 'var(--crimson-900)' }}>Ghi nhận góp quỹ</h3>
            </div>
            <span className="badge badge-neutral">Riêng tư</span>
          </div>

          <div className="stack-sm">
            {room.players.map((p) => {
              const amt = contribAmountMap.get(p.id) ?? 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="payout-row"
                  onClick={() => openContribEditor(p.id)}
                  style={{ width: '100%', textAlign: 'left', borderColor: amt > 0 ? 'var(--jade-500)' : undefined }}
                >
                  <div className="row" style={{ gap: 10, minWidth: 0 }}>
                    <ZodiacBadge avatar={p.avatar} size={36} ring={amt > 0} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {p.name}{p.id === room.me.playerId ? ' (bạn)' : ''}
                      </div>
                      <div className="field-hint">{amt > 0 ? 'Đã góp quỹ' : 'Chạm để nhập số tiền'}</div>
                    </div>
                  </div>
                  <span className={`badge tabular ${amt > 0 ? 'badge-jade' : 'badge-neutral'}`} style={{ fontSize: 13 }}>
                    {amt > 0 ? formatVnd(amt) : '+ Ghi nhận'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Bag Splitter (Host only, before bags created) */}
      {isHost && !hasBags && (
        <section className="card card-ornate stack">
          <div className="row-between">
            <div className="row" style={{ gap: 8 }}>
              <UserCheck size={18} style={{ color: 'var(--crimson-700)' }} />
              <h3 style={{ fontSize: 18, color: 'var(--crimson-900)' }}>Chọn người nhận & chia bao</h3>
            </div>
          </div>

          {eligibleRecipients.length === 0 ? (
            <p className="field-hint">
              Tất cả mọi người đều đang được đánh dấu là người góp. Nhớ để lại người nhận (chạm vào người góp đặt về 0₫).
            </p>
          ) : (
            <>
              <div className="row-between">
                <span className="field-hint">
                  Người đã góp tự động không nằm trong danh sách bốc ({cleanSelectedRecipients.length}/{eligibleRecipients.length} được chọn)
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setExcludedRecipientIds(
                      cleanSelectedRecipients.length === eligibleRecipients.length
                        ? eligibleRecipients.map((p) => p.id)
                        : []
                    )
                  }
                >
                  {cleanSelectedRecipients.length === eligibleRecipients.length ? 'Bỏ chọn' : 'Chọn hết'}
                </button>
              </div>

              <div className="row-wrap" style={{ gap: 8 }}>
                {eligibleRecipients.map((p) => {
                  const active = cleanSelectedRecipients.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`vote-option ${active ? 'selected' : ''}`}
                      style={{ width: 'auto', padding: '6px 11px' }}
                      onClick={() => toggleRecipient(p.id)}
                    >
                      <ZodiacBadge avatar={p.avatar} size={26} />
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="field">
                <span className="field-label">
                  <span>Số bao mỗi người nhận</span>
                  <span className="tabular" style={{ color: 'var(--crimson-700)' }}>
                    Tổng cộng: {plannedBagCount} bao
                  </span>
                </span>
                <div className="row" style={{ gap: 8 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`btn btn-sm ${bagsPerPerson === n ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flex: 1 }}
                      onClick={() => setBagsPerPerson(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <p className="field-hint" style={{ textAlign: 'center' }}>
                Mỗi người bốc bao nào, bảng tổng hợp chuyển khoản sẽ hiện ở cuối.
              </p>

              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={handleSplitBags}
                disabled={splitting || plannedBagCount === 0 || money.total < plannedBagCount * 1000}
              >
                <Gift size={16} />
                {splitting ? 'Đang chia…' : `Chia ${plannedBagCount} bao`}
              </button>
            </>
          )}
        </section>
      )}

      {/* Non-host waiting before bags split */}
      {!hasBags && !isHost && (
        <section className="card" style={{ textAlign: 'center' }}>
          <div className="stack-sm" style={{ alignItems: 'center' }}>
            <Gift size={34} style={{ color: 'var(--crimson-700)' }} />
            <h3 style={{ fontSize: 19, color: 'var(--crimson-900)' }}>Chờ chủ phòng chốt quỹ & chia bao</h3>
            <p className="field-hint">
              Người đã góp: {money.contributorIds.length > 0
                ? money.contributorIds.map((id) => playerMap.get(id)?.name ?? id).join(', ')
                : 'Chưa có ai'}
            </p>
          </div>
        </section>
      )}

      {/* Envelope Wall */}
      {hasBags && (
        <section className="card stack">
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ fontSize: 20, color: 'var(--crimson-900)' }}>Bốc bao lì xì đỏ</h3>
              <p className="field-hint">
                {isRecipient
                  ? remainingPicks > 0
                    ? `Bạn còn ${remainingPicks}/${money.bagsPerPerson} lượt bốc — chọn nhanh bao ưng ý!`
                    : 'Bạn đã bốc đủ phần lì xì của mình rồi!'
                  : contributorSet.has(room.me.playerId)
                  ? 'Bạn là người góp quỹ — cùng hóng cả nhà khui bao nhé!'
                  : 'Bạn đang xem cả phòng khui bao.'}
              </p>
            </div>
            {isHost && !anyOpened && (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={async () => {
                  try {
                    await onDeleteBags();
                    onToast('Đã huỷ chia bao, bạn có thể sửa quỹ và chia lại.', 'info');
                  } catch (err: unknown) {
                    onToast(err instanceof Error ? err.message : 'Không huỷ được bao.', 'error');
                  }
                }}
              >
                <RefreshCw size={14} /> Chia lại
              </button>
            )}
          </div>

          <div className="envelope-grid">
            {money.bags.map((bag, idx) => {
              const opener = bag.openedBy ? playerMap.get(bag.openedBy) : null;
              const isJackpot =
                bag.amount !== null &&
                maxOpenedAmount > 0 &&
                bag.amount === maxOpenedAmount &&
                openedAmounts.length >= 2;
              const canPick = !bag.openedBy && remainingPicks > 0 && !openingBagId;

      if (bag.openedBy && bag.amount !== null) {
                return (
                  <div
                    key={bag.id}
                    className={`envelope-card envelope-opened anim-pop-in ${isJackpot ? 'jackpot' : ''}`}
                  >
                    {isJackpot && (
                      <span className="badge badge-crimson" style={{ position: 'absolute', top: 8, fontSize: 10 }}>
                        <span className="anim-crown"><Crown size={10} /></span> TRÚNG TO!
                      </span>
                    )}
                    {opener && <ZodiacBadge avatar={opener.avatar} size={36} ring={isJackpot} />}
                    <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 6, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {opener?.name ?? '—'}
                    </div>
                    <div className="tabular" style={{ fontWeight: 800, fontSize: 16, color: 'var(--crimson-800)', marginTop: 4 }}>
                      {formatVnd(bag.amount)}
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={bag.id}
                  type="button"
                  className="envelope-card envelope-closed"
                  disabled={!canPick}
                  onClick={() => handleOpenEnvelope(bag.id)}
                  aria-label={`Mở bao lì xì số ${idx + 1}`}
                >
                  <div className="envelope-seal">福</div>
                  <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--gold-200)', position: 'relative', zIndex: 1 }}>
                    Bao #{idx + 1}
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.85, marginTop: 2, position: 'relative', zIndex: 1 }}>
                    {openingBagId === bag.id ? 'Đang mở…' : canPick ? 'Chạm để bốc' : 'Chưa mở'}
                  </div>
                </button>
              );
            })}
          </div>

          {isHost && unopenedCount > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={async () => {
                try {
                  await onOpenRemaining();
                  onCelebrate();
                  onToast('Đã lật hộ toàn bộ bao còn lại!', 'success');
                } catch (err: unknown) {
                  onToast(err instanceof Error ? err.message : 'Không lật hộ được.', 'error');
                }
              }}
            >
              <Eye size={15} />
              Lật hộ ({unopenedCount})
            </button>
          )}
        </section>
      )}

      {/* Payout Table (when all opened) */}
      {money.payouts && (
        <section className="card card-ornate stack">
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div>
              <span className="section-eyebrow">Chốt sổ lì xì</span>
              <h3 style={{ fontSize: 22, color: 'var(--crimson-900)' }}>Bảng ai nhận bao nhiêu</h3>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyPayouts}>
              <Copy size={14} /> Copy danh sách
            </button>
          </div>
          <p className="field-hint">
            Chủ phòng dùng bảng này để tự chuyển khoản trực tiếp bằng ứng dụng ngân hàng.
          </p>

          <div className="payout-list">
            {money.payouts.map((entry, idx) => {
              const p = playerMap.get(entry.playerId);
              const isTop = idx === 0;
              return (
                <div key={entry.playerId} className={`payout-row ${isTop ? 'top' : ''}`}>
                  <div className="row" style={{ gap: 10, minWidth: 0 }}>
                    <span className="tabular" style={{ fontWeight: 800, width: 22, color: isTop ? 'var(--crimson-800)' : 'var(--ink-500)' }}>
                      #{idx + 1}
                    </span>
                    {p && <ZodiacBadge avatar={p.avatar} size={36} ring={isTop} />}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}>
                        <span style={{ overflowWrap: 'anywhere' }}>{p?.name ?? entry.playerId}</span>
                        {isTop && (
                          <span className="badge badge-crimson" style={{ fontSize: 10 }}>
                            <span className="anim-crown"><Crown size={10} /></span> Nhận nhiều nhất
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="tabular" style={{ fontWeight: 800, fontSize: 16, color: 'var(--crimson-800)' }}>
                    {formatVnd(entry.amount)}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="banner banner-jade">
            <CheckCircle2 size={16} />
            <span>Tất cả bao đã mở xong! Chủ phòng có thể bấm tạo thiệp tổng kết bên dưới.</span>
          </div>
        </section>
      )}

      {/* Zoom QR Modal */}
      <Modal open={qrModalOpen} onClose={() => setQrModalOpen(false)} title="Mã QR chuyển khoản">
        <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          {savedQrUrl && (
            <img
              src={savedQrUrl}
              alt="Mã QR phóng to"
              style={{ width: '100%', maxWidth: 320, borderRadius: 16, border: '2px solid var(--gold-400)', background: '#fff', padding: 10 }}
            />
          )}
          {money.payment && (
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{money.payment.accountName}</div>
              <div className="mono" style={{ fontWeight: 800, color: 'var(--crimson-800)', fontSize: 18 }}>
                {money.payment.bankName} · {money.payment.accountNumber}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Contribution Edit Modal */}
      <Modal
        open={Boolean(editingPlayer)}
        onClose={() => setEditingPlayerId(null)}
        title={editingPlayer ? `Ghi nhận góp quỹ: ${editingPlayer.name}` : ''}
      >
        <div className="stack">
          <div className="field">
            <label htmlFor="contrib-amt" className="field-label">Số tiền VND (bội số 1.000₫, 0 = xoá)</label>
            <input
              id="contrib-amt"
              type="number"
              inputMode="numeric"
              step={1000}
              min={0}
              max={100000000}
              className="input tabular"
              value={contribInput}
              onChange={(e) => setContribInput(e.target.value)}
              placeholder="Ví dụ: 200000"
            />
          </div>

          <div className="row-wrap" style={{ gap: 6 }}>
            {[50000, 100000, 200000, 500000, 1000000].map((v) => (
              <button
                key={v}
                type="button"
                className="btn btn-secondary btn-sm tabular"
                onClick={() => setContribInput(String(v))}
              >
                {v >= 1_000_000 ? `${v / 1_000_000} triệu` : `${v / 1000}k`}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => handleSaveContrib(0)}
              disabled={savingContrib}
            >
              Xoá (0₫)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleSaveContrib()}
              disabled={savingContrib}
            >
              {savingContrib ? 'Đang lưu…' : 'Xác nhận'}
            </button>
          </div>
        </div>
      </Modal>

      {fxBag?.amount != null && (
        <Suspense fallback={null}>
          <EnvelopeOpen3D
            amount={fxBag.amount}
            jackpot={fxRatio >= 1.8}
            intensity={fxRatio >= 1.8 ? 1 : fxRatio >= 1 ? 0.75 : 0.55}
            onDone={() => setFxBagId(null)}
          />
        </Suspense>
      )}
    </div>
  );
};

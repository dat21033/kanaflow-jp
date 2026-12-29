import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  LogIn,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  deleteSharedDeck,
  findSharedDeckBySource,
  publishSharedDeck,
} from '../../services/share.service';
import type { Card, Deck, SharedDeck } from '../../types';
import {
  buildShareUrl,
  formatShareTimestamp,
  validateShareableDeck,
} from '../../utils/share';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';

export interface ShareDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: Deck | null;
  cards: Card[];
  onOpenExport?: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback sang textarea bên dưới nếu clipboard bị hạn chế
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareDeckModal({
  isOpen,
  onClose,
  deck,
  cards,
  onOpenExport,
}: ShareDeckModalProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, isFirebaseConfigured, isOnline } = useAuth();

  const [existingShare, setExistingShare] = useState<SharedDeck | null>(null);
  const [isLoadingShare, setIsLoadingShare] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isPublishing, setIsPublishing] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyTimerRef = useRef<number | null>(null);

  const validation = useMemo(() => {
    if (!deck) {
      return { valid: false, reason: 'Không tìm thấy thông tin bộ từ.' };
    }
    return validateShareableDeck(deck, cards);
  }, [deck, cards]);

  const canUseCloudShare = isFirebaseConfigured && user !== null;
  const isBusy = isPublishing || isRevoking;

  const shareUrl = useMemo(() => {
    if (!existingShare) return '';
    return buildShareUrl(existingShare.id);
  }, [existingShare]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const loadExistingShare = useCallback(async () => {
    if (!isOpen || !deck || !canUseCloudShare || !user) return;
    if (!isOnline) {
      setLoadError(null);
      setIsLoadingShare(false);
      return;
    }

    setIsLoadingShare(true);
    setLoadError(null);
    try {
      const found = await findSharedDeckBySource(user.uid, deck.id);
      setExistingShare(found);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Không thể kiểm tra trạng thái link chia sẻ.',
      );
    } finally {
      setIsLoadingShare(false);
    }
  }, [canUseCloudShare, deck, isOnline, isOpen, user]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmRevoke(false);
      setActionError(null);
      setLoadError(null);
      setCopied(false);
      return;
    }

    setExistingShare(null);
    setConfirmRevoke(false);
    setActionError(null);
    void loadExistingShare();
  }, [isOpen, loadExistingShare]);

  if (!deck) return null;

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      showToast('Đã sao chép link chia sẻ vào bảng nhớ tạm!', 'success');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } else {
      showToast('Không thể tự động sao chép. Bạn hãy chọn và copy thủ công.', 'warning');
    }
  };

  const handlePublish = async () => {
    if (!user || !isOnline || isBusy || !validation.valid) return;

    setIsPublishing(true);
    setActionError(null);
    try {
      const isUpdating = existingShare !== null;
      const published = await publishSharedDeck(user, deck, cards, existingShare);
      setExistingShare(published);
      setConfirmRevoke(false);
      showToast(
        isUpdating
          ? 'Đã cập nhật bản chia sẻ mới nhất trên cùng đường link!'
          : 'Đã tạo link chia sẻ bộ từ thành công!',
        'success',
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể lưu bản chia sẻ. Vui lòng thử lại.';
      setActionError(message);
      showToast(message, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!existingShare || !isOnline || isBusy) return;

    setIsRevoking(true);
    setActionError(null);
    try {
      await deleteSharedDeck(existingShare.id);
      setExistingShare(null);
      setConfirmRevoke(false);
      setCopied(false);
      showToast('Đã thu hồi link chia sẻ công khai.', 'info');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể thu hồi link chia sẻ.';
      setActionError(message);
      showToast(message, 'error');
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isBusy) onClose();
      }}
      closeOnBackdrop={!isBusy}
      title="Chia sẻ bộ từ vựng"
      description={`Bộ từ: ${deck.title}`}
      size="md"
      footer={
        <div className="flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={onClose}
          >
            Đóng
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Trường hợp chưa cấu hình Firebase hoặc chưa đăng nhập */}
        {!canUseCloudShare ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/75 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300">
                <Share2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  Đăng nhập Google để tạo link chia sẻ bộ từ công khai lên Cloud
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {!isFirebaseConfigured
                    ? 'Hệ thống hiện chưa cấu hình Firebase Cloud (.env.local). Bạn có thể vào trang Đăng nhập để xem hướng dẫn hoặc dùng tính năng Xuất JSON/CSV để gửi file ngoại tuyến.'
                    : 'Bạn bè chỉ cần mở link là xem trước được toàn bộ từ vựng và lưu một bản sao độc lập về kho của họ.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                variant="primary"
                size="sm"
                fullWidth
                onClick={() => {
                  onClose();
                  navigate('/login');
                }}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Đi tới trang Đăng nhập</span>
              </Button>

              {onOpenExport && (
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={cards.length === 0}
                  onClick={() => {
                    onClose();
                    onOpenExport();
                  }}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Xuất JSON / CSV ngoại tuyến</span>
                </Button>
              )}
            </div>

            {!onOpenExport && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mẹo: Bạn vẫn có thể dùng nút <strong>Xuất file</strong> (JSON/CSV) để gửi bộ từ ngoại tuyến cho bạn bè.
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Cảnh báo mất mạng */}
            {!isOnline && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>Cần kết nối Internet để quản lý link chia sẻ.</span>
              </div>
            )}

            {/* Tóm tắt bộ từ hiện tại */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-slate-50/80 px-4 py-3 dark:border-[#334155] dark:bg-slate-800/60">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                  {deck.title}
                </p>
                {deck.description && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                    {deck.description}
                  </p>
                )}
              </div>
              <Badge variant="primary">
                <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                {cards.length} thẻ
              </Badge>
            </div>

            {/* Lỗi tải trạng thái link cũ */}
            {loadError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/90 p-3.5 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{loadError}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!isOnline || isLoadingShare}
                  onClick={() => void loadExistingShare()}
                >
                  Thử lại
                </Button>
              </div>
            )}

            {/* Đang kiểm tra link đã tạo */}
            {isLoadingShare ? (
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#E2E8F0] py-8 text-sm font-semibold text-slate-500 dark:border-[#334155] dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" aria-hidden="true" />
                <span>Đang kiểm tra link chia sẻ...</span>
              </div>
            ) : existingShare ? (
              /* ĐÃ CÓ LINK CHIA SẺ */
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="share-deck-url-input"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300"
                    >
                      <Link2 className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" aria-hidden="true" />
                      <span>Đường link công khai</span>
                    </label>
                    <Badge variant="success">Đang chia sẻ</Badge>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="share-deck-url-input"
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-[#0F172A] focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-slate-900/70 dark:text-slate-100"
                    />
                    <Button
                      variant={copied ? 'success' : 'primary'}
                      size="sm"
                      onClick={() => void handleCopyLink()}
                      className="shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Sao chép link</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Thông tin lần cập nhật gần nhất */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      Cập nhật gần nhất:{' '}
                      <strong className="text-[#0F172A] dark:text-[#F8FAFC]">
                        {formatShareTimestamp(existingShare.updatedAt)}
                      </strong>
                    </span>
                  </span>
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Bản công khai: {existingShare.cardCount} thẻ
                  </span>
                </div>

                {!validation.valid && validation.reason && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{validation.reason}</span>
                  </div>
                )}

                {actionError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{actionError}</span>
                  </div>
                )}

                {/* Hành động: Xem trước & Cập nhật */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => {
                      onClose();
                      navigate(`/share/${existingShare.id}`);
                    }}
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>Mở trang xem trước</span>
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!isOnline || isBusy || !validation.valid}
                    onClick={() => void handlePublish()}
                  >
                    {isPublishing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Đang cập nhật...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>Cập nhật bản chia sẻ</span>
                      </>
                    )}
                  </Button>
                </div>

                {/* Thu hồi link (xác nhận ngay trong modal, không dùng window.confirm) */}
                <div className="border-t border-[#E2E8F0] pt-3.5 dark:border-[#334155]">
                  {confirmRevoke ? (
                    <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50/80 p-3.5 dark:border-red-500/30 dark:bg-red-500/10">
                      <p className="text-xs font-semibold leading-relaxed text-red-800 dark:text-red-200">
                        Bạn chắc chắn muốn thu hồi link này? Người có link sẽ không còn xem được bản chia sẻ nữa (bộ từ gốc của bạn không bị ảnh hưởng).
                      </p>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isRevoking}
                          onClick={() => setConfirmRevoke(false)}
                        >
                          Giữ lại
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={!isOnline || isRevoking}
                          onClick={() => void handleConfirmRevoke()}
                        >
                          {isRevoking ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>Đang thu hồi...</span>
                            </>
                          ) : (
                            <>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              <span>Xác nhận thu hồi</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!isOnline || isBusy}
                      onClick={() => setConfirmRevoke(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#EF4444] transition-colors hover:bg-red-50 disabled:pointer-events-none disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thu hồi link chia sẻ</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* CHƯA CÓ LINK CHIA SẺ */
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50/80 p-3.5 text-xs leading-relaxed text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-200">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Tiến độ học SRS, chuỗi Streak và ghi chú tài khoản cá nhân sẽ không được chia sẻ. Chỉ nội dung từ vựng thuần của bộ từ được công khai qua link.
                  </span>
                </div>

                {!validation.valid && validation.reason && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{validation.reason}</span>
                  </div>
                )}

                {actionError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{actionError}</span>
                  </div>
                )}

                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  disabled={!isOnline || isBusy || !validation.valid}
                  onClick={() => void handlePublish()}
                >
                  {isPublishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang tạo link chia sẻ...</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>Tạo link chia sẻ</span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Share2,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  deleteSharedDeck,
  getSharedDecksByOwner,
} from '../../services/share.service';
import type { SharedDeck } from '../../types';
import { buildShareUrl, formatShareTimestamp } from '../../utils/share';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { useToast } from '../ui/Toast';

async function copyShareUrl(url: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      // Fallback sang execCommand
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = url;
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

export function SharedDecksSection() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, isFirebaseConfigured, isOnline } = useAuth();

  const [sharedDecks, setSharedDecks] = useState<SharedDeck[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const loadSharedDecks = useCallback(async () => {
    if (!user || !isFirebaseConfigured) return;

    if (!isOnline) {
      setErrorMessage(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const items = await getSharedDecksByOwner(user.uid);
      setSharedDecks(items);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Không thể tải danh sách các bộ từ đã chia sẻ.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [isFirebaseConfigured, isOnline, user]);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) {
      setSharedDecks([]);
      setConfirmRevokeId(null);
      return;
    }
    void loadSharedDecks();
  }, [isFirebaseConfigured, loadSharedDecks, user]);

  if (!user || !isFirebaseConfigured) {
    return null;
  }

  const handleCopy = async (shareId: string) => {
    const url = buildShareUrl(shareId);
    const ok = await copyShareUrl(url);
    if (ok) {
      setCopiedId(shareId);
      showToast('Đã sao chép link chia sẻ!', 'success');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === shareId ? null : prev));
      }, 2000);
    } else {
      showToast('Không thể sao chép link. Vui lòng thử lại.', 'warning');
    }
  };

  const handleConfirmRevoke = async (item: SharedDeck) => {
    if (!isOnline || revokingId) return;

    setRevokingId(item.id);
    try {
      await deleteSharedDeck(item.id);
      setSharedDecks((prev) => prev.filter((entry) => entry.id !== item.id));
      setConfirmRevokeId(null);
      showToast(`Đã thu hồi link chia sẻ bộ "${item.title}".`, 'info');
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Không thể thu hồi link chia sẻ.',
        'error',
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Share2
            className="h-5 w-5 text-[#4F46E5] dark:text-indigo-400"
            aria-hidden="true"
          />
          <h2 className="text-base font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Các bộ từ đã chia sẻ
          </h2>
          {!isLoading && (
            <Badge variant="neutral">{sharedDecks.length}</Badge>
          )}
        </div>

        <button
          type="button"
          disabled={!isOnline || isLoading}
          onClick={() => void loadSharedDecks()}
          aria-label="Làm mới danh sách bộ từ đã chia sẻ"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0F172A] disabled:pointer-events-none disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Làm mới</span>
        </button>
      </div>

      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
          <span>
            Bạn đang ngoại tuyến. Hãy kết nối Internet để tải hoặc thu hồi các link chia sẻ.
          </span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50/90 p-3.5 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!isOnline || isLoading}
            onClick={() => void loadSharedDecks()}
          >
            Thử lại
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] py-6 text-sm font-semibold text-slate-500 dark:border-[#334155] dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" aria-hidden="true" />
          <span>Đang tải danh sách link chia sẻ...</span>
        </div>
      ) : sharedDecks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-slate-50/60 px-4 py-6 text-center dark:border-[#334155] dark:bg-slate-800/40">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Bạn chưa chia sẻ bộ từ nào.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Mở bất kỳ bộ từ nào của bạn và bấm nút <strong>Chia sẻ</strong> để tạo link công khai gửi cho bạn bè.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sharedDecks.map((item) => {
            const isCopied = copiedId === item.id;
            const isConfirming = confirmRevokeId === item.id;
            const isDeleting = revokingId === item.id;

            return (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-slate-50/75 p-3.5 sm:p-4 dark:border-[#334155] dark:bg-slate-800/50"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-extrabold text-[#0F172A] sm:text-base dark:text-[#F8FAFC]">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] dark:text-indigo-300">
                        <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.cardCount} thẻ</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cập nhật: {formatShareTimestamp(item.updatedAt)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    <Button
                      variant={isCopied ? 'success' : 'secondary'}
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => void handleCopy(item.id)}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sao chép link</span>
                        </>
                      )}
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isDeleting}
                      onClick={() => navigate(`/share/${item.id}`)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mở</span>
                    </Button>

                    <button
                      type="button"
                      disabled={!isOnline || isDeleting}
                      onClick={() =>
                        setConfirmRevokeId(isConfirming ? null : item.id)
                      }
                      aria-label={`Thu hồi link chia sẻ ${item.title}`}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold text-[#EF4444] transition-colors hover:bg-red-50 disabled:pointer-events-none disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thu hồi</span>
                    </button>
                  </div>
                </div>

                {isConfirming && (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-red-200 bg-red-50/90 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-red-500/30 dark:bg-red-500/10">
                    <p className="text-xs font-semibold text-red-800 dark:text-red-200">
                      Xác nhận thu hồi link này? Người khác sẽ không mở được trang chia sẻ nữa.
                    </p>
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => setConfirmRevokeId(null)}
                      >
                        Hủy
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={!isOnline || isDeleting}
                        onClick={() => void handleConfirmRevoke(item)}
                      >
                        {isDeleting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            <span>Đang thu hồi...</span>
                          </>
                        ) : (
                          <span>Thu hồi link</span>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

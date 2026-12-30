import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookMarked,
  BookmarkPlus,
  Clock,
  CloudOff,
  Info,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles,
  User,
  WifiOff,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AudioButton } from '../components/study/AudioButton';
import { FuriganaText } from '../components/study/FuriganaText';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useSpeech } from '../hooks/useSpeech';
import {
  getSharedDeckById,
  ShareServiceError,
} from '../services/share.service';
import { storageService } from '../services/storage';
import type { SharedDeck } from '../types';
import { stripFurigana } from '../utils/furigana';
import { buildClonedCardInput, formatShareTimestamp } from '../utils/share';

const INITIAL_VISIBLE_CARDS = 40;
const LOAD_MORE_STEP = 40;

type PageState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string; isConfigError: boolean }
  | { status: 'ready'; deck: SharedDeck };

export function SharedDeckPage() {
  const { shareId } = useParams<{ shareId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, storageMode, isFirebaseConfigured } = useAuth();
  const { isSupported, activeKey, notice, speak, cancel } = useSpeech();

  const [pageState, setPageState] = useState<PageState>({ status: 'loading' });
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_CARDS);
  const [isSaving, setIsSaving] = useState(false);

  const fetchSharedDeck = useCallback(async () => {
    if (!shareId || !shareId.trim()) {
      setPageState({ status: 'not-found' });
      return;
    }

    if (!isFirebaseConfigured) {
      setPageState({
        status: 'error',
        isConfigError: true,
        message:
          'Ứng dụng chưa cấu hình Firebase (.env.local) nên chưa thể tải bộ từ chia sẻ từ Cloud.',
      });
      return;
    }

    setPageState({ status: 'loading' });
    setVisibleCount(INITIAL_VISIBLE_CARDS);

    try {
      const found = await getSharedDeckById(shareId);
      if (!found) {
        setPageState({ status: 'not-found' });
        return;
      }
      setPageState({ status: 'ready', deck: found });
    } catch (error) {
      const isConfigError =
        error instanceof ShareServiceError && error.code === 'not-configured';
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể tải bộ từ được chia sẻ. Vui lòng kiểm tra kết nối mạng và thử lại.';
      setPageState({ status: 'error', message, isConfigError });
    }
  }, [isFirebaseConfigured, shareId]);

  useEffect(() => {
    void fetchSharedDeck();
  }, [fetchSharedDeck]);

  const handleSaveToLibrary = async (sharedDeck: SharedDeck) => {
    if (isSaving) return;

    setIsSaving(true);
    let createdDeckId: string | null = null;
    try {
      const newDeck = await storageService.createDeck({
        title: sharedDeck.title,
        description: sharedDeck.description,
      });
      createdDeckId = newDeck.id;

      if (sharedDeck.cards.length > 0) {
        const clonedInputs = sharedDeck.cards.map(buildClonedCardInput);
        await storageService.createCards(newDeck.id, clonedInputs);
      }

      cancel();
      showToast('Đã lưu bộ từ vào kho của bạn!', 'success');
      navigate(`/decks/${newDeck.id}`);
    } catch {
      if (createdDeckId) {
        try {
          await storageService.deleteDeck(createdDeckId);
        } catch {
          // Bỏ qua nếu dọn dẹp thất bại
        }
      }
      showToast('Không thể lưu bộ từ lúc này. Vui lòng thử lại.', 'error');
      setIsSaving(false);
    }
  };

  if (pageState.status === 'loading') {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Đang tải bộ từ được chia sẻ">
        <Card className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
            <span>Đang tải bộ từ được chia sẻ...</span>
          </div>
          <div className="h-8 w-2/3 animate-pulse rounded-[10px] bg-[var(--bg-subtle)]" />
          <div className="h-4 w-full max-w-md animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-11 w-full max-w-xs animate-pulse rounded-[12px] bg-[var(--bg-subtle)]" />
        </Card>
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl bg-[var(--bg-subtle)]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (pageState.status === 'not-found') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6"
      >
        <Card padding="lg" className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
            <Share2 className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Không tìm thấy bộ từ được chia sẻ
            </h1>
            <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)]">
              Đường link này không tồn tại hoặc đã được người tạo thu hồi chia sẻ.
            </p>
          </div>
          <div className="pt-1">
            <Button variant="primary" size="md" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Về Trang chủ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  if (pageState.status === 'error') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6"
      >
        <Card padding="lg" className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--warning-tint)] text-[var(--warning)]">
            {pageState.isConfigError ? (
              <CloudOff className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <WifiOff className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Không thể mở bộ từ chia sẻ
            </h1>
            <p className="mx-auto max-w-md text-sm text-[var(--ink-secondary)]">
              {pageState.message}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Button
              variant="primary"
              size="md"
              onClick={() => void fetchSharedDeck()}
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Thử lại</span>
            </Button>
            <Button variant="secondary" size="md" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Về Trang chủ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  const { deck: sharedDeck } = pageState;
  const isOwner = Boolean(user && user.uid === sharedDeck.ownerUid);
  const visibleCards = sharedDeck.cards.slice(0, visibleCount);
  const remainingCount = sharedDeck.cards.length - visibleCards.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-7"
    >
      <div>
        <Link
          to="/"
          onClick={cancel}
          className="kf-focus-ring kf-hover-subtle inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Về Trang chủ KanaFlow</span>
        </Link>
      </div>

      {/* Header bộ từ chia sẻ */}
      <Card className="space-y-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary">
                <Share2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Bộ từ chia sẻ
              </Badge>
              <Badge variant="neutral" className="font-mono-num">
                <BookMarked className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {sharedDeck.cards.length} từ
              </Badge>
              {isOwner && (
                <Badge variant="success">
                  <Sparkles className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  Bạn là người tạo link này
                </Badge>
              )}
            </div>

            <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
              {sharedDeck.title}
            </h1>

            {sharedDeck.description && (
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
                {sharedDeck.description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Chia sẻ bởi{' '}
                  <strong className="font-medium text-[var(--ink-primary)]">
                    {sharedDeck.ownerName}
                  </strong>
                </span>
              </span>
              <span className="font-mono-num inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Cập nhật: {formatShareTimestamp(sharedDeck.updatedAt)}</span>
              </span>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 lg:w-auto lg:min-w-[240px]">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={isSaving}
              onClick={() => void handleSaveToLibrary(sharedDeck)}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                  <span>Đang lưu bộ từ...</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Lưu về kho từ của tôi</span>
                </>
              )}
            </Button>

            {storageMode === 'local' && (
              <p className="text-center text-xs text-[var(--ink-muted)]">
                Đang lưu tạm trên thiết bị này (đăng nhập để đồng bộ Cloud)
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Danh sách xem trước từ vựng */}
      <section aria-label="Xem trước danh sách từ vựng" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
            Xem trước từ vựng{' '}
            <span className="font-mono-num text-sm font-normal text-[var(--ink-muted)]">
              ({visibleCards.length}/{sharedDeck.cards.length})
            </span>
          </h2>
          <span className="text-xs text-[var(--ink-muted)]">
            Khi lưu về, mọi thẻ sẽ bắt đầu ở trạng thái Mới
          </span>
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[10px] border border-[var(--warning-border)] bg-[var(--warning-tint)] px-3.5 py-2 text-xs font-medium text-[var(--warning)]"
          >
            <Info className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <div className="space-y-3">
          {visibleCards.map((card, index) => {
            const displayWord = card.furigana || card.kanji || card.kana;
            const speechText = stripFurigana(displayWord);
            const audioKey = `shared-card-${index}`;

            return (
              <Card
                key={`${card.kana}-${card.meaning}-${index}`}
                padding="sm"
                className="space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <FuriganaText
                      text={displayWord}
                      showFurigana
                      className="text-xl font-medium text-[var(--ink-primary)]"
                      rtClassName="text-[0.52em] font-normal text-[var(--accent)]"
                    />

                    <AudioButton
                      rate={1.0}
                      size="sm"
                      showLabel={false}
                      disabled={!isSupported}
                      isPlaying={activeKey === audioKey}
                      onPlay={() => speak(speechText, 1.0, audioKey)}
                      ariaLabel={`Nghe phát âm ${speechText}`}
                      title={notice ?? `Nghe phát âm ${speechText} (1.0x)`}
                    />

                    {card.hanViet && (
                      <Badge variant="warning" className="tracking-wider uppercase">
                        {card.hanViet}
                      </Badge>
                    )}
                  </div>

                  {card.partOfSpeech && (
                    <Badge variant="neutral">{card.partOfSpeech}</Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <p className="text-[15px] font-semibold text-[var(--accent)]">
                    {card.meaning}
                  </p>
                  {card.romaji && (
                    <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                      {card.romaji}
                    </span>
                  )}
                </div>

                {card.exampleJp && (
                  <div className="rounded-[10px] border-l-2 border-[var(--accent)]/35 bg-[var(--bg-subtle)]/75 py-2.5 pr-3.5 pl-3.5 text-sm">
                    <FuriganaText
                      text={card.exampleJp}
                      showFurigana
                      as="p"
                      className="font-normal text-[var(--ink-primary)]"
                      rtClassName="text-[0.58em] font-normal text-[var(--ink-muted)]"
                    />
                    {card.exampleVi && (
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {card.exampleVi}
                      </p>
                    )}
                  </div>
                )}

                {card.note && (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Ghi chú: {card.note}
                  </p>
                )}
              </Card>
            );
          })}
        </div>

        {remainingCount > 0 && (
          <div className="flex justify-center pt-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                setVisibleCount((prev) => prev + LOAD_MORE_STEP)
              }
            >
              Xem thêm ({remainingCount} từ còn lại)
            </Button>
          </div>
        )}
      </section>
    </motion.div>
  );
}

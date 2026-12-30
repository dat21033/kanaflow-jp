import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Keyboard,
  Layers,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CardEditorModal } from '../components/deck/CardEditorModal';
import { DeckFormModal } from '../components/deck/DeckFormModal';
import { ExportModal } from '../components/deck/ExportModal';
import { ImportModal } from '../components/deck/ImportModal';
import { ShareDeckModal } from '../components/share/ShareDeckModal';
import { AudioButton } from '../components/study/AudioButton';
import { FuriganaText } from '../components/study/FuriganaText';
import { Badge, type BadgeVariant } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useSpeech } from '../hooks/useSpeech';
import { storageService } from '../services/storage';
import type {
  Card as VocabCard,
  CardStatus,
  Deck,
  ImportCardInput,
  StudyMode,
} from '../types';
import { cn } from '../utils/cn';
import { stripFurigana } from '../utils/furigana';
import { formatNextReviewLabel, isCardDue } from '../utils/srs';

const STATUS_META: Record<CardStatus, { label: string; variant: BadgeVariant }> = {
  new: { label: 'Mới', variant: 'primary' },
  learning: { label: 'Đang học', variant: 'warning' },
  review: { label: 'Đang ôn', variant: 'default' },
  mastered: { label: 'Đã thuộc', variant: 'success' },
};

const SECONDARY_MODES: Array<{
  mode: StudyMode;
  label: string;
  description: string;
  icon: typeof Clock;
}> = [
  {
    mode: 'srs',
    label: 'Ôn SRS',
    description: 'Ôn các từ đến hạn',
    icon: Clock,
  },
  {
    mode: 'flashcard',
    label: 'Flashcard',
    description: 'Lật thẻ ghi nhớ nhanh',
    icon: Layers,
  },
  {
    mode: 'quiz',
    label: 'Trắc nghiệm',
    description: 'Chọn đáp án đúng',
    icon: ListChecks,
  },
  {
    mode: 'typing',
    label: 'Gõ từ',
    description: 'Luyện gõ tiếng Nhật',
    icon: Keyboard,
  },
];

export function DeckDetailPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { storageVersion } = useAuth();
  const { isSupported, activeKey, notice, speak, cancel } = useSpeech();

  const [deck, setDeck] = useState<Deck | null>(null);
  const [allDecks, setAllDecks] = useState<Deck[]>([]);
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [cardEditorOpen, setCardEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<VocabCard | null>(null);
  const [deletingCard, setDeletingCard] = useState<VocabCard | null>(null);
  const [isDeletingCard, setIsDeletingCard] = useState(false);

  const [deckFormOpen, setDeckFormOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [confirmDeleteDeckOpen, setConfirmDeleteDeckOpen] = useState(false);
  const [isDeletingDeck, setIsDeletingDeck] = useState(false);

  const loadDeckData = useCallback(async () => {
    if (!deckId) {
      setDeck(null);
      setCards([]);
      setIsLoading(false);
      return;
    }

    try {
      const [foundDeck, loadedDecks] = await Promise.all([
        storageService.getDeckById(deckId),
        storageService.getDecks(),
      ]);

      setAllDecks(loadedDecks);
      setDeck(foundDeck);

      if (foundDeck) {
        const loadedCards = await storageService.getCardsByDeck(foundDeck.id);
        setCards(loadedCards);
      } else {
        setCards([]);
      }
    } catch {
      showToast('Không thể tải dữ liệu bộ từ.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [deckId, showToast]);

  useEffect(() => {
    setIsLoading(true);
    void loadDeckData();
  }, [loadDeckData, storageVersion]);

  const srsStats = useMemo(() => {
    const now = Date.now();
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    let masteredCount = 0;
    let dueCount = 0;

    for (const card of cards) {
      if (card.srs.status === 'new') newCount += 1;
      else if (card.srs.status === 'learning') learningCount += 1;
      else if (card.srs.status === 'review') reviewCount += 1;
      else if (card.srs.status === 'mastered') masteredCount += 1;

      if (isCardDue(card, now)) {
        dueCount += 1;
      }
    }

    return {
      newCount,
      learningCount,
      reviewCount,
      masteredCount,
      dueCount,
    };
  }, [cards]);

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return cards;
    return cards.filter(
      (card) =>
        card.kanji.toLowerCase().includes(query) ||
        card.kana.toLowerCase().includes(query) ||
        card.romaji.toLowerCase().includes(query) ||
        card.hanViet.toLowerCase().includes(query) ||
        card.meaning.toLowerCase().includes(query),
    );
  }, [cards, searchQuery]);

  const goToStudy = (mode: StudyMode) => {
    if (!deck) return;
    cancel();
    navigate(`/study/${deck.id}?mode=${mode}`);
  };

  const handleSaveCard = async (input: ImportCardInput) => {
    if (!deck) return;
    if (editingCard) {
      await storageService.updateCard(deck.id, editingCard.id, input);
      showToast(`Đã cập nhật thẻ "${input.kanji || input.kana}".`, 'success');
    } else {
      await storageService.createCard(deck.id, input);
      showToast(`Đã thêm thẻ "${input.kanji || input.kana}".`, 'success');
    }
    await loadDeckData();
  };

  const handleConfirmDeleteCard = async () => {
    if (!deck || !deletingCard) return;
    setIsDeletingCard(true);
    try {
      const label = deletingCard.kanji || deletingCard.kana;
      await storageService.deleteCard(deck.id, deletingCard.id);
      setDeletingCard(null);
      await loadDeckData();
      showToast(`Đã xóa thẻ "${label}".`, 'info');
    } catch {
      showToast('Không thể xóa thẻ. Vui lòng thử lại.', 'error');
    } finally {
      setIsDeletingCard(false);
    }
  };

  const handleUpdateDeck = async (data: { title: string; description: string }) => {
    if (!deck) return;
    await storageService.updateDeck(deck.id, data);
    await loadDeckData();
    showToast(`Đã cập nhật thông tin bộ "${data.title}".`, 'success');
  };

  const handleConfirmDeleteDeck = async () => {
    if (!deck) return;
    setIsDeletingDeck(true);
    try {
      const title = deck.title;
      await storageService.deleteDeck(deck.id);
      showToast(`Đã xóa bộ từ "${title}".`, 'info');
      navigate('/');
    } catch {
      showToast('Không thể xóa bộ từ. Vui lòng thử lại.', 'error');
      setIsDeletingDeck(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-52 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-32 animate-pulse rounded-2xl bg-[var(--bg-subtle)]" />
      </div>
    );
  }

  if (!deck) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6"
      >
        <Card padding="lg" className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
            <BookOpen className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Không tìm thấy bộ từ vựng
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Bộ từ này có thể đã bị xóa hoặc đường dẫn không tồn tại.
            </p>
          </div>
          <div className="pt-1">
            <Button variant="primary" size="md" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Quay lại Trang chủ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-7"
    >
      {/* Thanh điều hướng quay lại */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          onClick={cancel}
          className="kf-focus-ring kf-hover-subtle inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Trang chủ</span>
        </Link>

        <button
          type="button"
          onClick={() => setConfirmDeleteDeckOpen(true)}
          className="kf-focus-ring inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-tint)] hover:text-[var(--danger)]"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Xóa bộ từ</span>
        </button>
      </div>

      {/* Header bộ từ, Phân bổ SRS & Chế độ học */}
      <Card className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="neutral" className="font-mono-num">
                <BookMarked className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {cards.length} từ
              </Badge>
              <Badge variant="success" className="font-mono-num">
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {srsStats.masteredCount} đã thuộc
              </Badge>
              {srsStats.dueCount > 0 && (
                <Badge variant="warning" className="font-mono-num">
                  <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  {srsStats.dueCount} đến hạn
                </Badge>
              )}
            </div>
            <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
              {deck.title}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-[15px]">
              {deck.description || 'Chưa có mô tả cho bộ từ vựng này.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setEditingCard(null);
                setCardEditorOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Thêm từ</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setImportModalOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Nhập từ</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setExportModalOpen(true)}
              disabled={cards.length === 0}
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Xuất</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShareModalOpen(true)}
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Chia sẻ</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeckFormOpen(true)}
              aria-label="Sửa thông tin bộ từ"
              title="Sửa thông tin bộ từ"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Sửa</span>
            </Button>
          </div>
        </div>

        {/* Thanh phân bổ trạng thái thẻ (Hairline strip, không lồng card) */}
        <div
          aria-label="Phân bổ trạng thái học của bộ từ"
          className="grid grid-cols-2 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 sm:grid-cols-5 sm:divide-x sm:divide-y-0"
        >
          <div className="px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Mới</p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--accent)]">
              {srsStats.newCount}
            </p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Đang học
            </p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--warning)]">
              {srsStats.learningCount}
            </p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Đang ôn
            </p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--ink-primary)]">
              {srsStats.reviewCount}
            </p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Đã thuộc
            </p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--success)]">
              {srsStats.masteredCount}
            </p>
          </div>
          <div className="col-span-2 bg-[var(--warning-tint)]/65 px-3.5 py-2.5 sm:col-span-1">
            <p className="text-[11px] font-medium text-[var(--warning)]">
              Đến hạn hôm nay
            </p>
            <p className="font-mono-num mt-0.5 text-lg font-semibold text-[var(--warning)]">
              {srsStats.dueCount}
            </p>
          </div>
        </div>

        {/* Cụm chế độ học (Single dominant CTA + 4 chế độ phụ tinh gọn) */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <button
            type="button"
            onClick={() => goToStudy('guided')}
            className="kf-focus-ring flex w-full cursor-pointer items-center justify-between gap-4 rounded-[14px] bg-[var(--accent)] px-5 py-4 text-left text-[var(--accent-ink)] shadow-[0_1px_2px_rgba(44,42,38,0.12)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--accent-hover)] active:scale-[0.99] sm:px-6"
          >
            <span className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-white/14 dark:bg-black/14">
                <Sparkles className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>
                <span className="font-display block text-[15px] font-semibold sm:text-base">
                  Học bài mới theo lộ trình
                </span>
                <span className="block text-xs opacity-85">
                  Flashcard → Trắc nghiệm → Gõ từ theo từng cụm 5–7 từ
                </span>
              </span>
            </span>
            <span className="font-mono-num shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs font-medium dark:bg-black/15">
              {srsStats.newCount > 0
                ? `${srsStats.newCount} từ mới`
                : 'Đã học hết'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SECONDARY_MODES.map(({ mode, label, description, icon: Icon }) => {
              const isSrsBtn = mode === 'srs';
              const hasDue = isSrsBtn && srsStats.dueCount > 0;

              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => goToStudy(mode)}
                  className={cn(
                    'kf-focus-ring flex cursor-pointer flex-col items-start justify-start gap-2 rounded-[14px] border px-4 py-3.5 text-left transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]',
                    hasDue
                      ? 'border-[var(--warning-border)] bg-[var(--warning-tint)]/75 hover:bg-[var(--warning-tint)]'
                      : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-[8px]',
                        hasDue
                          ? 'bg-[var(--bg-surface)]/80 text-[var(--warning)]'
                          : 'bg-[var(--accent-tint)] text-[var(--accent)]',
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>

                    {isSrsBtn && (
                      <Badge
                        variant={hasDue ? 'warning' : 'neutral'}
                        className="font-mono-num px-2 py-0.5 text-[11px]"
                      >
                        {srsStats.dueCount}
                      </Badge>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-display block text-sm font-semibold text-[var(--ink-primary)]">
                      {label}
                    </span>
                    <span className="block text-xs text-[var(--ink-muted)]">
                      {description}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Ô tìm kiếm & Danh sách từ vựng */}
      <section aria-label="Danh sách từ vựng trong bộ" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
            Danh sách từ vựng{' '}
            <span className="font-mono-num text-sm font-normal text-[var(--ink-muted)]">
              ({filteredCards.length}/{cards.length})
            </span>
          </h2>

          {cards.length > 0 && (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Tìm Kanji, Kana, Romaji, nghĩa..."
                aria-label="Tìm kiếm từ vựng"
                className="kf-input py-2 pr-3.5 pl-10 text-sm"
              />
            </div>
          )}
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
          {cards.length === 0 ? (
            <Card className="space-y-4 py-10 text-center">
              <p className="text-sm text-[var(--ink-secondary)]">
                Bộ từ này chưa có thẻ từ vựng nào. Hãy thêm từ lẻ hoặc nhập hàng
                loạt từ Gemini / JSON / CSV.
              </p>
              <div className="flex flex-col justify-center gap-2.5 sm:flex-row">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setEditingCard(null);
                    setCardEditorOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Thêm từ lẻ</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setImportModalOpen(true)}
                >
                  <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Nhập từ vựng</span>
                </Button>
              </div>
            </Card>
          ) : filteredCards.length === 0 ? (
            <Card className="py-8 text-center text-sm text-[var(--ink-secondary)]">
              Không tìm thấy từ vựng phù hợp với từ khóa &ldquo;{searchQuery}
              &rdquo;.
            </Card>
          ) : (
            filteredCards.map((card) => {
              const statusMeta = STATUS_META[card.srs.status];
              const cardIsDue = isCardDue(card);
              const nextReviewLabel = formatNextReviewLabel(card.srs);
              const displayWord = card.furigana || card.kanji || card.kana;
              const speechText = stripFurigana(displayWord);
              const audioKey = `deck-card-${card.id}`;

              return (
                <Card key={card.id} padding="sm" className="group space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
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

                    <div className="flex flex-wrap items-center gap-1.5">
                      {card.partOfSpeech && (
                        <Badge variant="neutral">{card.partOfSpeech}</Badge>
                      )}
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>

                      <div className="kf-hover-deck-actions ml-0.5 flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCard(card);
                            setCardEditorOpen(true);
                          }}
                          aria-label={`Sửa thẻ ${card.kanji || card.kana}`}
                          title="Sửa thẻ"
                          className="kf-focus-ring kf-hover-subtle flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCard(card)}
                          aria-label={`Xóa thẻ ${card.kanji || card.kana}`}
                          title="Xóa thẻ"
                          className="kf-focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-tint)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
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

                    <span
                      className={cn(
                        'font-mono-num inline-flex items-center gap-1 text-xs',
                        cardIsDue
                          ? 'font-medium text-[var(--warning)]'
                          : 'text-[var(--ink-muted)]',
                      )}
                    >
                      <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>{nextReviewLabel}</span>
                    </span>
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
                </Card>
              );
            })
          )}
        </div>
      </section>

      {/* Modals */}
      <CardEditorModal
        isOpen={cardEditorOpen}
        onClose={() => setCardEditorOpen(false)}
        initialCard={editingCard}
        onSave={handleSaveCard}
      />

      <DeckFormModal
        isOpen={deckFormOpen}
        onClose={() => setDeckFormOpen(false)}
        initialDeck={deck}
        onSubmit={handleUpdateDeck}
      />

      <ImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        decks={allDecks}
        defaultDeckId={deck.id}
        onImported={(summary) => {
          if (summary.deckId !== deck.id) {
            navigate(`/decks/${summary.deckId}`);
          } else {
            void loadDeckData();
          }
        }}
      />

      <ExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        deck={deck}
        cards={cards}
      />

      <ShareDeckModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        deck={deck}
        cards={cards}
        onOpenExport={() => setExportModalOpen(true)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingCard)}
        title="Xóa thẻ từ vựng?"
        description={`Bạn có chắc muốn xóa thẻ "${deletingCard?.kanji || deletingCard?.kana || ''}" (${deletingCard?.meaning || ''}) khỏi bộ từ này?`}
        confirmLabel="Xóa thẻ"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={isDeletingCard}
        onConfirm={() => void handleConfirmDeleteCard()}
        onCancel={() => setDeletingCard(null)}
      />

      <ConfirmDialog
        isOpen={confirmDeleteDeckOpen}
        title="Xóa toàn bộ bộ từ này?"
        description={`Bộ "${deck.title}" cùng toàn bộ ${cards.length} thẻ bên trong sẽ bị xóa vĩnh viễn.`}
        confirmLabel="Xóa bộ từ"
        cancelLabel="Giữ lại"
        variant="danger"
        isLoading={isDeletingDeck}
        onConfirm={() => void handleConfirmDeleteDeck()}
        onCancel={() => setConfirmDeleteDeckOpen(false)}
      />
    </motion.div>
  );
}

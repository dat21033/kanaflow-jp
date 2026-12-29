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
        <Card className="h-52 animate-pulse bg-slate-100/80 dark:bg-slate-800/60" />
        <Card className="h-32 animate-pulse bg-slate-100/80 dark:bg-slate-800/60" />
      </div>
    );
  }

  if (!deck) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <Card padding="lg" className="space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <BookOpen className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              Không tìm thấy bộ từ vựng
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Bộ từ này có thể đã bị xóa hoặc đường dẫn không tồn tại.
            </p>
          </div>
          <div className="pt-1">
            <Button variant="primary" size="md" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Trang chủ</span>
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Thanh điều hướng quay lại */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/"
          onClick={cancel}
          className="inline-flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại Trang chủ</span>
        </Link>

        <button
          type="button"
          onClick={() => setConfirmDeleteDeckOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-500 transition-colors hover:bg-red-50 hover:text-[#EF4444] dark:text-slate-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Xóa bộ từ</span>
        </button>
      </div>

      {/* Header bộ từ, Phân bổ SRS & Nút hành động */}
      <Card className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                {cards.length} từ vựng
              </Badge>
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {srsStats.masteredCount} đã thuộc
              </Badge>
              {srsStats.dueCount > 0 && (
                <Badge variant="warning">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {srsStats.dueCount} đến hạn hôm nay
                </Badge>
              )}
            </div>
            <h1 className="pt-1 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
              {deck.title}
            </h1>
            <p className="max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
              {deck.description || 'Chưa có mô tả cho bộ từ vựng này.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingCard(null);
                setCardEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm từ lẻ</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setImportModalOpen(true)}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Nhập thêm từ</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setExportModalOpen(true)}
              disabled={cards.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Xuất file</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShareModalOpen(true)}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Chia sẻ</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeckFormOpen(true)}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Sửa bộ</span>
            </Button>
          </div>
        </div>

        {/* Thanh tóm tắt phân bổ trạng thái thẻ */}
        <div
          aria-label="Phân bổ trạng thái học của bộ từ"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-5"
        >
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3 py-2.5 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Mới
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#4F46E5] dark:text-indigo-300">
              {srsStats.newCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3 py-2.5 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Đang học
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#F59E0B]">
              {srsStats.learningCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3 py-2.5 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Đang ôn
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-700 dark:text-slate-200">
              {srsStats.reviewCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/80 px-3 py-2.5 dark:border-[#334155] dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Đã thuộc
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#22C55E]">
              {srsStats.masteredCount}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2.5 sm:col-span-1 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Đến hạn hôm nay
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
              {srsStats.dueCount}
            </p>
          </div>
        </div>

        {/* Cụm 5 nút chế độ học với số liệu sống */}
        <div className="space-y-3 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
          <button
            type="button"
            onClick={() => goToStudy('guided')}
            className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border-b-4 border-[#3730A3] bg-[#4F46E5] px-5 py-4 text-left text-white transition-all duration-100 hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:mb-1 active:translate-y-1 active:border-b-0 sm:px-6 dark:border-[#312E81]"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-base font-extrabold">
                  Học bài mới theo lộ trình
                </span>
                <span className="block text-xs font-medium text-indigo-100">
                  Flashcard → Trắc nghiệm → Gõ từ theo từng cụm 5–7 từ
                </span>
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
              {srsStats.newCount > 0
                ? `${srsStats.newCount} từ mới`
                : 'Đã học hết'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SECONDARY_MODES.map(({ mode, label, description, icon: Icon }) => {
              const isSrsBtn = mode === 'srs';
              const hasDue = isSrsBtn && srsStats.dueCount > 0;

              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => goToStudy(mode)}
                  className={cn(
                    'flex cursor-pointer flex-col items-start justify-start gap-1.5 rounded-2xl border border-b-4 px-4 py-3.5 text-left transition-all duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:mb-[3px] active:translate-y-[3px] active:border-b',
                    hasDue
                      ? 'border-amber-300 border-b-amber-500 bg-amber-50/70 hover:bg-amber-50 dark:border-amber-500/40 dark:border-b-amber-600 dark:bg-amber-500/10 dark:hover:bg-amber-500/15'
                      : 'border-[#E2E8F0] border-b-slate-300 bg-white hover:bg-slate-50 dark:border-[#334155] dark:border-b-slate-950 dark:bg-[#1E293B] dark:hover:bg-slate-700/80',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-xl',
                        hasDue
                          ? 'bg-amber-100 text-[#F59E0B] dark:bg-amber-500/20'
                          : 'bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-400',
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>

                    {isSrsBtn && (
                      <Badge
                        variant={hasDue ? 'warning' : 'neutral'}
                        className="px-2 py-0.5 text-[11px]"
                      >
                        {srsStats.dueCount} đến hạn
                      </Badge>
                    )}
                  </div>
                  <span className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {label}
                  </span>
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    {description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Ô tìm kiếm & Danh sách từ vựng */}
      <section aria-label="Danh sách từ vựng trong bộ" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Danh sách từ vựng ({filteredCards.length}/{cards.length})
          </h2>

          {cards.length > 0 && (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Tìm Kanji, Kana, Romaji, nghĩa..."
                aria-label="Tìm kiếm từ vựng"
                className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2.5 pr-4 pl-10 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
            </div>
          )}
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <div className="space-y-3">
          {cards.length === 0 ? (
            <Card className="space-y-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Bộ từ này chưa có thẻ từ vựng nào. Hãy thêm từ lẻ hoặc nhập hàng
                loạt từ Gemini / JSON / CSV!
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
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Thêm từ lẻ</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setImportModalOpen(true)}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Nhập từ vựng</span>
                </Button>
              </div>
            </Card>
          ) : filteredCards.length === 0 ? (
            <Card className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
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
                <Card key={card.id} padding="sm" className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <FuriganaText
                        text={displayWord}
                        showFurigana
                        className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                        rtClassName="text-[0.55em] font-medium text-indigo-600/90 dark:text-indigo-300"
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
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-700 uppercase dark:bg-amber-500/15 dark:text-amber-300">
                          {card.hanViet}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {card.partOfSpeech && (
                        <Badge variant="neutral">{card.partOfSpeech}</Badge>
                      )}
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingCard(card);
                          setCardEditorOpen(true);
                        }}
                        aria-label={`Sửa thẻ ${card.kanji || card.kana}`}
                        title="Sửa thẻ"
                        className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#4F46E5] dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCard(card)}
                        aria-label={`Xóa thẻ ${card.kanji || card.kana}`}
                        title="Xóa thẻ"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-red-50 hover:text-[#EF4444] dark:text-slate-400 dark:hover:bg-red-500/15 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <p className="text-base font-bold text-[#4F46E5] dark:text-indigo-300">
                        {card.meaning}
                      </p>
                      {card.romaji && (
                        <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                          {card.romaji}
                        </span>
                      )}
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs font-semibold',
                        cardIsDue
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-400 dark:text-slate-500',
                      )}
                    >
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{nextReviewLabel}</span>
                    </span>
                  </div>

                  {card.exampleJp && (
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/70">
                      <FuriganaText
                        text={card.exampleJp}
                        showFurigana
                        as="p"
                        className="font-medium text-[#0F172A] dark:text-slate-100"
                        rtClassName="text-[0.62em] font-normal text-slate-500 dark:text-slate-400"
                      />
                      {card.exampleVi && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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

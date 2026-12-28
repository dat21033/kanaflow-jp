import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Info,
  Layers,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CardEditorModal } from '../components/deck/CardEditorModal';
import { Flashcard } from '../components/study/Flashcard';
import { StudyToolbar } from '../components/study/StudyToolbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useSpeech } from '../hooks/useSpeech';
import { storageService } from '../services/storage';
import type {
  Card as VocabCard,
  Deck,
  ImportCardInput,
  StudyMode,
} from '../types';
import { stripFurigana } from '../utils/furigana';
import type { SpeechRate } from '../utils/speech';

const MODE_META: Record<
  StudyMode,
  { label: string; upcomingStage?: string; description?: string }
> = {
  flashcard: {
    label: 'Flashcard',
  },
  guided: {
    label: 'Học theo lộ trình',
    upcomingStage: 'Giai đoạn 5',
    description:
      'Lộ trình 3 chặng (Flashcard → Trắc nghiệm → Gõ từ) theo cụm 5–7 từ sẽ được mở khóa ở Giai đoạn 5.',
  },
  srs: {
    label: 'Ôn tập SRS',
    upcomingStage: 'Giai đoạn 4',
    description:
      'Thuật toán nhắc ôn thông minh SM-2 theo lịch đến hạn sẽ được hoàn thiện ở Giai đoạn 4.',
  },
  quiz: {
    label: 'Trắc nghiệm',
    upcomingStage: 'Giai đoạn 4',
    description:
      'Chế độ trắc nghiệm 4 đáp án phản xạ nhanh sẽ ra mắt ở Giai đoạn 4.',
  },
  typing: {
    label: 'Gõ từ',
    upcomingStage: 'Giai đoạn 5',
    description:
      'Chế độ luyện gõ tiếng Nhật tự động chuyển Kana (WanaKana) sẽ mở ở Giai đoạn 5.',
  },
};

function parseStudyMode(rawMode: string | null): StudyMode {
  if (
    rawMode === 'guided' ||
    rawMode === 'srs' ||
    rawMode === 'flashcard' ||
    rawMode === 'quiz' ||
    rawMode === 'typing'
  ) {
    return rawMode;
  }
  return 'flashcard';
}

export function StudyPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const mode = parseStudyMode(searchParams.get('mode'));
  const isFlashcardMode = mode === 'flashcard';

  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const [showFurigana, setShowFurigana] = useState(true);
  const [showRomaji, setShowRomaji] = useState(false);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [audioRate, setAudioRate] = useState<SpeechRate>(1.0);

  const [editingCard, setEditingCard] = useState<VocabCard | null>(null);

  const { isSupported, activeKey, notice, speak, cancel } = useSpeech();

  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;

  const audioRateRef = useRef<SpeechRate>(audioRate);
  audioRateRef.current = audioRate;

  // Tải bộ từ, danh sách thẻ và cài đặt người dùng từ storageService
  useEffect(() => {
    let cancelled = false;
    setIsLoaded(false);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsCompleted(false);

    async function loadStudyData() {
      const [loadedSettings, loadedDeck] = await Promise.all([
        storageService.getSettings(),
        deckId ? storageService.getDeckById(deckId) : Promise.resolve(null),
      ]);

      if (cancelled) return;

      setShowFurigana(loadedSettings.showFurigana);
      setShowRomaji(loadedSettings.showRomaji);
      setAutoPlayAudio(loadedSettings.autoPlayAudio);
      setAudioRate(loadedSettings.audioRate);
      setDeck(loadedDeck);

      if (loadedDeck) {
        const loadedCards = await storageService.getCardsByDeck(loadedDeck.id);
        if (!cancelled) {
          setCards(loadedCards);
        }
      } else {
        setCards([]);
      }

      if (!cancelled) {
        setIsLoaded(true);
      }
    }

    void loadStudyData();
    return () => {
      cancelled = true;
    };
  }, [deckId]);

  const totalCards = cards.length;
  const currentCard = cards[currentIndex] ?? null;
  const currentCardId = currentCard?.id ?? null;

  const currentCardTextRef = useRef<string>('');
  currentCardTextRef.current = currentCard
    ? currentCard.furigana || currentCard.kana
    : '';

  const speakWord = useCallback(
    (cardId: string, text: string, rate: SpeechRate) => {
      const cleanText = stripFurigana(text);
      const key = rate === 0.75 ? `word-slow-${cardId}` : `word-normal-${cardId}`;
      speak(cleanText, rate, key);
    },
    [speak],
  );

  const speakExample = useCallback(
    (cardId: string, exampleJp: string, rate: SpeechRate) => {
      const cleanText = stripFurigana(exampleJp);
      if (!cleanText) return;
      const key =
        rate === 0.75 ? `example-slow-${cardId}` : `example-normal-${cardId}`;
      speak(cleanText, rate, key);
    },
    [speak],
  );

  // Tự động hủy âm thanh cũ và tự động đọc từ mới khi chuyển sang thẻ khác
  useEffect(() => {
    cancel();

    if (!isLoaded || !isFlashcardMode || isCompleted || !currentCardId) {
      return;
    }

    if (autoPlayRef.current && isSupported) {
      const timer = window.setTimeout(() => {
        speakWord(
          currentCardId,
          currentCardTextRef.current,
          audioRateRef.current,
        );
      }, 160);

      return () => {
        window.clearTimeout(timer);
        cancel();
      };
    }

    return () => {
      cancel();
    };
  }, [
    cancel,
    currentCardId,
    isCompleted,
    isFlashcardMode,
    isLoaded,
    isSupported,
    speakWord,
  ]);

  const handleClose = () => {
    cancel();
    if (deck) {
      navigate(`/decks/${deck.id}`);
    } else {
      navigate('/');
    }
  };

  const handleToggleFurigana = () => {
    setShowFurigana((prev) => {
      const next = !prev;
      void storageService.updateSettings({ showFurigana: next });
      return next;
    });
  };

  const handleToggleRomaji = () => {
    setShowRomaji((prev) => {
      const next = !prev;
      void storageService.updateSettings({ showRomaji: next });
      return next;
    });
  };

  const handleToggleAutoPlay = () => {
    setAutoPlayAudio((prev) => {
      const next = !prev;
      void storageService.updateSettings({ autoPlayAudio: next });
      return next;
    });
  };

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  const handlePrev = () => {
    if (currentIndex <= 0) return;
    cancel();
    setIsFlipped(false);
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    cancel();
    if (currentIndex >= totalCards - 1) {
      setIsFlipped(false);
      setIsCompleted(true);
      return;
    }
    setIsFlipped(false);
    setCurrentIndex((prev) => prev + 1);
  };

  const handleRestart = () => {
    cancel();
    setIsCompleted(false);
    setIsFlipped(false);
    setCurrentIndex(0);
  };

  const handleSwitchToFlashcard = () => {
    cancel();
    setIsCompleted(false);
    setIsFlipped(false);
    setCurrentIndex(0);
    setSearchParams({ mode: 'flashcard' }, { replace: true });
  };

  const handleSaveEditedCard = async (input: ImportCardInput) => {
    if (!deck || !editingCard) return;
    const updatedCard = await storageService.updateCard(
      deck.id,
      editingCard.id,
      input,
    );
    // Cập nhật trực tiếp mảng cards trong phiên học mà không làm mất vị trí currentIndex
    setCards((prev) =>
      prev.map((item) => (item.id === updatedCard.id ? updatedCard : item)),
    );
    showToast('Đã cập nhật thẻ ngay trong phiên học.', 'success');
  };

  const handleDeleteEditedCard = async (cardToDelete: VocabCard) => {
    if (!deck) return;
    cancel();
    await storageService.deleteCard(deck.id, cardToDelete.id);

    const remaining = cards.filter((item) => item.id !== cardToDelete.id);
    setCards(remaining);
    setIsFlipped(false);

    if (remaining.length === 0) {
      setCurrentIndex(0);
      setIsCompleted(false);
    } else if (currentIndex >= remaining.length) {
      setCurrentIndex(remaining.length - 1);
    }

    showToast(
      `Đã xóa thẻ "${cardToDelete.kanji || cardToDelete.kana}" khỏi bộ từ.`,
      'info',
    );
  };

  const hasCards = totalCards > 0;
  const progressCurrent = !hasCards
    ? 0
    : isCompleted
      ? totalCards
      : currentIndex + 1;
  const progressPercent =
    isFlashcardMode && hasCards
      ? Math.round((progressCurrent / totalCards) * 100)
      : 0;

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#F8FAFC]">
      {/* Thanh đỉnh Distraction-free */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-[#334155] dark:bg-[#0F172A]/95">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng phiên học và quay về bộ từ"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Tiến độ phiên học"
            >
              <motion.div
                initial={false}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="h-full rounded-full bg-[#4F46E5] dark:bg-indigo-400"
              />
            </div>
          </div>

          {isFlashcardMode && hasCards && (
            <span className="shrink-0 text-xs font-extrabold tabular-nums text-slate-600 sm:text-sm dark:text-slate-300">
              {progressCurrent} / {totalCards}
            </span>
          )}

          <Badge variant="primary" className="shrink-0">
            {MODE_META[mode].label}
          </Badge>
        </div>

        {/* Thanh công tắc hiển thị nhanh ngay dưới thanh tiến độ */}
        {isLoaded && deck && hasCards && isFlashcardMode && !isCompleted && (
          <div className="border-t border-[#E2E8F0]/80 bg-slate-50/80 px-4 py-2.5 dark:border-[#334155]/80 dark:bg-[#0F172A]/80">
            <div className="mx-auto max-w-3xl">
              <StudyToolbar
                showFurigana={showFurigana}
                showRomaji={showRomaji}
                autoPlayAudio={autoPlayAudio}
                onToggleFurigana={handleToggleFurigana}
                onToggleRomaji={handleToggleRomaji}
                onToggleAutoPlay={handleToggleAutoPlay}
                speechSupported={isSupported}
              />
            </div>
          </div>
        )}
      </header>

      {/* Nội dung chính */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        {!isLoaded ? (
          <Card className="h-80 w-full animate-pulse bg-slate-100/80 dark:bg-slate-800/60" />
        ) : !deck ? (
          <Card padding="lg" className="w-full space-y-5 text-center shadow-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Không tìm thấy bộ từ
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Bộ từ này không tồn tại hoặc đã bị xóa khỏi thiết bị của bạn.
              </p>
            </div>
            <div className="pt-1">
              <Button variant="primary" size="lg" onClick={() => navigate('/')}>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>Quay về Trang chủ</span>
              </Button>
            </div>
          </Card>
        ) : !hasCards ? (
          <Card padding="lg" className="w-full space-y-5 text-center shadow-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Bộ từ &ldquo;{deck.title}&rdquo; chưa có thẻ nào
              </h1>
              <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-slate-400">
                Hãy quay về chi tiết bộ từ để thêm từ lẻ hoặc nhập danh sách từ vựng từ Gemini / JSON / CSV.
              </p>
            </div>
            <div className="pt-1">
              <Button variant="primary" size="lg" onClick={handleClose}>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>Quay về thêm từ</span>
              </Button>
            </div>
          </Card>
        ) : !isFlashcardMode ? (
          /* Thông báo gọn cho các chế độ mở ở Giai đoạn 4–5 */
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="w-full"
          >
            <Card padding="lg" className="space-y-5 text-center shadow-md">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
                <Sparkles className="h-7 w-7" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <Badge variant="warning">
                  Mở khóa ở {MODE_META[mode].upcomingStage}
                </Badge>
                <h1 className="text-xl font-extrabold text-[#0F172A] sm:text-2xl dark:text-[#F8FAFC]">
                  Chế độ {MODE_META[mode].label} sắp ra mắt
                </h1>
                <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {MODE_META[mode].description}
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleSwitchToFlashcard}
                >
                  <Layers className="h-5 w-5" aria-hidden="true" />
                  <span>Học Flashcard ngay ({totalCards} từ)</span>
                </Button>
                <Button variant="secondary" size="lg" onClick={handleClose}>
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>Quay về bộ từ</span>
                </Button>
              </div>
            </Card>
          </motion.div>
        ) : isCompleted ? (
          /* Màn hình chúc mừng hoàn thành bộ từ */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="w-full"
          >
            <Card padding="lg" className="space-y-6 text-center shadow-md">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-[#F59E0B] dark:bg-amber-500/15">
                <Trophy className="h-8 w-8" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <Badge variant="success">
                  Hoàn thành {totalCards}/{totalCards} thẻ
                </Badge>
                <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
                  Tuyệt vời! Bạn đã học xong lượt này
                </h1>
                <p className="mx-auto max-w-md text-sm text-slate-600 sm:text-base dark:text-slate-400">
                  Bạn vừa hoàn thành toàn bộ {totalCards} từ vựng trong bộ &ldquo;{deck.title}&rdquo;.
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
                <Button variant="primary" size="lg" onClick={handleRestart}>
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  <span>Học lại từ đầu</span>
                </Button>
                <Button variant="secondary" size="lg" onClick={handleClose}>
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>Quay về bộ từ</span>
                </Button>
              </div>
            </Card>
          </motion.div>
        ) : (
          /* Phiên học Flashcard 3D */
          currentCard && (
            <div className="w-full space-y-4">
              {notice && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{notice}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentCard.id}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.2 }}
                  className="w-full"
                >
                  <Flashcard
                    card={currentCard}
                    isFlipped={isFlipped}
                    onFlip={handleFlip}
                    showFurigana={showFurigana}
                    showRomaji={showRomaji}
                    isSpeechSupported={isSupported}
                    speechTooltip={notice ?? undefined}
                    activeAudioKey={activeKey}
                    onSpeakWord={(rate) =>
                      speakWord(
                        currentCard.id,
                        currentCard.furigana || currentCard.kana,
                        rate,
                      )
                    }
                    onSpeakExample={(rate) =>
                      speakExample(currentCard.id, currentCard.exampleJp, rate)
                    }
                    onEdit={() => {
                      cancel();
                      setEditingCard(currentCard);
                    }}
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          )
        )}
      </main>

      {/* Thanh điều khiển tối ưu ngón cái dưới đáy */}
      {isLoaded && deck && hasCards && isFlashcardMode && !isCompleted && (
        <footer className="sticky bottom-0 z-20 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-[#334155] dark:bg-[#1E293B]/95">
          <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.15fr)] gap-2 px-3 py-3.5 sm:grid-cols-3 sm:gap-3 sm:px-6 sm:py-4">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentIndex === 0}
              onClick={handlePrev}
              className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thẻ trước</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleFlip}
              className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
            >
              <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lật thẻ</span>
            </Button>

            <Button
              variant={currentIndex === totalCards - 1 ? 'success' : 'secondary'}
              size="sm"
              onClick={handleNext}
              className="rounded-2xl! px-2! py-3! text-xs! whitespace-nowrap sm:px-5! sm:py-3.5! sm:text-sm!"
            >
              <span>
                {currentIndex === totalCards - 1 ? 'Hoàn thành' : 'Thẻ tiếp theo'}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Button>
          </div>
        </footer>
      )}

      {/* Popup Sửa nhanh / Xóa thẻ ngay khi đang học */}
      <CardEditorModal
        isOpen={Boolean(editingCard)}
        onClose={() => setEditingCard(null)}
        initialCard={editingCard}
        onSave={handleSaveEditedCard}
        onDelete={handleDeleteEditedCard}
      />
    </div>
  );
}

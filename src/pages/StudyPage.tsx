import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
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
import { Flashcard } from '../components/study/Flashcard';
import { StudyToolbar } from '../components/study/StudyToolbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { SAMPLE_CARDS } from '../data/sampleCards';
import { useSpeech } from '../hooks/useSpeech';
import type { StudyMode } from '../types';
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

  const resolvedDeckId = deckId ?? 'sample-1';
  const mode = parseStudyMode(searchParams.get('mode'));
  const isFlashcardMode = mode === 'flashcard';

  const cards = SAMPLE_CARDS;
  const totalCards = cards.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  const [showFurigana, setShowFurigana] = useState(true);
  const [showRomaji, setShowRomaji] = useState(false);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);

  const { isSupported, activeKey, notice, speak, cancel } = useSpeech();

  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;

  const currentCard = cards[currentIndex] ?? cards[0];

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

  // Tự động hủy âm thanh cũ và tự động đọc từ mới khi chuyển thẻ
  useEffect(() => {
    cancel();

    if (!isFlashcardMode || isCompleted || !currentCard) {
      return;
    }

    if (autoPlayRef.current && isSupported) {
      const timer = window.setTimeout(() => {
        speakWord(
          currentCard.id,
          currentCard.furigana || currentCard.kana,
          1.0,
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
    currentCard,
    isCompleted,
    isFlashcardMode,
    isSupported,
    speakWord,
  ]);

  const handleClose = () => {
    cancel();
    navigate(`/decks/${resolvedDeckId}`);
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

  const progressCurrent = isCompleted ? totalCards : currentIndex + 1;
  const progressPercent = isFlashcardMode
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

          {isFlashcardMode && (
            <span className="shrink-0 text-xs font-extrabold tabular-nums text-slate-600 sm:text-sm dark:text-slate-300">
              {progressCurrent} / {totalCards}
            </span>
          )}

          <Badge variant="primary" className="shrink-0">
            {MODE_META[mode].label}
          </Badge>
        </div>

        {/* Thanh công tắc hiển thị nhanh ngay dưới thanh tiến độ */}
        {isFlashcardMode && !isCompleted && (
          <div className="border-t border-[#E2E8F0]/80 bg-slate-50/80 px-4 py-2.5 dark:border-[#334155]/80 dark:bg-[#0F172A]/80">
            <div className="mx-auto max-w-3xl">
              <StudyToolbar
                showFurigana={showFurigana}
                showRomaji={showRomaji}
                autoPlayAudio={autoPlayAudio}
                onToggleFurigana={() => setShowFurigana((prev) => !prev)}
                onToggleRomaji={() => setShowRomaji((prev) => !prev)}
                onToggleAutoPlay={() => setAutoPlayAudio((prev) => !prev)}
                speechSupported={isSupported}
              />
            </div>
          </div>
        )}
      </header>

      {/* Nội dung chính */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        {!isFlashcardMode ? (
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
                  <span>Học Flashcard ngay (10 từ mẫu)</span>
                </Button>
                <Button variant="secondary" size="lg" onClick={handleClose}>
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>Quay về bộ từ</span>
                </Button>
              </div>
            </Card>
          </motion.div>
        ) : isCompleted ? (
          /* Màn hình chúc mừng hoàn thành 10 thẻ */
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
                <Badge variant="success">Hoàn thành {totalCards}/{totalCards} thẻ</Badge>
                <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
                  Tuyệt vời! Bạn đã học xong bộ mẫu
                </h1>
                <p className="mx-auto max-w-md text-sm text-slate-600 sm:text-base dark:text-slate-400">
                  Bạn vừa hoàn thành lượt ôn Flashcard qua toàn bộ {totalCards} từ vựng N5 kèm Furigana và phát âm tiếng Nhật.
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
                />
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Thanh điều khiển tối ưu ngón cái dưới đáy */}
      {isFlashcardMode && !isCompleted && (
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
    </div>
  );
}

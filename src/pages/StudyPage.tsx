import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Info,
  Keyboard,
  ListChecks,
  RotateCcw,
  RotateCw,
  Trophy,
  X,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CardEditorModal } from '../components/deck/CardEditorModal';
import { Flashcard } from '../components/study/Flashcard';
import { GuidedStudyView } from '../components/study/GuidedStudyView';
import { QuizView } from '../components/study/QuizView';
import { ShortcutHelpModal } from '../components/study/ShortcutHelpModal';
import { SRSReviewView } from '../components/study/SRSReviewView';
import { StudyToolbar } from '../components/study/StudyToolbar';
import { TypingView } from '../components/study/TypingView';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import {
  useKeyboardShortcuts,
  type KeyboardShortcut,
} from '../hooks/useKeyboardShortcuts';
import { useSpeech } from '../hooks/useSpeech';
import { DEFAULT_USER_SETTINGS, storageService } from '../services/storage';
import type { CardWithDeck } from '../services/storage.interface';
import type {
  Card as VocabCard,
  Deck,
  ImportCardInput,
  StudyMode,
} from '../types';
import { stripFurigana } from '../utils/furigana';
import type { SpeechRate } from '../utils/speech';
import { isCardDue } from '../utils/srs';

const MODE_LABELS: Record<StudyMode, string> = {
  guided: 'Học theo lộ trình',
  srs: 'Ôn tập SRS',
  flashcard: 'Flashcard',
  quiz: 'Trắc nghiệm',
  typing: 'Gõ từ',
};

function parseStudyMode(rawMode: string | null, isAllDecks: boolean): StudyMode {
  if (isAllDecks) {
    return 'srs';
  }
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

interface EditingCardTarget {
  card: VocabCard;
  deckId: string;
}

export function StudyPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { storageVersion } = useAuth();

  const isAllDecksSrs = deckId === 'all';
  const mode = parseStudyMode(searchParams.get('mode'), isAllDecksSrs);
  const isFlashcardMode = mode === 'flashcard';
  const isQuizMode = mode === 'quiz';
  const isTypingMode = mode === 'typing';
  const isSrsMode = mode === 'srs';
  const isGuidedMode = mode === 'guided';

  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [srsItems, setSrsItems] = useState<CardWithDeck[]>([]);
  const [srsSessionKey, setSrsSessionKey] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  // State riêng cho Flashcard
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  // Tiến độ & thẻ hiện tại do các view con báo lên
  const [subProgress, setSubProgress] = useState<{
    current: number;
    total: number;
  }>({ current: 0, total: 0 });
  const [subActiveCard, setSubActiveCard] = useState<VocabCard | null>(null);
  const [subActiveDeckId, setSubActiveDeckId] = useState<string | null>(null);

  // Cài đặt hiển thị & nhịp độ học
  const [showFurigana, setShowFurigana] = useState(
    DEFAULT_USER_SETTINGS.showFurigana,
  );
  const [showRomaji, setShowRomaji] = useState(DEFAULT_USER_SETTINGS.showRomaji);
  const [autoPlayAudio, setAutoPlayAudio] = useState(
    DEFAULT_USER_SETTINGS.autoPlayAudio,
  );
  const [audioRate, setAudioRate] = useState<SpeechRate>(
    DEFAULT_USER_SETTINGS.audioRate,
  );
  const [batchSize, setBatchSize] = useState(DEFAULT_USER_SETTINGS.batchSize);
  const [dailyGoal, setDailyGoal] = useState(DEFAULT_USER_SETTINGS.dailyGoal);

  // Modals
  const [editingTarget, setEditingTarget] = useState<EditingCardTarget | null>(
    null,
  );
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);

  const { isSupported, activeKey, notice, speak, cancel } = useSpeech();

  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;

  const audioRateRef = useRef<SpeechRate>(audioRate);
  audioRateRef.current = audioRate;

  // Tải bộ từ / danh sách thẻ đến hạn và cài đặt từ storageService
  useEffect(() => {
    let cancelled = false;
    setIsLoaded(false);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsCompleted(false);
    setSubActiveCard(null);
    setSubActiveDeckId(null);
    setSubProgress({ current: 0, total: 0 });

    async function loadStudyData() {
      const loadedSettings = await storageService.getSettings();
      if (cancelled) return;

      setShowFurigana(loadedSettings.showFurigana);
      setShowRomaji(loadedSettings.showRomaji);
      setAutoPlayAudio(loadedSettings.autoPlayAudio);
      setAudioRate(loadedSettings.audioRate);
      setBatchSize(loadedSettings.batchSize);
      setDailyGoal(loadedSettings.dailyGoal);

      if (isAllDecksSrs) {
        const dueItems = await storageService.getAllDueCards();
        if (cancelled) return;
        setDeck(null);
        setCards([]);
        setSrsItems(dueItems);
        setSrsSessionKey((prev) => prev + 1);
        setIsLoaded(true);
        return;
      }

      const loadedDeck = deckId
        ? await storageService.getDeckById(deckId)
        : null;
      if (cancelled) return;

      setDeck(loadedDeck);

      if (loadedDeck) {
        const loadedCards = await storageService.getCardsByDeck(loadedDeck.id);
        if (cancelled) return;
        setCards(loadedCards);

        const now = Date.now();
        const dueItems: CardWithDeck[] = loadedCards
          .filter((card) => isCardDue(card, now))
          .sort(
            (a, b) => (a.srs.nextReviewAt ?? 0) - (b.srs.nextReviewAt ?? 0),
          )
          .map((card) => ({
            deckId: loadedDeck.id,
            deckTitle: loadedDeck.title,
            card,
          }));

        setSrsItems(dueItems);
        setSrsSessionKey((prev) => prev + 1);
      } else {
        setCards([]);
        setSrsItems([]);
      }

      setIsLoaded(true);
    }

    void loadStudyData();
    return () => {
      cancelled = true;
    };
  }, [deckId, isAllDecksSrs, storageVersion]);

  const totalCards = cards.length;
  const flashcardCurrent = cards[currentIndex] ?? null;
  const flashcardCurrentId = flashcardCurrent?.id ?? null;

  const currentCardTextRef = useRef<string>('');
  currentCardTextRef.current = flashcardCurrent
    ? flashcardCurrent.furigana || flashcardCurrent.kana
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

  const handleSpeakCardWord = useCallback(
    (card: VocabCard, rate: SpeechRate) => {
      speakWord(card.id, card.furigana || card.kana, rate);
    },
    [speakWord],
  );

  const handleSpeakCardExample = useCallback(
    (card: VocabCard, rate: SpeechRate) => {
      speakExample(card.id, card.exampleJp, rate);
    },
    [speakExample],
  );

  // Tự động đọc từ mới khi chuyển thẻ trong chế độ Flashcard
  useEffect(() => {
    if (!isFlashcardMode) {
      return;
    }

    cancel();

    if (!isLoaded || isCompleted || !flashcardCurrentId) {
      return;
    }

    if (autoPlayRef.current && isSupported) {
      const timer = window.setTimeout(() => {
        speakWord(
          flashcardCurrentId,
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
    flashcardCurrentId,
    isCompleted,
    isFlashcardMode,
    isLoaded,
    isSupported,
    speakWord,
  ]);

  const handleClose = useCallback(() => {
    cancel();
    if (isAllDecksSrs) {
      navigate('/');
      return;
    }
    if (deck) {
      navigate(`/decks/${deck.id}`);
    } else {
      navigate('/');
    }
  }, [cancel, deck, isAllDecksSrs, navigate]);

  const handleGoHome = useCallback(() => {
    cancel();
    navigate('/');
  }, [cancel, navigate]);

  const handleToggleFurigana = useCallback(() => {
    setShowFurigana((prev) => {
      const next = !prev;
      void storageService.updateSettings({ showFurigana: next });
      return next;
    });
  }, []);

  const handleToggleRomaji = useCallback(() => {
    setShowRomaji((prev) => {
      const next = !prev;
      void storageService.updateSettings({ showRomaji: next });
      return next;
    });
  }, []);

  const handleToggleAutoPlay = useCallback(() => {
    setAutoPlayAudio((prev) => {
      const next = !prev;
      void storageService.updateSettings({ autoPlayAudio: next });
      return next;
    });
  }, []);

  const handleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const handlePrev = useCallback(() => {
    if (currentIndex <= 0) return;
    cancel();
    setIsFlipped(false);
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, [cancel, currentIndex]);

  const handleNext = useCallback(() => {
    cancel();
    if (currentIndex >= totalCards - 1) {
      setIsFlipped(false);
      setIsCompleted(true);
      return;
    }
    setIsFlipped(false);
    setCurrentIndex((prev) => prev + 1);
  }, [cancel, currentIndex, totalCards]);

  const handleRestartFlashcard = () => {
    cancel();
    setIsCompleted(false);
    setIsFlipped(false);
    setCurrentIndex(0);
  };

  const handleSwitchMode = useCallback(
    (nextMode: StudyMode) => {
      cancel();
      setIsCompleted(false);
      setIsFlipped(false);
      setCurrentIndex(0);
      setSubActiveCard(null);
      setSubActiveDeckId(null);

      if (nextMode === 'srs' && deck) {
        const now = Date.now();
        const dueItems: CardWithDeck[] = cards
          .filter((card) => isCardDue(card, now))
          .sort(
            (a, b) => (a.srs.nextReviewAt ?? 0) - (b.srs.nextReviewAt ?? 0),
          )
          .map((card) => ({
            deckId: deck.id,
            deckTitle: deck.title,
            card,
          }));
        setSrsItems(dueItems);
        setSrsSessionKey((prev) => prev + 1);
      }

      setSearchParams({ mode: nextMode }, { replace: true });
    },
    [cancel, cards, deck, setSearchParams],
  );

  const handleSubProgressChange = useCallback(
    (current: number, total: number) => {
      setSubProgress((prev) =>
        prev.current === current && prev.total === total
          ? prev
          : { current, total },
      );
    },
    [],
  );

  const handleSubActiveCardChange = useCallback(
    (card: VocabCard | null, targetDeckId?: string | null) => {
      setSubActiveCard(card);
      setSubActiveDeckId(targetDeckId ?? deck?.id ?? null);
    },
    [deck?.id],
  );

  const handleEditCard = useCallback(
    (card: VocabCard, targetDeckId?: string) => {
      const resolvedDeckId = targetDeckId ?? deck?.id;
      if (!resolvedDeckId) return;
      cancel();
      setEditingTarget({ card, deckId: resolvedDeckId });
    },
    [cancel, deck?.id],
  );

  const handleCardGraded = useCallback(
    (targetDeckId: string, updatedCard: VocabCard) => {
      if (deck && deck.id === targetDeckId) {
        setCards((prev) =>
          prev.map((item) => (item.id === updatedCard.id ? updatedCard : item)),
        );
      }
      setSrsItems((prev) =>
        prev.map((item) =>
          item.deckId === targetDeckId && item.card.id === updatedCard.id
            ? { ...item, card: updatedCard }
            : item,
        ),
      );
    },
    [deck],
  );

  const handleBatchGraduated = useCallback((updatedCards: VocabCard[]) => {
    const updatedMap = new Map(updatedCards.map((c) => [c.id, c]));
    setCards((prev) => prev.map((item) => updatedMap.get(item.id) ?? item));
  }, []);

  const handleSaveEditedCard = async (input: ImportCardInput) => {
    if (!editingTarget) return;
    const updatedCard = await storageService.updateCard(
      editingTarget.deckId,
      editingTarget.card.id,
      input,
    );

    if (deck && deck.id === editingTarget.deckId) {
      setCards((prev) =>
        prev.map((item) => (item.id === updatedCard.id ? updatedCard : item)),
      );
    }

    setSrsItems((prev) =>
      prev.map((item) =>
        item.deckId === editingTarget.deckId && item.card.id === updatedCard.id
          ? { ...item, card: updatedCard }
          : item,
      ),
    );

    showToast('Đã cập nhật thẻ ngay trong phiên học.', 'success');
  };

  const handleDeleteEditedCard = async (cardToDelete: VocabCard) => {
    if (!editingTarget) return;
    const targetDeckId = editingTarget.deckId;
    cancel();
    await storageService.deleteCard(targetDeckId, cardToDelete.id);

    if (deck && deck.id === targetDeckId) {
      const remaining = cards.filter((item) => item.id !== cardToDelete.id);
      setCards(remaining);
      setIsFlipped(false);

      if (remaining.length === 0) {
        setCurrentIndex(0);
        setIsCompleted(false);
      } else if (currentIndex >= remaining.length) {
        setCurrentIndex(remaining.length - 1);
      }
    }

    setSrsItems((prev) =>
      prev.filter(
        (item) =>
          !(item.deckId === targetDeckId && item.card.id === cardToDelete.id),
      ),
    );

    showToast(
      `Đã xóa thẻ "${cardToDelete.kanji || cardToDelete.kana}" khỏi bộ từ.`,
      'info',
    );
  };

  const hasCards = isAllDecksSrs ? srsItems.length > 0 : totalCards > 0;
  const hasNewCardsInDeck = useMemo(
    () => cards.some((card) => card.srs.status === 'new'),
    [cards],
  );
  const canRunStudy = isLoaded && (isAllDecksSrs || (Boolean(deck) && totalCards > 0));
  const isAnyModalOpen = Boolean(editingTarget) || shortcutHelpOpen;
  const shortcutsEnabled = canRunStudy && !isAnyModalOpen;

  const activeCard: VocabCard | null = isFlashcardMode
    ? isCompleted
      ? null
      : flashcardCurrent
    : subActiveCard;
  const activeCardDeckId: string | null = isFlashcardMode
    ? deck?.id ?? null
    : subActiveDeckId ?? deck?.id ?? null;

  // Phím tắt toàn phiên học (tự tắt khi focus input hoặc đang mở modal)
  const studyShortcuts = useMemo<KeyboardShortcut[]>(() => {
    const common: KeyboardShortcut[] = [
      {
        key: 'r',
        enabled: shortcutsEnabled && Boolean(activeCard) && isSupported,
        handler: () => {
          if (activeCard) {
            handleSpeakCardWord(activeCard, 1.0);
          }
        },
      },
      {
        key: 's',
        enabled: shortcutsEnabled && Boolean(activeCard) && isSupported,
        handler: () => {
          if (activeCard) {
            handleSpeakCardWord(activeCard, 0.75);
          }
        },
      },
      {
        key: 'f',
        enabled: shortcutsEnabled && Boolean(activeCard),
        handler: handleToggleFurigana,
      },
      {
        key: 'o',
        enabled: shortcutsEnabled && Boolean(activeCard),
        handler: handleToggleRomaji,
      },
      {
        key: 'e',
        enabled: shortcutsEnabled && Boolean(activeCard) && Boolean(activeCardDeckId),
        handler: () => {
          if (activeCard && activeCardDeckId) {
            handleEditCard(activeCard, activeCardDeckId);
          }
        },
      },
      {
        key: '?',
        enabled: canRunStudy && !editingTarget,
        handler: () => setShortcutHelpOpen((prev) => !prev),
      },
    ];

    if (isFlashcardMode && !isCompleted && hasCards) {
      common.push(
        {
          key: ' ',
          enabled: shortcutsEnabled,
          handler: handleFlip,
        },
        {
          key: 'ArrowLeft',
          enabled: shortcutsEnabled && currentIndex > 0,
          handler: handlePrev,
        },
        {
          key: 'ArrowRight',
          enabled: shortcutsEnabled,
          handler: handleNext,
        },
      );
    }

    return common;
  }, [
    activeCard,
    activeCardDeckId,
    canRunStudy,
    currentIndex,
    editingTarget,
    handleEditCard,
    handleFlip,
    handleNext,
    handlePrev,
    handleSpeakCardWord,
    handleToggleFurigana,
    handleToggleRomaji,
    hasCards,
    isCompleted,
    isFlashcardMode,
    isSupported,
    shortcutsEnabled,
  ]);

  useKeyboardShortcuts(studyShortcuts, {
    enabled: canRunStudy,
  });

  // Tính tiến độ hiển thị cho thanh trên cùng
  const progressTotal = isFlashcardMode
    ? totalCards
    : subProgress.total;
  const progressCurrent = isFlashcardMode
    ? !hasCards
      ? 0
      : isCompleted
        ? totalCards
        : currentIndex + 1
    : subProgress.current;
  const progressPercent =
    progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 0;

  const showToolbar =
    canRunStudy &&
    Boolean(activeCard) &&
    !(isFlashcardMode && isCompleted);

  return (
    <div className="flex min-h-dvh flex-col bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#F8FAFC]">
      {/* Thanh đỉnh Distraction-free */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-[#334155] dark:bg-[#0F172A]/95">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2.5 px-4 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={handleClose}
            aria-label={
              isAllDecksSrs
                ? 'Đóng phiên ôn tập và quay về Trang chủ'
                : 'Đóng phiên học và quay về bộ từ'
            }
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

          {canRunStudy && progressTotal > 0 && (
            <span className="shrink-0 text-xs font-extrabold tabular-nums text-slate-600 sm:text-sm dark:text-slate-300">
              {progressCurrent} / {progressTotal}
            </span>
          )}

          <Badge variant="primary" className="shrink-0">
            {isAllDecksSrs ? 'Ôn SRS tổng hợp' : MODE_LABELS[mode]}
          </Badge>

          {/* Nút tra cứu phím tắt — chỉ hiện trên Desktop */}
          {canRunStudy && (
            <button
              type="button"
              onClick={() => setShortcutHelpOpen(true)}
              aria-label="Xem bảng phím tắt bàn phím"
              title="Phím tắt bàn phím (?)"
              className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-bold text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5] sm:inline-flex dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-300 dark:hover:border-indigo-400/60 dark:hover:bg-slate-800 dark:hover:text-indigo-300"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                ?
              </span>
            </button>
          )}
        </div>

        {/* Thanh công tắc hiển thị nhanh ngay dưới thanh tiến độ */}
        {showToolbar && (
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
        ) : !isAllDecksSrs && !deck ? (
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
        ) : !isAllDecksSrs && totalCards === 0 ? (
          <Card padding="lg" className="w-full space-y-5 text-center shadow-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] dark:bg-indigo-500/15 dark:text-indigo-300">
              <BookOpen className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Bộ từ &ldquo;{deck?.title}&rdquo; chưa có thẻ nào
              </h1>
              <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-slate-400">
                Hãy quay về chi tiết bộ từ để thêm từ lẻ hoặc nhập danh sách từ
                vựng từ Gemini / JSON / CSV.
              </p>
            </div>
            <div className="pt-1">
              <Button variant="primary" size="lg" onClick={handleClose}>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>Quay về thêm từ</span>
              </Button>
            </div>
          </Card>
        ) : isSrsMode ? (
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

            <SRSReviewView
              key={`srs-${deckId ?? 'all'}-${srsSessionKey}`}
              items={srsItems}
              isAllDecksMode={isAllDecksSrs}
              deckTitle={deck?.title ?? 'Ôn tập tổng hợp'}
              hasNewCardsInDeck={hasNewCardsInDeck}
              dailyGoal={dailyGoal}
              showFurigana={showFurigana}
              showRomaji={showRomaji}
              autoPlayAudio={autoPlayAudio}
              audioRate={audioRate}
              isSpeechSupported={isSupported}
              speechTooltip={notice ?? undefined}
              activeAudioKey={activeKey}
              shortcutsEnabled={shortcutsEnabled}
              onSpeakWord={handleSpeakCardWord}
              onSpeakExample={handleSpeakCardExample}
              onCancelSpeech={cancel}
              onEditCard={handleEditCard}
              onCardGraded={handleCardGraded}
              onSwitchToGuided={
                !isAllDecksSrs ? () => handleSwitchMode('guided') : undefined
              }
              onBack={handleClose}
              onGoHome={handleGoHome}
              onProgressChange={handleSubProgressChange}
              onCurrentCardChange={handleSubActiveCardChange}
            />
          </div>
        ) : isGuidedMode && deck ? (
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

            <GuidedStudyView
              deckId={deck.id}
              deckTitle={deck.title}
              cards={cards}
              batchSize={batchSize}
              dailyGoal={dailyGoal}
              showFurigana={showFurigana}
              showRomaji={showRomaji}
              autoPlayAudio={autoPlayAudio}
              audioRate={audioRate}
              isSpeechSupported={isSupported}
              speechTooltip={notice ?? undefined}
              activeAudioKey={activeKey}
              shortcutsEnabled={shortcutsEnabled}
              onSpeakWord={handleSpeakCardWord}
              onSpeakExample={handleSpeakCardExample}
              onCancelSpeech={cancel}
              onEditCard={(card) => handleEditCard(card, deck.id)}
              onBatchGraduated={handleBatchGraduated}
              onSwitchToSRS={() => handleSwitchMode('srs')}
              onBackToDeck={handleClose}
              onProgressChange={handleSubProgressChange}
              onCurrentCardChange={(card) =>
                handleSubActiveCardChange(card, deck.id)
              }
            />
          </div>
        ) : isQuizMode && deck ? (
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

            <QuizView
              deckId={deck.id}
              deckTitle={deck.title}
              cards={cards}
              showFurigana={showFurigana}
              showRomaji={showRomaji}
              autoPlayAudio={autoPlayAudio}
              audioRate={audioRate}
              isSpeechSupported={isSupported}
              speechTooltip={notice ?? undefined}
              activeAudioKey={activeKey}
              shortcutsEnabled={shortcutsEnabled}
              onSpeakWord={handleSpeakCardWord}
              onSpeakExample={handleSpeakCardExample}
              onCancelSpeech={cancel}
              onEditCard={(card) => handleEditCard(card, deck.id)}
              onBackToDeck={handleClose}
              onProgressChange={handleSubProgressChange}
              onCurrentCardChange={(card) =>
                handleSubActiveCardChange(card, deck.id)
              }
            />
          </div>
        ) : isTypingMode && deck ? (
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

            <TypingView
              deckId={deck.id}
              deckTitle={deck.title}
              cards={cards}
              showFurigana={showFurigana}
              showRomaji={showRomaji}
              autoPlayAudio={autoPlayAudio}
              audioRate={audioRate}
              isSpeechSupported={isSupported}
              speechTooltip={notice ?? undefined}
              activeAudioKey={activeKey}
              shortcutsEnabled={shortcutsEnabled}
              onSpeakWord={handleSpeakCardWord}
              onSpeakExample={handleSpeakCardExample}
              onCancelSpeech={cancel}
              onEditCard={(card) => handleEditCard(card, deck.id)}
              onBackToDeck={handleClose}
              onProgressChange={handleSubProgressChange}
              onCurrentCardChange={(card) =>
                handleSubActiveCardChange(card, deck.id)
              }
            />
          </div>
        ) : isCompleted && deck ? (
          /* Màn hình chúc mừng hoàn thành bộ từ (Flashcard) */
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
                  Bạn vừa hoàn thành toàn bộ {totalCards} từ vựng trong bộ
                  &ldquo;{deck.title}&rdquo;. Tiếp tục luyện phản xạ bằng Trắc
                  nghiệm hoặc Gõ từ nhé!
                </p>
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:justify-center">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => handleSwitchMode('quiz')}
                >
                  <ListChecks className="h-5 w-5" aria-hidden="true" />
                  <span>Làm Trắc nghiệm</span>
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => handleSwitchMode('typing')}
                >
                  <Keyboard className="h-5 w-5" aria-hidden="true" />
                  <span>Luyện Gõ từ</span>
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={handleRestartFlashcard}
                >
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  <span>Học lại từ đầu</span>
                </Button>
                <Button variant="ghost" size="lg" onClick={handleClose}>
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  <span>Quay về bộ từ</span>
                </Button>
              </div>
            </Card>
          </motion.div>
        ) : (
          /* Phiên học Flashcard 3D */
          flashcardCurrent &&
          deck && (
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
                  key={flashcardCurrent.id}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.2 }}
                  className="w-full"
                >
                  <Flashcard
                    card={flashcardCurrent}
                    isFlipped={isFlipped}
                    onFlip={handleFlip}
                    showFurigana={showFurigana}
                    showRomaji={showRomaji}
                    isSpeechSupported={isSupported}
                    speechTooltip={notice ?? undefined}
                    activeAudioKey={activeKey}
                    onSpeakWord={(rate) =>
                      handleSpeakCardWord(flashcardCurrent, rate)
                    }
                    onSpeakExample={(rate) =>
                      handleSpeakCardExample(flashcardCurrent, rate)
                    }
                    onEdit={() => handleEditCard(flashcardCurrent, deck.id)}
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          )
        )}
      </main>

      {/* Thanh điều khiển tối ưu ngón cái dưới đáy cho Flashcard */}
      {isLoaded && deck && totalCards > 0 && isFlashcardMode && !isCompleted && (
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
        isOpen={Boolean(editingTarget)}
        onClose={() => setEditingTarget(null)}
        initialCard={editingTarget?.card ?? null}
        onSave={handleSaveEditedCard}
        onDelete={handleDeleteEditedCard}
      />

      {/* Bảng tra cứu phím tắt trên Desktop */}
      <ShortcutHelpModal
        isOpen={shortcutHelpOpen}
        onClose={() => setShortcutHelpOpen(false)}
        activeMode={mode}
      />
    </div>
  );
}

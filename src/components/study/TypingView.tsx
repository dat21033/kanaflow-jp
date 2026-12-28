import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CompositionEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Lightbulb,
  Pencil,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import type { Card as VocabCard } from '../../types';
import { cn } from '../../utils/cn';
import { shuffleArray } from '../../utils/quiz';
import type { SpeechRate } from '../../utils/speech';
import {
  buildTypingHint,
  convertTypingInput,
  detectTargetScript,
  evaluateTypingAnswer,
  finalizePendingN,
  type TypingEvaluationResult,
} from '../../utils/typing';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AudioControls } from './AudioButton';
import { FuriganaText } from './FuriganaText';
import { StudySummary } from './StudySummary';

export interface TypingViewProps {
  deckId: string;
  deckTitle: string;
  cards: VocabCard[];
  showFurigana: boolean;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  audioRate: SpeechRate;
  isSpeechSupported: boolean;
  speechTooltip?: string;
  activeAudioKey: string | null;
  shortcutsEnabled: boolean;
  onSpeakWord: (card: VocabCard, rate: SpeechRate) => void;
  onSpeakExample: (card: VocabCard, rate: SpeechRate) => void;
  onCancelSpeech: () => void;
  onEditCard: (card: VocabCard) => void;
  onBackToDeck: () => void;
  onProgressChange?: (current: number, total: number) => void;
  onCurrentCardChange?: (card: VocabCard | null) => void;
}

export function TypingView({
  deckId,
  deckTitle,
  cards,
  showFurigana,
  showRomaji,
  autoPlayAudio,
  audioRate,
  isSpeechSupported,
  speechTooltip,
  activeAudioKey,
  shortcutsEnabled,
  onSpeakWord,
  onSpeakExample,
  onCancelSpeech,
  onEditCard,
  onBackToDeck,
  onProgressChange,
  onCurrentCardChange,
}: TypingViewProps) {
  const [sessionCards, setSessionCards] = useState<VocabCard[]>(() =>
    shuffleArray(cards),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isReviewingWrong, setIsReviewingWrong] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [autoConvertRomaji, setAutoConvertRomaji] = useState(true);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);

  const [evaluation, setEvaluation] = useState<TypingEvaluationResult | null>(
    null,
  );
  const [overriddenAsCorrect, setOverriddenAsCorrect] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCards, setWrongCards] = useState<VocabCard[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const deckIdRef = useRef(deckId);
  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;
  const shortcutsEnabledRef = useRef(shortcutsEnabled);
  shortcutsEnabledRef.current = shortcutsEnabled;
  const isCompletedRef = useRef(isCompleted);
  isCompletedRef.current = isCompleted;

  // Callback ref đảm bảo ô input tự động được focus ngay khi motion.div mới mount sau AnimatePresence mode="wait"
  const setInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (node && shortcutsEnabledRef.current && !isCompletedRef.current) {
      window.requestAnimationFrame(() => {
        node.focus();
      });
    }
  }, []);

  // Khởi tạo lại phiên nếu chuyển sang bộ từ khác
  useEffect(() => {
    if (deckIdRef.current !== deckId) {
      deckIdRef.current = deckId;
      setSessionCards(shuffleArray(cards));
      setCurrentIndex(0);
      setIsReviewingWrong(false);
      setInputValue('');
      setHintLevel(0);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    }
  }, [deckId, cards]);

  // Đồng bộ thẻ khi Sửa nhanh hoặc Xóa thẻ trong phiên Gõ từ
  useEffect(() => {
    const cardMap = new Map(cards.map((item) => [item.id, item]));

    setSessionCards((prev) => {
      if (prev.length === 0 && cards.length > 0 && !isCompleted) {
        return shuffleArray(cards);
      }
      return prev
        .map((item) => cardMap.get(item.id))
        .filter((item): item is VocabCard => Boolean(item));
    });

    setWrongCards((prev) =>
      prev
        .map((item) => cardMap.get(item.id))
        .filter((item): item is VocabCard => Boolean(item)),
    );
  }, [cards, isCompleted]);

  const currentCard = sessionCards[currentIndex] ?? null;
  const activeCardIdRef = useRef<string | null>(currentCard?.id ?? null);

  useEffect(() => {
    if (sessionCards.length === 0 && cards.length > 0 && !isCompleted) {
      setIsCompleted(true);
      setInputValue('');
      setHintLevel(0);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
      return;
    }

    if (sessionCards.length > 0 && currentIndex >= sessionCards.length) {
      setCurrentIndex(sessionCards.length - 1);
      setInputValue('');
      setHintLevel(0);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
      return;
    }

    const nextCardId = currentCard?.id ?? null;
    if (activeCardIdRef.current !== nextCardId) {
      activeCardIdRef.current = nextCardId;
      setInputValue('');
      setHintLevel(0);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
    }
  }, [sessionCards.length, currentIndex, currentCard?.id, cards.length, isCompleted]);
  const targetScript = useMemo(
    () => (currentCard ? detectTargetScript(currentCard.kana) : 'hiragana'),
    [currentCard],
  );
  const hint = useMemo(
    () =>
      currentCard
        ? buildTypingHint(currentCard, hintLevel)
        : { level: 0 as const, maskedKana: '', romajiHint: '', isFullReveal: false },
    [currentCard, hintLevel],
  );

  // Báo tiến độ và thẻ hiện tại lên StudyPage
  useEffect(() => {
    const total = sessionCards.length;
    const current =
      total === 0 ? 0 : isCompleted ? total : Math.min(total, currentIndex + 1);
    onProgressChange?.(current, total);
  }, [currentIndex, isCompleted, onProgressChange, sessionCards.length]);

  useEffect(() => {
    onCurrentCardChange?.(isCompleted ? null : currentCard);
  }, [currentCard, isCompleted, onCurrentCardChange]);

  // Tự động focus lại vào ô nhập liệu mỗi khi sang câu mới (và không có Modal mở)
  useEffect(() => {
    if (isCompleted || !shortcutsEnabled || !currentCard) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentIndex, currentCard?.id, isCompleted, shortcutsEnabled]);

  const startSession = useCallback(
    (targetCards: VocabCard[], reviewingWrong: boolean) => {
      onCancelSpeech();
      setSessionCards(shuffleArray(targetCards));
      setCurrentIndex(0);
      setIsReviewingWrong(reviewingWrong);
      setInputValue('');
      setHintLevel(0);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    },
    [onCancelSpeech],
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (evaluation) return;
    const rawValue = event.target.value;

    if (isComposingRef.current || !autoConvertRomaji) {
      setInputValue(rawValue);
      return;
    }

    setInputValue(convertTypingInput(rawValue, targetScript));
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    if (evaluation) return;
    const committed = event.currentTarget.value;
    if (
      autoConvertRomaji &&
      /^[A-Za-z0-9\s\u3040-\u30FFー-]+$/.test(committed) &&
      /[A-Za-z-]/.test(committed)
    ) {
      setInputValue(convertTypingInput(committed, targetScript));
    } else {
      setInputValue(committed);
    }
  };

  const handleRevealHint = useCallback(() => {
    if (evaluation || hintLevel >= 3) return;
    setHintLevel((prev) => Math.min(3, prev + 1) as 0 | 1 | 2 | 3);
    inputRef.current?.focus();
  }, [evaluation, hintLevel]);

  const handleCheckAnswer = useCallback(() => {
    if (!currentCard || evaluation) return;
    if (inputValue.trim().length === 0) return;

    const finalizedInput = finalizePendingN(inputValue, targetScript);
    const result = evaluateTypingAnswer(finalizedInput, currentCard);

    setInputValue(finalizedInput);
    setEvaluation(result);
    setOverriddenAsCorrect(false);

    if (result.isCorrect) {
      setCorrectCount((prev) => prev + 1);
      if (autoPlayRef.current && isSpeechSupported) {
        onSpeakWord(currentCard, audioRateRef.current);
      }
    } else {
      setWrongCards((prev) => {
        if (prev.some((item) => item.id === currentCard.id)) {
          return prev;
        }
        return [...prev, currentCard];
      });
    }
  }, [currentCard, evaluation, inputValue, isSpeechSupported, onSpeakWord, targetScript]);

  const handleOverrideAsCorrect = () => {
    if (!currentCard || !evaluation || evaluation.isCorrect || overriddenAsCorrect) {
      return;
    }

    setOverriddenAsCorrect(true);
    setWrongCards((prev) => prev.filter((item) => item.id !== currentCard.id));
    setCorrectCount((prev) => prev + 1);

    if (autoPlayRef.current && isSpeechSupported) {
      onSpeakWord(currentCard, audioRateRef.current);
    }
  };

  const handleNext = useCallback(() => {
    if (!evaluation) return;
    onCancelSpeech();

    if (currentIndex >= sessionCards.length - 1) {
      setIsCompleted(true);
      setEvaluation(null);
      setOverriddenAsCorrect(false);
      return;
    }

    setInputValue('');
    setHintLevel(0);
    setEvaluation(null);
    setOverriddenAsCorrect(false);
    setCurrentIndex((prev) => prev + 1);
  }, [currentIndex, evaluation, onCancelSpeech, sessionCards.length]);

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (!evaluation) {
        handleCheckAnswer();
      } else {
        handleNext();
      }
    }
  };

  // Phím tắt riêng của Gõ từ: Alt+H mở gợi ý (chạy cả khi đang focus input), Enter sang câu sau (khi không focus input)
  const typingShortcuts = useMemo(
    () => [
      {
        key: 'h',
        code: 'KeyH',
        alt: true,
        allowInInput: true,
        enabled: shortcutsEnabled && !isCompleted && !evaluation && hintLevel < 3,
        handler: handleRevealHint,
      },
      {
        key: 'Enter',
        enabled: shortcutsEnabled && !isCompleted && Boolean(evaluation),
        handler: handleNext,
      },
    ],
    [
      evaluation,
      handleNext,
      handleRevealHint,
      hintLevel,
      isCompleted,
      shortcutsEnabled,
    ],
  );

  useKeyboardShortcuts(typingShortcuts, { enabled: shortcutsEnabled });

  if (isCompleted) {
    return (
      <StudySummary
        modeLabel="Gõ từ (WanaKana)"
        deckTitle={deckTitle}
        totalCount={sessionCards.length}
        correctCount={correctCount}
        wrongCards={wrongCards}
        showFurigana={showFurigana}
        isSpeechSupported={isSpeechSupported}
        speechTooltip={speechTooltip}
        activeAudioKey={activeAudioKey}
        onSpeakCard={onSpeakWord}
        onReviewWrong={
          wrongCards.length > 0
            ? () => startSession(wrongCards, true)
            : undefined
        }
        onRestartAll={() => startSession(cards, false)}
        onBackToDeck={onBackToDeck}
      />
    );
  }

  if (!currentCard) {
    return null;
  }

  const displayWord =
    currentCard.furigana || currentCard.kanji || currentCard.kana;
  const wordNormalKey = `word-normal-${currentCard.id}`;
  const wordSlowKey = `word-slow-${currentCard.id}`;
  const isTreatedCorrect = Boolean(
    evaluation && (evaluation.isCorrect || overriddenAsCorrect),
  );
  const scriptLabel = targetScript === 'katakana' ? 'Katakana' : 'Hiragana';

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Thanh trạng thái trên cùng của Typing */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={targetScript === 'katakana' ? 'warning' : 'primary'}>
            Tự chuyển: {scriptLabel}
          </Badge>
          {isReviewingWrong && <Badge variant="warning">Ôn từ làm sai</Badge>}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoConvertRomaji}
          onClick={() => setAutoConvertRomaji((prev) => !prev)}
          className={cn(
            'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
            autoConvertRomaji
              ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5] dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
              : 'border-[#E2E8F0] bg-white text-slate-600 dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-300',
          )}
          title="Tắt nếu bạn muốn tự gõ Kanji bằng bộ gõ máy tính"
        >
          <span>Tự đổi Romaji</span>
          <span
            aria-hidden="true"
            className={cn(
              'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors',
              autoConvertRomaji
                ? 'bg-[#4F46E5] dark:bg-indigo-400'
                : 'bg-slate-300 dark:bg-slate-600',
            )}
          >
            <span
              className={cn(
                'inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform',
                autoConvertRomaji ? 'translate-x-3.5' : 'translate-x-0.5',
              )}
            />
          </span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentCard.id}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          {/* Thẻ đề bài tiếng Việt */}
          <Card padding="lg" className="space-y-4 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {currentCard.partOfSpeech ? (
                  <Badge variant="neutral">{currentCard.partOfSpeech}</Badge>
                ) : (
                  <Badge variant="neutral">Gõ từ tiếng Nhật</Badge>
                )}
                {currentCard.hanViet && (
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-700 uppercase dark:bg-amber-500/15 dark:text-amber-300">
                    {currentCard.hanViet}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onCancelSpeech();
                  onEditCard(currentCard);
                }}
                aria-label="Sửa nhanh thẻ hiện tại"
                title="Sửa nhanh thẻ (E)"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-[#4F46E5] dark:border-[#334155] dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1.5 py-2 text-center">
              <p className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Gõ từ tiếng Nhật có nghĩa là
              </p>
              <h2 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
                {currentCard.meaning}
              </h2>
            </div>

            {/* Khung gợi ý theo từng nấc */}
            {hint.level > 0 && !evaluation && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center dark:border-amber-500/30 dark:bg-amber-500/10"
              >
                <p className="text-[11px] font-extrabold tracking-wide text-amber-700 uppercase dark:text-amber-300">
                  Gợi ý bước {hint.level}/3
                </p>
                <p className="font-jp mt-1 text-xl font-bold tracking-widest text-amber-950 dark:text-amber-100">
                  {hint.maskedKana}
                </p>
                {hint.romajiHint && (
                  <p className="mt-1 text-xs font-semibold text-amber-700/90 dark:text-amber-300/90">
                    Romaji: {hint.romajiHint}
                  </p>
                )}
              </motion.div>
            )}

            {/* Ô nhập liệu & Nút kiểm tra */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  ref={setInputRef}
                  type="text"
                  value={inputValue}
                  readOnly={Boolean(evaluation)}
                  onChange={handleInputChange}
                  onCompositionStart={handleCompositionStart}
                  onCompositionEnd={handleCompositionEnd}
                  onKeyDown={handleInputKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label="Nhập từ tiếng Nhật"
                  placeholder={
                    autoConvertRomaji
                      ? targetScript === 'katakana'
                        ? 'Gõ Romaji (VD: ko-hi-) hoặc Katakana...'
                        : 'Gõ Romaji (VD: taberu), Kana hoặc Kanji...'
                      : 'Nhập trực tiếp bằng bộ gõ tiếng Nhật...'
                  }
                  className={cn(
                    'font-jp min-w-0 flex-1 rounded-2xl border-2 px-4 py-3.5 text-lg font-bold tracking-wide transition-colors focus:outline-none sm:text-xl',
                    !evaluation &&
                      'border-[#E2E8F0] bg-slate-50/70 text-[#0F172A] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white dark:border-[#334155] dark:bg-slate-900/60 dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-900',
                    evaluation &&
                      isTreatedCorrect &&
                      'border-[#22C55E] bg-emerald-50/70 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/10 dark:text-emerald-100',
                    evaluation &&
                      !isTreatedCorrect &&
                      'border-[#EF4444] bg-red-50/70 text-red-900 dark:border-red-400 dark:bg-red-500/10 dark:text-red-100',
                  )}
                />

                {!evaluation && (
                  <Button
                    variant="primary"
                    size="lg"
                    disabled={inputValue.trim().length === 0}
                    onClick={handleCheckAnswer}
                    className="w-full shrink-0 sm:w-auto"
                  >
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span>Kiểm tra</span>
                  </Button>
                )}
              </div>

              {!evaluation && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    disabled={hintLevel >= 3}
                    onClick={handleRevealHint}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {hintLevel === 0
                        ? 'Gợi ý'
                        : hintLevel < 3
                          ? `Gợi ý thêm (${hintLevel}/3)`
                          : 'Đã hiện hết gợi ý'}
                    </span>
                    <span className="hidden rounded bg-amber-200/70 px-1 py-0.5 text-[10px] font-extrabold text-amber-900 sm:inline-block dark:bg-amber-500/25 dark:text-amber-200">
                      Alt+H
                    </span>
                  </button>

                  <span className="text-[11px] font-medium">
                    Chấp nhận cả Kana và Kanji · Nhấn <strong>Enter</strong> để
                    kiểm tra
                  </span>
                </div>
              )}
            </div>
          </Card>

          {/* Phản hồi sau khi chấm */}
          {evaluation && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'space-y-4 rounded-2xl border p-4 sm:p-5',
                isTreatedCorrect
                  ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                  : 'border-red-300 bg-red-50/90 dark:border-red-500/40 dark:bg-red-500/10',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-extrabold',
                      isTreatedCorrect
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-red-700 dark:text-red-300',
                    )}
                  >
                    {isTreatedCorrect ? (
                      <>
                        {overriddenAsCorrect ? (
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>
                          {overriddenAsCorrect
                            ? 'Đã ghi nhận là đúng!'
                            : 'Chính xác!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Chưa khớp đáp án</span>
                      </>
                    )}
                  </p>

                  {!isTreatedCorrect && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-red-700/90 dark:text-red-300/90">
                        Bạn gõ:
                      </span>
                      <span className="font-jp rounded-lg bg-red-100 px-2.5 py-0.5 font-bold text-red-900 line-through dark:bg-red-500/20 dark:text-red-200">
                        {inputValue.trim() || evaluation.normalizedInput}
                      </span>
                    </div>
                  )}

                  <div className="space-y-0.5">
                    {!isTreatedCorrect && (
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        Đáp án đúng:
                      </span>
                    )}
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <FuriganaText
                        text={displayWord}
                        showFurigana={showFurigana}
                        className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                        rtClassName="text-[0.52em] font-medium text-indigo-600/90 dark:text-indigo-300"
                      />
                      {currentCard.kanji && (
                        <span className="font-jp text-sm font-semibold text-slate-600 dark:text-slate-300">
                          ({currentCard.kana})
                        </span>
                      )}
                    </div>
                    {(showRomaji || !isTreatedCorrect) && currentCard.romaji && (
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {currentCard.romaji}
                      </p>
                    )}
                  </div>
                </div>

                <AudioControls
                  onPlayNormal={() => onSpeakWord(currentCard, 1.0)}
                  onPlaySlow={() => onSpeakWord(currentCard, 0.75)}
                  activeKey={activeAudioKey}
                  normalKey={wordNormalKey}
                  slowKey={wordSlowKey}
                  disabled={!isSpeechSupported}
                  tooltip={speechTooltip}
                  size="sm"
                  targetLabel="từ vựng"
                />
              </div>

              {currentCard.exampleJp && (
                <div className="flex items-start justify-between gap-3 rounded-xl bg-white/80 px-3.5 py-2.5 dark:bg-slate-900/50">
                  <div className="min-w-0 space-y-0.5">
                    <FuriganaText
                      text={currentCard.exampleJp}
                      showFurigana={showFurigana}
                      as="p"
                      className="text-sm font-medium text-[#0F172A] dark:text-slate-100"
                      rtClassName="text-[0.6em] font-normal text-slate-500 dark:text-slate-400"
                    />
                    {currentCard.exampleVi && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {currentCard.exampleVi}
                      </p>
                    )}
                  </div>
                  <AudioControls
                    onPlayNormal={() => onSpeakExample(currentCard, 1.0)}
                    onPlaySlow={() => onSpeakExample(currentCard, 0.75)}
                    activeKey={activeAudioKey}
                    normalKey={`example-normal-${currentCard.id}`}
                    slowKey={`example-slow-${currentCard.id}`}
                    disabled={!isSpeechSupported}
                    tooltip={speechTooltip}
                    size="sm"
                    targetLabel="câu ví dụ"
                    className="shrink-0"
                  />
                </div>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                {!isTreatedCorrect && (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={handleOverrideAsCorrect}
                    className="w-full sm:w-auto"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Lỡ tay, tính là đúng</span>
                  </Button>
                )}

                <Button
                  variant={isTreatedCorrect ? 'success' : 'primary'}
                  size="lg"
                  fullWidth
                  onClick={handleNext}
                  className="sm:flex-1"
                >
                  <span>
                    {currentIndex === sessionCards.length - 1
                      ? 'Xem kết quả'
                      : 'Câu tiếp theo'}
                  </span>
                  <span className="hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-extrabold sm:inline-block">
                    Enter
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

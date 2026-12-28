import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Pencil,
  XCircle,
} from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import type { Card as VocabCard } from '../../types';
import { cn } from '../../utils/cn';
import {
  generateQuizQuestions,
  syncQuizQuestionsWithCard,
  type QuizDirection,
  type QuizOption,
  type QuizQuestion,
} from '../../utils/quiz';
import type { SpeechRate } from '../../utils/speech';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { AudioControls } from './AudioButton';
import { FuriganaText } from './FuriganaText';
import { StudySummary } from './StudySummary';

export interface QuizViewProps {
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

export function QuizView({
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
}: QuizViewProps) {
  const [direction, setDirection] = useState<QuizDirection>('jp-to-vi');
  const [isReviewingWrong, setIsReviewingWrong] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    generateQuizQuestions(cards, 'jp-to-vi', cards),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCards, setWrongCards] = useState<VocabCard[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);

  const deckIdRef = useRef(deckId);
  const autoPlayRef = useRef(autoPlayAudio);
  autoPlayRef.current = autoPlayAudio;
  const audioRateRef = useRef(audioRate);
  audioRateRef.current = audioRate;

  // Khởi tạo lại phiên nếu chuyển sang bộ từ khác
  useEffect(() => {
    if (deckIdRef.current !== deckId) {
      deckIdRef.current = deckId;
      setDirection('jp-to-vi');
      setIsReviewingWrong(false);
      setQuestions(generateQuizQuestions(cards, 'jp-to-vi', cards));
      setCurrentIndex(0);
      setSelectedOptionId(null);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    }
  }, [deckId, cards]);

  // Đồng bộ thẻ khi người dùng Sửa nhanh hoặc Xóa thẻ ngay trong phiên Quiz
  useEffect(() => {
    const cardMap = new Map(cards.map((item) => [item.id, item]));

    setQuestions((prev) => {
      if (prev.length === 0 && cards.length > 0 && !isCompleted) {
        return generateQuizQuestions(cards, direction, cards);
      }

      let synced = prev.filter((q) => cardMap.has(q.card.id));
      for (const updatedCard of cards) {
        synced = syncQuizQuestionsWithCard(synced, updatedCard);
      }

      // Loại bỏ các phương án thuộc thẻ đã bị xóa
      synced = synced.map((q) => ({
        ...q,
        options: q.options.filter((opt) => cardMap.has(opt.cardId)),
      }));

      return synced;
    });

    setWrongCards((prev) =>
      prev
        .map((item) => cardMap.get(item.id))
        .filter((item): item is VocabCard => Boolean(item)),
    );
  }, [cards, direction, isCompleted]);

  // Đảm bảo currentIndex và selectedOptionId luôn hợp lệ sau khi xóa thẻ
  useEffect(() => {
    if (questions.length === 0 && cards.length > 0 && !isCompleted) {
      setIsCompleted(true);
      setSelectedOptionId(null);
      return;
    }

    if (questions.length > 0 && currentIndex >= questions.length) {
      setCurrentIndex(questions.length - 1);
      setSelectedOptionId(null);
      return;
    }

    const activeQ = questions[currentIndex];
    if (
      activeQ &&
      selectedOptionId !== null &&
      !activeQ.options.some((opt) => opt.id === selectedOptionId)
    ) {
      setSelectedOptionId(null);
    }
  }, [questions, currentIndex, selectedOptionId, cards.length, isCompleted]);

  const currentQuestion = questions[currentIndex] ?? null;
  const currentCard = currentQuestion?.card ?? null;
  const isAnswered = selectedOptionId !== null;

  const selectedOption = useMemo(
    () =>
      currentQuestion?.options.find((opt) => opt.id === selectedOptionId) ??
      null,
    [currentQuestion, selectedOptionId],
  );

  // Báo tiến độ và thẻ hiện tại lên StudyPage (cho thanh tiến độ & phím tắt chung)
  useEffect(() => {
    const total = questions.length;
    const current =
      total === 0 ? 0 : isCompleted ? total : Math.min(total, currentIndex + 1);
    onProgressChange?.(current, total);
  }, [currentIndex, isCompleted, onProgressChange, questions.length]);

  useEffect(() => {
    onCurrentCardChange?.(isCompleted ? null : currentCard);
  }, [currentCard, isCompleted, onCurrentCardChange]);

  // Tự động đọc từ mới khi ở chiều Nhật -> Việt
  useEffect(() => {
    onCancelSpeech();
    if (
      isCompleted ||
      !currentQuestion ||
      currentQuestion.direction !== 'jp-to-vi'
    ) {
      return;
    }

    if (autoPlayRef.current && isSpeechSupported) {
      const targetCard = currentQuestion.card;
      const timer = window.setTimeout(() => {
        onSpeakWord(targetCard, audioRateRef.current);
      }, 150);

      return () => {
        window.clearTimeout(timer);
        onCancelSpeech();
      };
    }

    return () => {
      onCancelSpeech();
    };
  }, [
    currentQuestion?.id,
    currentQuestion?.direction,
    isCompleted,
    isSpeechSupported,
    onCancelSpeech,
    onSpeakWord,
  ]);

  const startSession = useCallback(
    (
      targetCards: VocabCard[],
      nextDirection: QuizDirection,
      reviewingWrong: boolean,
    ) => {
      onCancelSpeech();
      setDirection(nextDirection);
      setIsReviewingWrong(reviewingWrong);
      setQuestions(generateQuizQuestions(targetCards, nextDirection, cards));
      setCurrentIndex(0);
      setSelectedOptionId(null);
      setCorrectCount(0);
      setWrongCards([]);
      setIsCompleted(false);
    },
    [cards, onCancelSpeech],
  );

  const handleDirectionChange = (nextDirection: QuizDirection) => {
    if (nextDirection === direction) return;
    startSession(cards, nextDirection, false);
  };

  const handleSelectOption = useCallback(
    (option: QuizOption) => {
      if (!currentQuestion || selectedOptionId !== null) return;

      setSelectedOptionId(option.id);

      if (option.isCorrect) {
        setCorrectCount((prev) => prev + 1);
        if (
          currentQuestion.direction === 'vi-to-jp' &&
          autoPlayRef.current &&
          isSpeechSupported
        ) {
          onSpeakWord(currentQuestion.card, audioRateRef.current);
        }
      } else {
        setWrongCards((prev) => {
          if (prev.some((item) => item.id === currentQuestion.card.id)) {
            return prev;
          }
          return [...prev, currentQuestion.card];
        });
      }
    },
    [currentQuestion, isSpeechSupported, onSpeakWord, selectedOptionId],
  );

  const handleNext = useCallback(() => {
    if (!isAnswered) return;
    onCancelSpeech();

    if (currentIndex >= questions.length - 1) {
      setIsCompleted(true);
      setSelectedOptionId(null);
      return;
    }

    setSelectedOptionId(null);
    setCurrentIndex((prev) => prev + 1);
  }, [currentIndex, isAnswered, onCancelSpeech, questions.length]);

  const handleReviewWrong = () => {
    if (wrongCards.length === 0) return;
    startSession(wrongCards, direction, true);
  };

  const handleRestartAll = () => {
    startSession(cards, direction, false);
  };

  // Phím tắt riêng của Trắc nghiệm: 1–4 chọn đáp án, Enter / Space sang câu tiếp theo
  const quizShortcuts = useMemo(() => {
    const optionKeys = ['1', '2', '3', '4'].map((keyLabel, idx) => ({
      key: keyLabel,
      enabled:
        shortcutsEnabled &&
        !isCompleted &&
        !isAnswered &&
        Boolean(currentQuestion?.options[idx]),
      handler: () => {
        const option = currentQuestion?.options[idx];
        if (option) {
          handleSelectOption(option);
        }
      },
    }));

    return [
      ...optionKeys,
      {
        key: 'Enter',
        enabled: shortcutsEnabled && !isCompleted && isAnswered,
        handler: handleNext,
      },
      {
        key: ' ',
        enabled: shortcutsEnabled && !isCompleted && isAnswered,
        handler: handleNext,
      },
    ];
  }, [
    currentQuestion,
    handleNext,
    handleSelectOption,
    isAnswered,
    isCompleted,
    shortcutsEnabled,
  ]);

  useKeyboardShortcuts(quizShortcuts, { enabled: shortcutsEnabled });

  if (isCompleted) {
    return (
      <StudySummary
        modeLabel={
          direction === 'jp-to-vi'
            ? 'Trắc nghiệm (Nhật → Việt)'
            : 'Trắc nghiệm (Việt → Nhật)'
        }
        deckTitle={deckTitle}
        totalCount={questions.length}
        correctCount={correctCount}
        wrongCards={wrongCards}
        showFurigana={showFurigana}
        isSpeechSupported={isSpeechSupported}
        speechTooltip={speechTooltip}
        activeAudioKey={activeAudioKey}
        onSpeakCard={onSpeakWord}
        onReviewWrong={wrongCards.length > 0 ? handleReviewWrong : undefined}
        onRestartAll={handleRestartAll}
        onBackToDeck={onBackToDeck}
      />
    );
  }

  if (!currentQuestion || !currentCard) {
    return null;
  }

  const displayWord =
    currentCard.furigana || currentCard.kanji || currentCard.kana;
  const wordNormalKey = `word-normal-${currentCard.id}`;
  const wordSlowKey = `word-slow-${currentCard.id}`;
  const isCorrectChoice = Boolean(selectedOption?.isCorrect);

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Thanh chọn chiều câu hỏi nhỏ gọn */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Chọn chiều câu hỏi trắc nghiệm"
          className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <button
            type="button"
            onClick={() => handleDirectionChange('jp-to-vi')}
            aria-pressed={direction === 'jp-to-vi'}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm',
              direction === 'jp-to-vi'
                ? 'bg-[#4F46E5] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white',
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nhật → Việt</span>
          </button>

          <button
            type="button"
            onClick={() => handleDirectionChange('vi-to-jp')}
            aria-pressed={direction === 'vi-to-jp'}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm',
              direction === 'vi-to-jp'
                ? 'bg-[#4F46E5] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white',
            )}
          >
            <span>Việt → Nhật</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isReviewingWrong && (
            <Badge variant="warning">Ôn từ làm sai</Badge>
          )}
          <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
            Đúng: <strong className="text-[#22C55E]">{correctCount}</strong>
          </span>
        </div>
      </div>

      {/* Thẻ câu hỏi + 4 đáp án */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          {/* Khung đề bài */}
          <Card padding="lg" className="relative space-y-4 text-center shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {currentCard.partOfSpeech ? (
                  <Badge variant="neutral">{currentCard.partOfSpeech}</Badge>
                ) : (
                  <Badge variant="primary">
                    {direction === 'jp-to-vi'
                      ? 'Chọn nghĩa tiếng Việt'
                      : 'Chọn từ tiếng Nhật'}
                  </Badge>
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

            {direction === 'jp-to-vi' ? (
              <div className="space-y-3 py-2">
                <FuriganaText
                  text={displayWord}
                  showFurigana={showFurigana}
                  as="div"
                  className="text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl dark:text-[#F8FAFC]"
                  rtClassName="text-[0.42em] font-medium text-indigo-600/90 dark:text-indigo-300"
                />

                {showRomaji && currentCard.romaji && (
                  <p className="text-sm font-semibold tracking-wide text-slate-500 sm:text-base dark:text-slate-400">
                    {currentCard.romaji}
                  </p>
                )}

                <div className="flex justify-center pt-1">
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
              </div>
            ) : (
              <div className="space-y-2 py-4">
                <p className="text-xs font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                  Chọn từ tiếng Nhật tương ứng
                </p>
                <h2 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]">
                  {currentCard.meaning}
                </h2>
              </div>
            )}
          </Card>

          {/* Danh sách đáp án */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {currentQuestion.options.map((option, index) => {
              const isSelected = option.id === selectedOptionId;
              const showCorrectState = isAnswered && option.isCorrect;
              const showWrongState = isAnswered && isSelected && !option.isCorrect;
              const showDimmed = isAnswered && !option.isCorrect && !isSelected;

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(option)}
                  className={cn(
                    'group relative flex min-h-[68px] w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:cursor-default',
                    !isAnswered &&
                      'border-[#E2E8F0] border-b-4 border-b-slate-300 bg-white hover:border-indigo-300 hover:bg-indigo-50/50 active:translate-y-[2px] active:border-b-2 dark:border-[#334155] dark:border-b-slate-950 dark:bg-[#1E293B] dark:hover:border-indigo-400/60 dark:hover:bg-slate-800',
                    showCorrectState &&
                      'border-[#22C55E] border-b-4 border-b-[#15803D] bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:border-b-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-100',
                    showWrongState &&
                      'border-[#EF4444] border-b-4 border-b-[#B91C1C] bg-red-50 text-red-950 dark:border-red-400 dark:border-b-red-600 dark:bg-red-500/15 dark:text-red-100',
                    showDimmed &&
                      'border-[#E2E8F0] bg-white/70 opacity-55 dark:border-[#334155] dark:bg-[#1E293B]/60',
                  )}
                >
                  {/* Số thứ tự phím tắt 1-4 */}
                  <span
                    className={cn(
                      'hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold sm:inline-flex',
                      showCorrectState
                        ? 'border-emerald-400 bg-[#22C55E] text-white'
                        : showWrongState
                          ? 'border-red-400 bg-[#EF4444] text-white'
                          : 'border-slate-200 bg-slate-100 text-slate-600 group-hover:border-indigo-200 group-hover:bg-indigo-100 group-hover:text-[#4F46E5] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    )}
                  >
                    {index + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    {direction === 'jp-to-vi' ? (
                      <span className="block text-sm font-bold leading-snug sm:text-base">
                        {option.label}
                      </span>
                    ) : (
                      <div className="space-y-0.5">
                        <FuriganaText
                          text={option.label}
                          showFurigana={showFurigana}
                          as="div"
                          className="text-xl font-bold leading-[1.8] text-[#0F172A] sm:text-2xl dark:text-[#F8FAFC]"
                          rtClassName="text-[0.5em] font-medium text-indigo-600/90 dark:text-indigo-300"
                        />
                        {showRomaji && option.romaji && (
                          <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                            {option.romaji}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {showCorrectState && (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[#22C55E]"
                      aria-hidden="true"
                    />
                  )}
                  {showWrongState && (
                    <XCircle
                      className="h-5 w-5 shrink-0 text-[#EF4444]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Khung phản hồi tức thì & Nút câu tiếp theo */}
          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'space-y-4 rounded-2xl border p-4 sm:p-5',
                isCorrectChoice
                  ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/40 dark:bg-emerald-500/10'
                  : 'border-red-300 bg-red-50/90 dark:border-red-500/40 dark:bg-red-500/10',
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-sm font-extrabold',
                      isCorrectChoice
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-red-700 dark:text-red-300',
                    )}
                  >
                    {isCorrectChoice ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Chính xác!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Chưa chính xác — Đáp án đúng là:</span>
                      </>
                    )}
                  </p>

                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <FuriganaText
                      text={displayWord}
                      showFurigana={showFurigana}
                      className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]"
                      rtClassName="text-[0.55em] font-medium text-indigo-600/90 dark:text-indigo-300"
                    />
                    <span className="text-sm font-bold text-[#4F46E5] dark:text-indigo-300">
                      — {currentCard.meaning}
                    </span>
                  </div>

                  {currentCard.hanViet && (
                    <p className="text-xs font-bold tracking-wide text-amber-700 uppercase dark:text-amber-300">
                      Hán Việt: {currentCard.hanViet}
                    </p>
                  )}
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

              <Button
                variant={isCorrectChoice ? 'success' : 'primary'}
                size="lg"
                fullWidth
                onClick={handleNext}
              >
                <span>
                  {currentIndex === questions.length - 1
                    ? 'Xem kết quả'
                    : 'Câu tiếp theo'}
                </span>
                <span className="hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-extrabold sm:inline-block">
                  Enter
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

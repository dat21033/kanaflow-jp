import type { KeyboardEvent, MouseEvent } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, Pencil, RotateCw } from 'lucide-react';
import type { Card as VocabCard } from '../../types';
import { cn } from '../../utils/cn';
import type { SpeechRate } from '../../utils/speech';
import { Badge } from '../ui/Badge';
import { AudioControls } from './AudioButton';
import { FuriganaText } from './FuriganaText';

export interface FlashcardProps {
  card: VocabCard;
  isFlipped: boolean;
  onFlip: () => void;
  showFurigana: boolean;
  showRomaji: boolean;
  isSpeechSupported: boolean;
  speechTooltip?: string;
  activeAudioKey: string | null;
  onSpeakWord: (rate: SpeechRate) => void;
  onSpeakExample: (rate: SpeechRate) => void;
  onEdit?: () => void;
}

export function Flashcard({
  card,
  isFlipped,
  onFlip,
  showFurigana,
  showRomaji,
  isSpeechSupported,
  speechTooltip,
  activeAudioKey,
  onSpeakWord,
  onSpeakExample,
  onEdit,
}: FlashcardProps) {
  const displayWord = card.furigana || card.kana;
  const hasPartOfSpeech = card.partOfSpeech.trim().length > 0;
  const hasHanViet = card.hanViet.trim().length > 0;
  const hasExample = card.exampleJp.trim().length > 0;
  const hasExampleVi = card.exampleVi.trim().length > 0;
  const hasNote = card.note.trim().length > 0;
  const hasRomaji = card.romaji.trim().length > 0;

  const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onFlip();
    }
  };

  const handleEditClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onEdit?.();
  };

  return (
    <div className="perspective-1200 w-full">
      <motion.div
        role="button"
        tabIndex={0}
        aria-label={
          isFlipped
            ? 'Mặt sau thẻ từ vựng. Nhấn để lật lại mặt trước.'
            : 'Mặt trước thẻ từ vựng. Nhấn để xem nghĩa tiếng Việt.'
        }
        aria-pressed={isFlipped}
        onClick={onFlip}
        onKeyDown={handleCardKeyDown}
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="preserve-3d relative grid w-full cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4F46E5]"
      >
        {/* MẶT TRƯỚC (FRONT) */}
        <div
          aria-hidden={isFlipped}
          className={cn(
            'backface-hidden col-start-1 row-start-1 flex min-h-[340px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-md transition-colors sm:min-h-[400px] sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]',
            isFlipped ? 'pointer-events-none' : 'pointer-events-auto',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              Mặt trước
            </span>
            <div className="flex items-center gap-2">
              {card.kanji && (
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                  Kanji
                </span>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={handleEditClick}
                  aria-label="Sửa nhanh thẻ này"
                  title="Sửa nhanh thẻ này"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-[#4F46E5]/50 hover:bg-indigo-50 hover:text-[#4F46E5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] dark:border-[#334155] dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
            <FuriganaText
              text={displayWord}
              showFurigana={showFurigana}
              as="div"
              className="text-4xl font-bold tracking-wide text-[#0F172A] sm:text-5xl dark:text-[#F8FAFC]"
              rtClassName="text-[0.38em] font-medium text-indigo-600/90 dark:text-indigo-300"
            />

            <p
              aria-hidden={!showRomaji || !hasRomaji}
              className={cn(
                'mt-2 min-h-[1.75rem] text-base font-semibold tracking-wide text-slate-500 transition-opacity duration-150 sm:text-lg dark:text-slate-400',
                showRomaji && hasRomaji
                  ? 'opacity-100'
                  : 'pointer-events-none select-none opacity-0',
              )}
            >
              {hasRomaji ? card.romaji : '\u00A0'}
            </p>

            <div className="mt-5">
              <AudioControls
                onPlayNormal={() => onSpeakWord(1.0)}
                onPlaySlow={() => onSpeakWord(0.75)}
                activeKey={activeAudioKey}
                normalKey={`word-normal-${card.id}`}
                slowKey={`word-slow-${card.id}`}
                disabled={!isSpeechSupported}
                tooltip={speechTooltip}
                targetLabel="từ vựng"
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 border-t border-[#E2E8F0]/80 pt-4 text-xs font-semibold text-slate-400 dark:border-[#334155]/80 dark:text-slate-500">
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chạm vào thẻ để xem nghĩa</span>
          </div>
        </div>

        {/* MẶT SAU (BACK) — 5 lớp thông tin */}
        <div
          aria-hidden={!isFlipped}
          className={cn(
            'backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-[340px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-md transition-colors sm:min-h-[400px] sm:p-7 dark:border-[#334155] dark:bg-[#1E293B]',
            isFlipped ? 'pointer-events-auto' : 'pointer-events-none',
          )}
        >
          <div className="space-y-4">
            {/* Lớp 1: Từ vựng + Furigana + Romaji + Loa */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
              <div className="min-w-0 flex-1">
                <FuriganaText
                  text={displayWord}
                  showFurigana={showFurigana}
                  as="div"
                  className="text-2xl font-bold text-[#0F172A] sm:text-3xl dark:text-[#F8FAFC]"
                  rtClassName="text-[0.44em] font-medium text-indigo-600/90 dark:text-indigo-300"
                />
                {hasRomaji && showRomaji && (
                  <p className="mt-0.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {card.romaji}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <AudioControls
                  size="sm"
                  onPlayNormal={() => onSpeakWord(1.0)}
                  onPlaySlow={() => onSpeakWord(0.75)}
                  activeKey={activeAudioKey}
                  normalKey={`word-normal-${card.id}`}
                  slowKey={`word-slow-${card.id}`}
                  disabled={!isSpeechSupported}
                  tooltip={speechTooltip}
                  targetLabel="từ vựng"
                />
                {onEdit && (
                  <button
                    type="button"
                    onClick={handleEditClick}
                    aria-label="Sửa nhanh thẻ này"
                    title="Sửa nhanh thẻ này"
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-slate-500 transition-colors hover:border-[#4F46E5]/50 hover:bg-indigo-50 hover:text-[#4F46E5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] dark:border-[#334155] dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-400/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Lớp 2: Badge Loại từ & Âm Hán Việt */}
            {(hasPartOfSpeech || hasHanViet) && (
              <div className="flex flex-wrap items-center gap-2">
                {hasPartOfSpeech && (
                  <Badge variant="primary">{card.partOfSpeech}</Badge>
                )}
                {hasHanViet && (
                  <Badge variant="warning" className="tracking-wide uppercase">
                    {card.hanViet}
                  </Badge>
                )}
              </div>
            )}

            {/* Lớp 3: Nghĩa tiếng Việt nổi bật */}
            <div>
              <p className="text-2xl font-extrabold tracking-tight text-[#4F46E5] sm:text-3xl dark:text-indigo-300">
                {card.meaning}
              </p>
            </div>

            {/* Lớp 4: Khung Câu ví dụ + Loa riêng */}
            {hasExample && (
              <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-slate-50/90 p-3.5 sm:p-4 dark:border-[#334155] dark:bg-slate-800/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    Câu ví dụ
                  </span>
                  <AudioControls
                    size="sm"
                    onPlayNormal={() => onSpeakExample(1.0)}
                    onPlaySlow={() => onSpeakExample(0.75)}
                    activeKey={activeAudioKey}
                    normalKey={`example-normal-${card.id}`}
                    slowKey={`example-slow-${card.id}`}
                    disabled={!isSpeechSupported}
                    tooltip={speechTooltip}
                    targetLabel="câu ví dụ"
                  />
                </div>

                <FuriganaText
                  text={card.exampleJp}
                  showFurigana={showFurigana}
                  as="p"
                  className="text-base font-medium text-[#0F172A] sm:text-lg dark:text-slate-100"
                  rtClassName="text-[0.58em] font-normal text-slate-500 dark:text-slate-400"
                />

                {hasExampleVi && (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {card.exampleVi}
                  </p>
                )}
              </div>
            )}

            {/* Lớp 5: Ghi chú (chỉ hiển thị khi không rỗng) */}
            {hasNote && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/75 p-3.5 text-sm text-slate-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-slate-200">
                <Lightbulb
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-[11px] font-bold tracking-wider text-amber-700 uppercase dark:text-amber-300">
                    Ghi chú
                  </span>
                  <p className="leading-relaxed">{card.note}</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-[#E2E8F0]/80 pt-3.5 text-xs font-semibold text-slate-400 dark:border-[#334155]/80 dark:text-slate-500">
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chạm vào thẻ để lật lại mặt trước</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

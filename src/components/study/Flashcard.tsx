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
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="preserve-3d kf-focus-ring relative grid w-full cursor-pointer rounded-2xl"
      >
        {/* MẶT TRƯỚC (FRONT) — Tactile Stationery Paper */}
        <div
          aria-hidden={isFlipped}
          className={cn(
            'surface-stationery backface-hidden col-start-1 row-start-1 flex min-h-[350px] flex-col justify-between rounded-2xl p-6 transition-colors sm:min-h-[410px] sm:p-8',
            isFlipped ? 'pointer-events-none' : 'pointer-events-auto',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              Mặt trước
            </span>
            <div className="flex items-center gap-2">
              {card.kanji && (
                <span className="font-mono-num rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kanji
                </span>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={handleEditClick}
                  aria-label="Sửa nhanh thẻ này"
                  title="Sửa nhanh thẻ (E)"
                  className="kf-focus-ring kf-hover-subtle inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border-hairline)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)] active:scale-[0.96]"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
            <FuriganaText
              text={displayWord}
              showFurigana={showFurigana}
              as="div"
              className="text-4xl font-medium tracking-[0.02em] text-[var(--ink-primary)] sm:text-[54px]"
              rtClassName="text-[0.35em] font-normal text-[var(--accent)]"
            />

            <p
              aria-hidden={!showRomaji || !hasRomaji}
              className={cn(
                'font-mono-num mt-3 min-h-[1.5rem] text-sm tracking-wide text-[var(--ink-muted)] transition-opacity duration-150 sm:text-base',
                showRomaji && hasRomaji
                  ? 'opacity-100'
                  : 'pointer-events-none select-none opacity-0',
              )}
            >
              {hasRomaji ? card.romaji : '\u00A0'}
            </p>

            <div className="mt-6">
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

          <div className="flex items-center justify-center gap-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--ink-muted)]">
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Chạm vào thẻ để xem nghĩa</span>
          </div>
        </div>

        {/* MẶT SAU (BACK) — 5 lớp thông tin tách bằng khoảng trắng & hairline */}
        <div
          aria-hidden={!isFlipped}
          className={cn(
            'surface-stationery backface-hidden rotate-y-180 col-start-1 row-start-1 flex min-h-[350px] flex-col justify-between rounded-2xl p-5 transition-colors sm:min-h-[410px] sm:p-8',
            isFlipped ? 'pointer-events-auto' : 'pointer-events-none',
          )}
        >
          <div className="space-y-5">
            {/* Lớp 1: Từ vựng + Furigana + Romaji + Loa */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div className="min-w-0 flex-1">
                <FuriganaText
                  text={displayWord}
                  showFurigana={showFurigana}
                  as="div"
                  className="text-2xl font-medium text-[var(--ink-primary)] sm:text-3xl"
                  rtClassName="text-[0.42em] font-normal text-[var(--accent)]"
                />
                {hasRomaji && showRomaji && (
                  <p className="font-mono-num mt-1 text-xs text-[var(--ink-muted)] sm:text-sm">
                    {card.romaji}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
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
                    title="Sửa nhanh thẻ (E)"
                    className="kf-focus-ring kf-hover-subtle inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--border-hairline)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)] active:scale-[0.96]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Lớp 2 & 3: Loại từ, Hán Việt & Nghĩa tiếng Việt nổi bật */}
            <div className="space-y-2.5">
              {(hasPartOfSpeech || hasHanViet) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {hasPartOfSpeech && (
                    <Badge variant="primary">{card.partOfSpeech}</Badge>
                  )}
                  {hasHanViet && (
                    <Badge variant="warning" className="tracking-wider uppercase">
                      {card.hanViet}
                    </Badge>
                  )}
                </div>
              )}

              <p className="font-display text-2xl font-semibold leading-snug text-[var(--accent)] sm:text-[28px]">
                {card.meaning}
              </p>
            </div>

            {/* Lớp 4: Câu ví dụ trên nền kem ấm nhẹ + vạch nhấn mảnh */}
            {hasExample && (
              <div className="space-y-2 rounded-[12px] border-l-2 border-[var(--accent)]/45 bg-[var(--bg-subtle)]/80 py-3.5 pr-3.5 pl-4 sm:py-4 sm:pr-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium tracking-[0.06em] text-[var(--ink-muted)] uppercase">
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
                  className="text-base font-normal leading-relaxed text-[var(--ink-primary)] sm:text-[17px]"
                  rtClassName="text-[0.56em] font-normal text-[var(--ink-muted)]"
                />

                {hasExampleVi && (
                  <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {card.exampleVi}
                  </p>
                )}
              </div>
            )}

            {/* Lớp 5: Ghi chú học tập nền mật ong dịu nhẹ */}
            {hasNote && (
              <div className="flex items-start gap-2.5 rounded-[12px] bg-[var(--warning-tint)]/80 px-3.5 py-3 text-sm text-[var(--ink-primary)]">
                <Lightbulb
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-[11px] font-medium tracking-[0.06em] text-[var(--warning)] uppercase">
                    Ghi chú
                  </span>
                  <p className="leading-relaxed text-[var(--ink-secondary)]">
                    {card.note}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-muted)]">
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Chạm vào thẻ để lật lại mặt trước</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

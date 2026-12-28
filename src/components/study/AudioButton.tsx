import type { KeyboardEvent, MouseEvent } from 'react';
import { Turtle, Volume2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { SpeechRate } from '../../utils/speech';

export interface AudioButtonProps {
  rate?: SpeechRate;
  isPlaying?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  ariaLabel?: string;
  title?: string;
  onPlay: () => void;
  className?: string;
}

export function AudioButton({
  rate = 1.0,
  isPlaying = false,
  disabled = false,
  size = 'md',
  showLabel = true,
  ariaLabel,
  title,
  onPlay,
  className,
}: AudioButtonProps) {
  const isSlow = rate === 0.75;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!disabled) {
      onPlay();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.stopPropagation();
    }
  };

  const defaultLabel = isSlow ? 'Nghe chậm 0.75x' : 'Nghe phát âm 1.0x';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={ariaLabel ?? defaultLabel}
      title={title ?? defaultLabel}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border font-bold select-none transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:scale-95 disabled:pointer-events-none disabled:opacity-45',
        size === 'sm' ? 'h-8 gap-1.5 px-2.5 text-xs' : 'h-10 gap-1.5 px-3.5 text-sm',
        isPlaying
          ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-sm dark:border-indigo-400 dark:bg-indigo-500 dark:text-white'
          : isSlow
            ? 'border-amber-200 bg-amber-50/90 text-amber-700 hover:border-amber-300 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25'
            : 'border-indigo-200 bg-indigo-50/90 text-[#4F46E5] hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25',
        className,
      )}
    >
      {isSlow ? (
        <Turtle
          className={cn(
            size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isPlaying && 'animate-pulse',
          )}
          aria-hidden="true"
        />
      ) : (
        <Volume2
          className={cn(
            size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isPlaying && 'animate-pulse',
          )}
          aria-hidden="true"
        />
      )}
      {showLabel && <span>{isSlow ? '0.75x' : '1.0x'}</span>}
    </button>
  );
}

export interface AudioControlsProps {
  onPlayNormal: () => void;
  onPlaySlow: () => void;
  activeKey: string | null;
  normalKey: string;
  slowKey: string;
  disabled?: boolean;
  tooltip?: string;
  size?: 'sm' | 'md';
  targetLabel?: string;
  className?: string;
}

export function AudioControls({
  onPlayNormal,
  onPlaySlow,
  activeKey,
  normalKey,
  slowKey,
  disabled = false,
  tooltip,
  size = 'md',
  targetLabel = 'từ vựng',
  className,
}: AudioControlsProps) {
  return (
    <div
      className={cn('inline-flex items-center gap-2', className)}
      onClick={(event) => event.stopPropagation()}
    >
      <AudioButton
        rate={1.0}
        size={size}
        disabled={disabled}
        isPlaying={activeKey === normalKey}
        onPlay={onPlayNormal}
        ariaLabel={`Nghe ${targetLabel} tốc độ chuẩn 1.0x`}
        title={tooltip ?? `Nghe ${targetLabel} (1.0x)`}
      />
      <AudioButton
        rate={0.75}
        size={size}
        disabled={disabled}
        isPlaying={activeKey === slowKey}
        onPlay={onPlaySlow}
        ariaLabel={`Nghe ${targetLabel} tốc độ chậm 0.75x`}
        title={tooltip ?? `Nghe chậm ${targetLabel} (0.75x)`}
      />
    </div>
  );
}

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
        'kf-focus-ring inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[10px] border font-medium select-none transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' ? 'h-8 gap-1.5 px-2.5 text-xs' : 'h-9 gap-1.5 px-3 text-xs sm:text-sm',
        isPlaying
          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
          : isSlow
            ? 'border-[var(--warning-border)] bg-[var(--warning-tint)] text-[var(--warning)] hover:brightness-95'
            : 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)] hover:bg-[var(--accent-tint-hover)]',
        className,
      )}
    >
      {isSlow ? (
        <Turtle
          className={cn(
            size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isPlaying && 'animate-pulse',
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ) : (
        <Volume2
          className={cn(
            size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isPlaying && 'animate-pulse',
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
      {showLabel && (
        <span className="font-mono-num">{isSlow ? '0.75x' : '1.0x'}</span>
      )}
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
      className={cn('inline-flex items-center gap-1.5', className)}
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

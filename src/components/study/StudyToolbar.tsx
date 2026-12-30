import { ALargeSmall, Languages, Volume2, VolumeX } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface StudyToolbarProps {
  showFurigana: boolean;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  onToggleFurigana: () => void;
  onToggleRomaji: () => void;
  onToggleAutoPlay: () => void;
  speechSupported?: boolean;
}

interface TogglePillProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  icon: typeof Languages;
  disabled?: boolean;
  title?: string;
}

function TogglePill({
  label,
  checked,
  onToggle,
  icon: Icon,
  disabled = false,
  title,
}: TogglePillProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      onClick={onToggle}
      className={cn(
        'kf-focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium select-none transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 sm:px-3.5',
        checked
          ? 'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]'
          : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150',
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]',
        )}
      >
        <span
          className={cn(
            'inline-block h-3 w-3 rounded-full bg-[var(--bg-surface)] shadow-xs transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#F2F0EB]',
            checked ? 'translate-x-3.5' : 'translate-x-0.5',
          )}
        />
      </span>
    </button>
  );
}

export function StudyToolbar({
  showFurigana,
  showRomaji,
  autoPlayAudio,
  onToggleFurigana,
  onToggleRomaji,
  onToggleAutoPlay,
  speechSupported = true,
}: StudyToolbarProps) {
  return (
    <div
      aria-label="Tùy chỉnh hiển thị phiên học"
      className="flex flex-wrap items-center justify-center gap-2"
    >
      <TogglePill
        label="Furigana"
        checked={showFurigana}
        onToggle={onToggleFurigana}
        icon={Languages}
        title="Bật hoặc tắt phiên âm Furigana trên chữ Kanji (F)"
      />
      <TogglePill
        label="Romaji"
        checked={showRomaji}
        onToggle={onToggleRomaji}
        icon={ALargeSmall}
        title="Bật hoặc tắt phiên âm chữ Latin (O)"
      />
      <TogglePill
        label="Tự động đọc"
        checked={autoPlayAudio && speechSupported}
        onToggle={onToggleAutoPlay}
        icon={autoPlayAudio && speechSupported ? Volume2 : VolumeX}
        disabled={!speechSupported}
        title={
          speechSupported
            ? 'Tự động phát âm khi chuyển sang thẻ mới'
            : 'Trình duyệt không hỗ trợ Web Speech API'
        }
      />
    </div>
  );
}

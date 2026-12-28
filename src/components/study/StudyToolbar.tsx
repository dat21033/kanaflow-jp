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
        'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold select-none transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 sm:px-3.5 sm:text-sm',
        checked
          ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5] shadow-xs dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-200'
          : 'border-[#E2E8F0] bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#1E293B] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800',
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150',
          checked
            ? 'bg-[#4F46E5] dark:bg-indigo-400'
            : 'bg-slate-300 dark:bg-slate-600',
        )}
      >
        <span
          className={cn(
            'inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-150',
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
      className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
    >
      <TogglePill
        label="Furigana"
        checked={showFurigana}
        onToggle={onToggleFurigana}
        icon={Languages}
        title="Bật hoặc tắt phiên âm Furigana trên chữ Kanji"
      />
      <TogglePill
        label="Romaji"
        checked={showRomaji}
        onToggle={onToggleRomaji}
        icon={ALargeSmall}
        title="Bật hoặc tắt phiên âm chữ Latin (Romaji)"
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

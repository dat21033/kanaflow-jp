import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  Gauge,
  Moon,
  Palette,
  Sliders,
  Sun,
  Target,
  Volume2,
} from 'lucide-react';
import { AccountSyncCard } from '../components/auth/AccountSyncCard';
import { InstallAppCard } from '../components/pwa/InstallAppCard';
import { SharedDecksSection } from '../components/share/SharedDecksSection';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { DEFAULT_USER_SETTINGS, storageService } from '../services/storage';
import type { ThemeMode, UserSettings } from '../types';
import { cn } from '../utils/cn';

const DAILY_GOAL_OPTIONS = [10, 20, 30, 50] as const;
const BATCH_SIZE_OPTIONS = [5, 6, 7] as const;
const AUDIO_RATE_OPTIONS: Array<{ value: 1.0 | 0.75; label: string }> = [
  { value: 1.0, label: '1.0x (Chuẩn)' },
  { value: 0.75, label: '0.75x (Chậm)' },
];

interface ToggleSwitchProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (nextValue: boolean) => void;
}

function ToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: ToggleSwitchProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <label htmlFor={id} className="cursor-pointer space-y-0.5">
        <span className="block text-sm font-medium text-[var(--ink-primary)]">
          {label}
        </span>
        <span className="block text-xs text-[var(--ink-muted)]">
          {description}
        </span>
      </label>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'kf-focus-ring relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150',
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]',
        )}
      >
        <span
          className={cn(
            'inline-block h-4.5 w-4.5 transform rounded-full bg-[var(--bg-surface)] shadow-xs transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#F2F0EB]',
            checked ? 'translate-x-5.5' : 'translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const { storageMode, storageVersion } = useAuth();

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [dailyGoalInput, setDailyGoalInput] = useState<string>(
    String(DEFAULT_USER_SETTINGS.dailyGoal),
  );
  const [isLoaded, setIsLoaded] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoaded(false);
    void storageService.getSettings().then((loaded) => {
      if (!cancelled) {
        setSettings(loaded);
        setDailyGoalInput(String(loaded.dailyGoal));
        setIsLoaded(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storageVersion]);

  const persistUpdate = async (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.dailyGoal !== undefined) {
      setDailyGoalInput(String(patch.dailyGoal));
    }
    try {
      const updated = await storageService.updateSettings(patch);
      setSettings(updated);
      setDailyGoalInput(String(updated.dailyGoal));
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1800);
    } catch {
      showToast('Không thể lưu cài đặt. Vui lòng thử lại.', 'error');
    }
  };

  const handleDailyGoalInputChange = (rawValue: string) => {
    setDailyGoalInput(rawValue);
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 200) {
      void persistUpdate({ dailyGoal: parsed });
    }
  };

  const handleDailyGoalInputBlur = () => {
    const parsed = Number.parseInt(dailyGoalInput, 10);
    if (!Number.isFinite(parsed)) {
      setDailyGoalInput(String(settings.dailyGoal));
      return;
    }
    const clamped = Math.max(1, Math.min(200, parsed));
    setDailyGoalInput(String(clamped));
    if (clamped !== settings.dailyGoal) {
      void persistUpdate({ dailyGoal: clamped });
    }
  };

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    void persistUpdate({ theme: nextTheme });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[var(--ink-primary)] sm:text-[28px]">
            Cài đặt
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            Tùy chỉnh tài khoản, giao diện, nhịp độ học và hiển thị tiếng Nhật theo thói quen của bạn
          </p>
        </div>
        <Badge variant={justSaved ? 'success' : 'neutral'}>
          {justSaved ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Đã lưu thay đổi
            </>
          ) : isLoaded ? (
            storageMode === 'cloud'
              ? 'Tự động đồng bộ Cloud'
              : 'Tự động lưu cục bộ'
          ) : (
            'Đang tải...'
          )}
        </Badge>
      </div>

      {/* Tài khoản & Đồng bộ Cloud */}
      <AccountSyncCard />

      {/* Các bộ từ đã chia sẻ (chỉ hiển thị khi đã đăng nhập Cloud) */}
      <SharedDecksSection />

      {/* Cài đặt ứng dụng PWA lên màn hình chính */}
      <InstallAppCard />

      {/* Giao diện Light / Dark Mode */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-4.5 w-4.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Giao diện hiển thị
          </h2>
        </div>

        <div
          className="grid grid-cols-2 gap-3"
          role="radiogroup"
          aria-label="Chọn giao diện sáng hoặc tối"
        >
          <button
            type="button"
            role="radio"
            aria-checked={theme === 'light'}
            onClick={() => handleThemeChange('light')}
            className={cn(
              'kf-focus-ring flex cursor-pointer items-center justify-center gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98]',
              theme === 'light'
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)]',
            )}
          >
            <Sun className="h-4 w-4 text-[var(--warning)]" strokeWidth={1.75} aria-hidden="true" />
            <span>Light Mode</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={theme === 'dark'}
            onClick={() => handleThemeChange('dark')}
            className={cn(
              'kf-focus-ring flex cursor-pointer items-center justify-center gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98]',
              theme === 'dark'
                ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 text-[var(--ink-secondary)]',
            )}
          >
            <Moon className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
            <span>Dark Mode</span>
          </button>
        </div>
      </Card>

      {/* Mục tiêu ngày & Kích thước cụm học */}
      <Card className="space-y-6">
        <div className="flex items-center gap-2">
          <Sliders className="h-4.5 w-4.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Nhịp độ học tập
          </h2>
        </div>

        {/* Mục tiêu ngày */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
              <Target className="h-4 w-4 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
              Mục tiêu ngày
            </span>
            <Badge variant="primary" className="font-mono-num">
              {settings.dailyGoal} từ / ngày
            </Badge>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {DAILY_GOAL_OPTIONS.map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => void persistUpdate({ dailyGoal: goal })}
                className={cn(
                  'kf-focus-ring font-mono-num cursor-pointer rounded-[10px] border py-2 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98]',
                  settings.dailyGoal === goal
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {goal} từ
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label
              htmlFor="daily-goal-input"
              className="text-xs text-[var(--ink-secondary)]"
            >
              Hoặc nhập mục tiêu tùy chỉnh (1–200 từ/ngày):
            </label>
            <input
              id="daily-goal-input"
              type="number"
              min={1}
              max={200}
              inputMode="numeric"
              value={dailyGoalInput}
              onChange={(event) => handleDailyGoalInputChange(event.target.value)}
              onBlur={handleDailyGoalInputBlur}
              aria-label="Mục tiêu từ vựng mỗi ngày tùy chỉnh"
              className="kf-input font-mono-num w-24! px-3 py-1.5 text-right text-sm font-medium"
            />
          </div>
        </div>

        {/* Kích thước cụm học (5-7 từ) */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
              <BookOpen className="h-4 w-4 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
              Kích thước cụm học
            </span>
            <Badge variant="primary" className="font-mono-num">
              {settings.batchSize} từ / cụm
            </Badge>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Số từ mới học trong mỗi chặng Flashcard → Trắc nghiệm → Gõ từ (khuyến nghị 5–7 từ).
          </p>
          <div className="grid grid-cols-3 gap-2">
            {BATCH_SIZE_OPTIONS.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => void persistUpdate({ batchSize: size })}
                className={cn(
                  'kf-focus-ring font-mono-num cursor-pointer rounded-[10px] border py-2 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98]',
                  settings.batchSize === size
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {size} từ
              </button>
            ))}
          </div>
        </div>

        {/* Tốc độ đọc */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
              <Gauge className="h-4 w-4 text-[var(--ink-muted)]" strokeWidth={1.75} aria-hidden="true" />
              Tốc độ đọc phát âm mặc định
            </span>
            <Badge variant="neutral" className="font-mono-num">
              {settings.audioRate}x
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {AUDIO_RATE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => void persistUpdate({ audioRate: option.value })}
                className={cn(
                  'kf-focus-ring cursor-pointer rounded-[10px] border py-2 text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98]',
                  settings.audioRate === option.value
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'kf-hover-subtle border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Công tắc Furigana / Romaji / Tự động đọc */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4.5 w-4.5 text-[var(--accent)]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
            Hiển thị & Âm thanh
          </h2>
        </div>

        <div className="divide-y divide-[var(--border-subtle)]">
          <ToggleSwitch
            id="toggle-furigana"
            label="Hiển thị Furigana"
            description="Hiển thị cách đọc Kana nhỏ phía trên chữ Kanji"
            checked={settings.showFurigana}
            onChange={(value) => void persistUpdate({ showFurigana: value })}
          />
          <ToggleSwitch
            id="toggle-romaji"
            label="Hiển thị Romaji"
            description="Hiển thị phiên âm chữ cái Latinh hỗ trợ người mới bắt đầu"
            checked={settings.showRomaji}
            onChange={(value) => void persistUpdate({ showRomaji: value })}
          />
          <ToggleSwitch
            id="toggle-autoplay"
            label="Tự động đọc phát âm"
            description="Tự động phát giọng tiếng Nhật khi mở thẻ từ mới"
            checked={settings.autoPlayAudio}
            onChange={(value) => void persistUpdate({ autoPlayAudio: value })}
          />
        </div>
      </Card>
    </motion.div>
  );
}

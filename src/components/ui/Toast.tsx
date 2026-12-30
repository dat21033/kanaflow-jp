import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cn } from '../../utils/cn';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const TOAST_STYLES: Record<
  ToastType,
  { icon: typeof CheckCircle2; iconClass: string; accentBarClass: string }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-[var(--success)]',
    accentBarClass: 'bg-[var(--success)]',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-[var(--danger)]',
    accentBarClass: 'bg-[var(--danger)]',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-[var(--warning)]',
    accentBarClass: 'bg-[var(--warning)]',
  },
  info: {
    icon: Info,
    iconClass: 'text-[var(--accent)]',
    accentBarClass: 'bg-[var(--accent)]',
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-20 left-4 z-60 flex flex-col items-end gap-2 sm:right-6 sm:bottom-6 sm:left-auto"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const meta = TOAST_STYLES[toast.type];
            const Icon = meta.icon;

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                role="status"
                className="surface-popover pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-[14px] py-3 pr-3 pl-4"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-y-2.5 left-1.5 w-1 rounded-full',
                    meta.accentBarClass,
                  )}
                />
                <Icon
                  className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', meta.iconClass)}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-[var(--ink-primary)]">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Đóng thông báo"
                  className="kf-hover-subtle cursor-pointer rounded-lg p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast phải được sử dụng bên trong ToastProvider');
  }
  return context;
}

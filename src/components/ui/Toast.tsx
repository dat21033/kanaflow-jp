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
  { icon: typeof CheckCircle2; containerClass: string; iconClass: string }
> = {
  success: {
    icon: CheckCircle2,
    containerClass:
      'border-green-200 bg-white text-[#0F172A] dark:border-green-500/35 dark:bg-[#1E293B] dark:text-[#F8FAFC]',
    iconClass: 'text-[#22C55E]',
  },
  error: {
    icon: AlertCircle,
    containerClass:
      'border-red-200 bg-white text-[#0F172A] dark:border-red-500/35 dark:bg-[#1E293B] dark:text-[#F8FAFC]',
    iconClass: 'text-[#EF4444]',
  },
  warning: {
    icon: AlertTriangle,
    containerClass:
      'border-amber-200 bg-white text-[#0F172A] dark:border-amber-500/35 dark:bg-[#1E293B] dark:text-[#F8FAFC]',
    iconClass: 'text-[#F59E0B]',
  },
  info: {
    icon: Info,
    containerClass:
      'border-indigo-200 bg-white text-[#0F172A] dark:border-indigo-500/35 dark:bg-[#1E293B] dark:text-[#F8FAFC]',
    iconClass: 'text-[#4F46E5] dark:text-indigo-400',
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
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                role="status"
                className={cn(
                  'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg',
                  meta.containerClass,
                )}
              >
                <Icon
                  className={cn('mt-0.5 h-5 w-5 shrink-0', meta.iconClass)}
                  aria-hidden="true"
                />
                <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Đóng thông báo"
                  className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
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

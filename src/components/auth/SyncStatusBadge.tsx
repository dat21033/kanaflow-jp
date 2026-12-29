import {
  AlertTriangle,
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { SyncStatus } from '../../types';
import { cn } from '../../utils/cn';

export interface SyncStatusBadgeProps {
  status?: SyncStatus;
  compactOnMobile?: boolean;
  className?: string;
}

interface StatusMeta {
  label: string;
  shortLabel: string;
  icon: typeof HardDrive;
  containerClass: string;
  iconClass?: string;
}

const STATUS_META: Record<SyncStatus, StatusMeta> = {
  local: {
    label: 'Lưu cục bộ',
    shortLabel: 'Cục bộ',
    icon: HardDrive,
    containerClass:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  syncing: {
    label: 'Đang đồng bộ...',
    shortLabel: 'Đồng bộ...',
    icon: RefreshCw,
    containerClass:
      'border-indigo-200 bg-indigo-50 text-[#4F46E5] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300',
    iconClass: 'animate-spin',
  },
  synced: {
    label: 'Đã đồng bộ Cloud',
    shortLabel: 'Đã đồng bộ',
    icon: Cloud,
    containerClass:
      'border-green-200 bg-green-50 text-green-700 dark:border-green-500/30 dark:bg-green-500/15 dark:text-green-300',
  },
  offline: {
    label: 'Ngoại tuyến — lưu tạm',
    shortLabel: 'Ngoại tuyến',
    icon: CloudOff,
    containerClass:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
  },
  error: {
    label: 'Lỗi đồng bộ',
    shortLabel: 'Lỗi',
    icon: AlertTriangle,
    containerClass:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300',
  },
};

export function SyncStatusBadge({
  status,
  compactOnMobile = false,
  className,
}: SyncStatusBadgeProps) {
  const { syncStatus, isOnline } = useAuth();
  const effectiveStatus: SyncStatus =
    status ?? (!isOnline ? 'offline' : syncStatus);
  const meta = STATUS_META[effectiveStatus];
  const Icon = meta.icon;

  return (
    <span
      role="status"
      title={meta.label}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap transition-colors',
        meta.containerClass,
        className,
      )}
    >
      <Icon
        className={cn('h-3.5 w-3.5 shrink-0', meta.iconClass)}
        aria-hidden="true"
      />
      {compactOnMobile ? (
        <>
          <span className="sm:hidden">{meta.shortLabel}</span>
          <span className="hidden sm:inline">{meta.label}</span>
        </>
      ) : (
        <span>{meta.label}</span>
      )}
    </span>
  );
}

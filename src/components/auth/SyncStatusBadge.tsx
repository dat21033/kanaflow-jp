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
      'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
  },
  syncing: {
    label: 'Đang đồng bộ...',
    shortLabel: 'Đồng bộ...',
    icon: RefreshCw,
    containerClass:
      'border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--accent)]',
    iconClass: 'animate-spin',
  },
  synced: {
    label: 'Đã đồng bộ Cloud',
    shortLabel: 'Đã đồng bộ',
    icon: Cloud,
    containerClass:
      'border-[var(--success-border)] bg-[var(--success-tint)] text-[var(--success)]',
  },
  offline: {
    label: 'Ngoại tuyến — lưu tạm',
    shortLabel: 'Ngoại tuyến',
    icon: CloudOff,
    containerClass:
      'border-[var(--warning-border)] bg-[var(--warning-tint)] text-[var(--warning)]',
  },
  error: {
    label: 'Lỗi đồng bộ',
    shortLabel: 'Lỗi',
    icon: AlertTriangle,
    containerClass:
      'border-[var(--danger-border)] bg-[var(--danger-tint)] text-[var(--danger)]',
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
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none whitespace-nowrap transition-colors',
        meta.containerClass,
        className,
      )}
    >
      <Icon
        className={cn('h-3.5 w-3.5 shrink-0', meta.iconClass)}
        strokeWidth={1.75}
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

import { useEffect, useRef } from 'react';

export interface KeyboardShortcut {
  /** Giá trị `event.key` cần khớp (không phân biệt hoa/thường cho chữ cái đơn) */
  key: string;
  /** Giá trị `event.code` thay thế (hữu ích cho tổ hợp `Alt + H` trên macOS/Windows) */
  code?: string;
  /** Yêu cầu giữ phím Alt / Option */
  alt?: boolean;
  /** Yêu cầu giữ phím Ctrl hoặc Meta */
  ctrlOrMeta?: boolean;
  /** Yêu cầu hoặc cấm giữ Shift (bỏ trống cho ký tự đặc biệt như '?') */
  shift?: boolean;
  /**
   * Chỉ cho phép chạy trong ô nhập liệu khi đi kèm tổ hợp modifier (`Alt`/`Ctrl`/`Meta`) hoặc `Escape`.
   * Các phím đơn không modifier luôn bị chặn tuyệt đối khi focus input/textarea/contentEditable.
   */
  allowInInput?: boolean;
  /** Bật/tắt riêng phím tắt này */
  enabled?: boolean;
  /** Có gọi `event.preventDefault()` khi khớp không (mặc định `true`) */
  preventDefault?: boolean;
  /** Cho phép kích hoạt lặp khi giữ phím (mặc định `false`) */
  allowRepeat?: boolean;
  handler: (event: KeyboardEvent) => void;
}

export interface UseKeyboardShortcutsOptions {
  /** Tắt toàn bộ bộ phím tắt (VD: khi đang mở Modal) */
  enabled?: boolean;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Kiểm tra phần tử có phải là vùng nhập liệu hay không.
 */
export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (EDITABLE_TAGS.has(target.tagName)) {
    return true;
  }

  if (target.isContentEditable) {
    return true;
  }

  return target.closest('[contenteditable="true"]') !== null;
}

function isSingleAsciiLetter(key: string): boolean {
  return key.length === 1 && /[a-zA-Z]/.test(key);
}

function matchesShortcut(
  event: KeyboardEvent,
  shortcut: KeyboardShortcut,
): boolean {
  if (shortcut.enabled === false) {
    return false;
  }

  if (event.repeat && !shortcut.allowRepeat) {
    return false;
  }

  const wantsAlt = Boolean(shortcut.alt);
  const wantsCtrlOrMeta = Boolean(shortcut.ctrlOrMeta);

  if (event.altKey !== wantsAlt) {
    return false;
  }

  const hasCtrlOrMeta = event.ctrlKey || event.metaKey;
  if (hasCtrlOrMeta !== wantsCtrlOrMeta) {
    return false;
  }

  if (shortcut.shift !== undefined) {
    if (event.shiftKey !== shortcut.shift) {
      return false;
    }
  } else if (isSingleAsciiLetter(shortcut.key) && event.shiftKey) {
    return false;
  }

  if (shortcut.code && event.code === shortcut.code) {
    return true;
  }

  if (shortcut.key === ' ') {
    return event.key === ' ' || event.code === 'Space';
  }

  if (isSingleAsciiLetter(shortcut.key)) {
    return event.key.toLowerCase() === shortcut.key.toLowerCase();
  }

  return event.key === shortcut.key;
}

/**
 * Hook lắng nghe phím tắt bàn phím an toàn:
 * - Tự động vô hiệu hóa toàn bộ phím đơn không modifier khi focus ở INPUT/TEXTAREA/SELECT/contentEditable.
 * - Bỏ qua khi đang gõ bằng bộ gõ IME (`event.isComposing`).
 * - Cho phép tắt hoàn toàn qua `options.enabled = false` khi đang mở Modal.
 */
export function useKeyboardShortcuts(
  shortcuts: readonly KeyboardShortcut[],
  options: UseKeyboardShortcutsOptions = {},
): void {
  const { enabled = true } = options;
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) {
        return;
      }

      const inEditable =
        isEditableElement(event.target) ||
        isEditableElement(document.activeElement);

      for (const shortcut of shortcutsRef.current) {
        if (!matchesShortcut(event, shortcut)) {
          continue;
        }

        if (inEditable) {
          const hasModifier = Boolean(shortcut.alt || shortcut.ctrlOrMeta);
          const isAllowedSpecial = shortcut.key === 'Escape';
          if (!shortcut.allowInInput || (!hasModifier && !isAllowedSpecial)) {
            continue;
          }
        }

        if (shortcut.preventDefault !== false) {
          event.preventDefault();
        }
        shortcut.handler(event);
        break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled]);
}

import {
  DEFAULT_USER_SETTINGS,
  DEFAULT_USER_STATS,
  LocalStorageService,
} from './localStorage.service';
import type { IStorageService } from './storage.interface';

/**
 * Điểm truy cập duy nhất cho tầng lưu trữ trong toàn bộ UI.
 * Khi chuyển sang Cloud Firestore ở Giai đoạn 6, chỉ cần hoán đổi implementation tại đây.
 */
export const storageService: IStorageService = new LocalStorageService();

export { DEFAULT_USER_SETTINGS, DEFAULT_USER_STATS };

# KanaFlow — Ứng dụng Học Từ Vựng Tiếng Nhật Thông Minh

**KanaFlow** là ứng dụng web (PWA) học từ vựng tiếng Nhật theo phong cách năng động, tối ưu cho cả máy tính và điện thoại, hỗ trợ hoạt động ngoại tuyến và đồng bộ Cloud qua Firebase.

## Tính năng chính

- **Flashcard 3D & Furigana thông minh:** Hỗ trợ cú pháp `Chữ[đọc]` (ví dụ `食[た]べる`), bật/tắt Furigana, Romaji tức thì và phát âm tiếng Nhật (Web Speech API tốc độ `1.0x` / `0.75x`).
- **4 chế độ học tập:** Học bài mới theo cụm 5–7 từ (Flashcard → Trắc nghiệm → Gõ từ), Trắc nghiệm 4 đáp án, Luyện gõ Kana tự động từ Romaji (WanaKana) và Ôn tập SRS theo thuật toán SM-2.
- **Nhập / Xuất dữ liệu từ Gemini:** Import nhanh từ JSON/CSV hoặc dán trực tiếp từ Gemini, tự phát hiện trùng lặp (giữ nguyên tiến độ SRS khi ghi đè) và Export JSON/CSV (UTF-8 BOM cho Excel).
- **Đồng bộ Cloud & Offline:** Đăng nhập Google qua Firebase Auth, đồng bộ đa thiết bị với Firestore Offline Persistence và công cụ chuyển dữ liệu cục bộ lên Cloud.
- **Chia sẻ bộ từ công khai:** Tạo đường dẫn `/share/:shareId` chỉ chứa nội dung từ vựng thuần (lọc bỏ dữ liệu SRS cá nhân) để bạn bè xem trước và lưu bản sao.
- **Cài đặt như ứng dụng (PWA):** Hỗ trợ cài lên màn hình chính trên Android, iOS Safari và Desktop; thông báo cập nhật phiên bản mới ngay trong ứng dụng.

## Chạy cục bộ (Local Development)

1. Cài đặt thư viện:
   ```bash
   npm install
   ```

2. Thiết lập biến môi trường Firebase (nếu dùng Cloud Sync & Chia sẻ):
   - Sao chép file `.env.example` thành `.env.local`.
   - Điền các thông số Web App lấy từ **Firebase Console → Project Settings → General → Your apps**:
     ```env
     VITE_FIREBASE_API_KEY=...
     VITE_FIREBASE_AUTH_DOMAIN=...
     VITE_FIREBASE_PROJECT_ID=...
     VITE_FIREBASE_STORAGE_BUCKET=...
     VITE_FIREBASE_MESSAGING_SENDER_ID=...
     VITE_FIREBASE_APP_ID=...
     ```
   - *(Nếu chưa cấu hình `.env.local`, ứng dụng vẫn hoạt động đầy đủ ở chế độ cục bộ với LocalStorage.)*

3. Chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```

4. Kiểm tra kiểu TypeScript và build production:
   ```bash
   npx tsc --noEmit
   npm run build
   npm run preview
   ```

## Thiết lập Firestore Security Rules

Dự án đã chuẩn bị sẵn quy tắc bảo mật cô lập dữ liệu cá nhân (`users/{uid}/...`) và quy tắc chia sẻ công khai (`sharedDecks/{shareId}`) tại `firestore.rules`.

Triển khai rules lên Firebase bằng Firebase CLI:

```bash
firebase login
firebase use <PROJECT_ID>
firebase deploy --only firestore:rules
```

## Triển khai Production (Deploy)

### Cách 1: Deploy lên Vercel (Khuyến nghị)
1. Kết nối repository lên [Vercel](https://vercel.com) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Thêm đầy đủ 6 biến `VITE_FIREBASE_*` trong **Project Settings → Environment Variables**.
3. File `vercel.json` đã cấu hình sẵn SPA rewrites và Cache-Control cho Service Worker (`sw.js`) nên F5 trên các tuyến `/decks/...`, `/study/...`, `/share/...` không bị lỗi 404.

### Cách 2: Deploy lên Firebase Hosting
1. Build dự án:
   ```bash
   npm run build
   ```
2. Triển khai Hosting (và Firestore Rules) theo cấu hình `firebase.json`:
   ```bash
   firebase deploy --only hosting,firestore:rules
   ```

> **Lưu ý quan trọng sau khi Deploy:**
> Truy cập **Firebase Console → Authentication → Settings → Authorized domains** và thêm tên miền thật của bạn (ví dụ `kanaflow.vercel.app` hoặc tên miền tùy chỉnh) để nút **Đăng nhập bằng Google** hoạt động bình thường trên môi trường production.

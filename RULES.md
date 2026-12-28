# RULES.md — Quy chuẩn Kỹ thuật & Kiến trúc Dự án KanaFlow

File này là nguồn chân lý bắt buộc cho mọi lượt viết code, chỉnh sửa và mở rộng tính năng trong suốt 8 giai đoạn phát triển ứng dụng web học từ vựng tiếng Nhật **KanaFlow**.

---

## 1. Kỷ luật theo Giai đoạn (Stage Discipline)
- **Đúng phạm vi:** Chỉ cài đặt thư viện và viết mã nguồn phục vụ cho giai đoạn đang được yêu cầu. Tuyệt đối không tự ý cài trước gói của các giai đoạn sau (ví dụ: không cài Firebase, WanaKana, PapaParse hay PWA plugin khi chưa tới giai đoạn tương ứng).
- **Bảo toàn mã nguồn cũ:** Không tự ý xóa, đổi tên export hoặc làm vỡ tính năng đã nghiệm thu ở các giai đoạn trước. Nếu buộc phải thay đổi chữ ký hàm hay interface cốt lõi, phải giải thích lý do và cập nhật đồng bộ toàn bộ nơi gọi.
- **Lập kế hoạch trước khi sửa lớn:** Khi thay đổi từ 3 file trở lên hoặc thêm module lõi, luôn liệt kê danh sách file sẽ tạo/sửa trước khi thực thi.
- **Tách nhỏ file hợp lý:** Không nhồi toàn bộ logic và UI vào một file quá lớn (ưu tiên giữ component dưới 250–300 dòng; tách logic phức tạp ra `utils/`, `hooks/` hoặc `services/`).

---

## 2. Kiến trúc & Tách biệt Trách nhiệm (Architecture)
Tuân thủ chặt chẽ cấu trúc thư mục trong `src/`:

    src/
    ├── components/
    │   ├── layout/      # Khung bố cục (AppLayout, Navbar, MobileBottomNav)
    │   ├── ui/          # Component UI tái sử dụng (Button, Card, Modal, Badge...)
    │   └── study/       # Component phục vụ phiên học (Flashcard, Quiz, Typing, Audio...)
    ├── contexts/        # React Context toàn cục (ThemeContext, AuthContext...)
    ├── hooks/           # Custom hooks (useKeyboardShortcuts, useSpeech, useSettings...)
    ├── pages/           # Trang theo route (Dashboard, DeckDetail, Study, Settings, Share, Login)
    ├── services/        # Tầng đọc/ghi dữ liệu (storage.interface.ts, localStorage, firestore)
    ├── types/           # Toàn bộ TypeScript interfaces/types dùng chung
    └── utils/           # Hàm thuần không phụ thuộc React (furigana, srs, importParser, cn)

- **Đảo ngược phụ thuộc tầng lưu trữ (QUAN TRỌNG):** Các trang (`pages/`) và component UI **chỉ được gọi** thông qua `IStorageService` (hoặc hook bọc ngoài `IStorageService`). Tuyệt đối không gọi trực tiếp `localStorage` hay SDK của Firebase rải rác trong UI để đảm bảo chuyển đổi mượt từ Local (Giai đoạn 3) sang Cloud Firestore (Giai đoạn 6).
- **Hàm thuần cho logic lõi:** Parser Furigana, thuật toán SRS SM-2, bộ chuẩn hóa đáp án Gõ từ và bộ phát hiện trùng lặp Import phải viết thành hàm thuần (pure functions) trong `src/utils/`, không dính state của React để dễ kiểm thử độc lập.

---

## 3. Quy chuẩn TypeScript & Hợp đồng Dữ liệu (Data Contract)
- **Strict Type Safety:** Không dùng `any` (nếu dữ liệu chưa rõ cấu trúc như JSON import, dùng `unknown` và validate rõ ràng trước khi ép kiểu).
- **Single Source of Truth:** Mọi kiểu dữ liệu (`Card`, `Deck`, `SRSState`, `UserSettings`, `UserStats`, `ImportDeckPayload`) phải được import từ `src/types/index.ts`, không định nghĩa trùng lặp ở file khác.
- **Timestamp thống nhất:** Mọi trường thời gian (`createdAt`, `updatedAt`, `nextReviewAt`, `lastReviewedAt`) đều dùng `number` (epoch milliseconds) trong lớp ứng dụng để tương thích giữa `localStorage` và Firestore.
- **Chấp nhận dữ liệu thiếu an toàn:** Trường `kanji`, `hanViet`, `partOfSpeech`, `exampleJp`, `exampleVi`, `note` có thể là chuỗi rỗng `""`. UI phải xử lý hiển thị đẹp khi các trường này rỗng, không được báo lỗi runtime hay hiển thị `undefined`.

---

## 4. Quy tắc Nghiệp vụ Bất biến (Domain Invariants)
Các quy tắc sau không được thay đổi hay lược bỏ ở bất kỳ giai đoạn nào:

1. **Định dạng Furigana:** Chuỗi có dạng `Chữ[đọc]` (ví dụ `食[た]べる`, `学[がく]生[せい]`) luôn được parse sang thẻ HTML `ruby` và `rt`. Việc bật/tắt Furigana điều khiển ẩn/hiện phần `rt` tức thì mà không làm nhảy bố cục dòng.
2. **Import từ Gemini & Chống trùng lặp:**
   - Hỗ trợ cả tải file (`.json`, `.csv`) và dán trực tiếp văn bản.
   - Tự động bóc tách khối code JSON nếu người dùng copy kèm dấu markdown từ Gemini.
   - Khi phát hiện trùng thẻ trong cùng bộ bài và người dùng chọn **Ghi đè cập nhật**, chỉ cập nhật nội dung từ vựng và **bắt buộc giữ nguyên trạng thái `srs`** hiện tại của thẻ đó.
   - Export CSV bắt buộc thêm ký tự UTF-8 BOM (`\uFEFF`) ở đầu file để mở trên Excel không bị lỗi font tiếng Việt và tiếng Nhật.
3. **Thuật toán SRS (SM-2 cải tiến):**
   - `easeFactor` mặc định `2.5` và không bao giờ giảm thấp hơn `1.3`.
   - Thẻ chỉ đạt trạng thái `mastered` khi `interval >= 21` (ngày).
   - Ở luồng học bài mới theo cụm (5–7 từ), thẻ chỉ chuyển từ `new` sang `review` (vào lịch nhắc SRS) sau khi hoàn thành cả 3 chặng: Flashcard → Trắc nghiệm → Gõ từ.
4. **Gõ từ (WanaKana) & Chấm điểm linh hoạt:**
   - Tự động nhận diện đáp án là Hiragana hay Katakana để khớp chế độ chuyển đổi Romaji tương ứng.
   - Tự chuyển chữ `n` đơn ở cuối chuỗi sang `ん` trước khi chấm điểm khi người dùng bấm Enter.
   - Chấp nhận đúng khi câu trả lời khớp `kana` hoặc `kanji` (đã loại bỏ khoảng trắng thừa và dấu câu phụ).
   - Luôn có nút Gợi ý (Hint) và nút *"Lỡ tay, tính là đúng"* khi bị chấm sai.
5. **Phát âm (Web Speech API):**
   - Ưu tiên giọng `ja-JP` tốt nhất có sẵn trên thiết bị; hỗ trợ 2 tốc độ chuẩn (`1.0`) và chậm (`0.75`).
   - Luôn gọi `speechSynthesis.cancel()` trước khi đọc chuỗi mới để tránh âm thanh bị xếp hàng chồng chéo.
6. **Phím tắt Bàn phím (Desktop Shortcuts):**
   - Khi phần tử đang focus là `INPUT`, `TEXTAREA` hoặc `contentEditable`, bắt buộc tự động vô hiệu hóa các phím tắt chữ cái đơn (`R`, `S`, `H`, `E`, `F`, `O`, `Space`, `1-4`) để không xung đột với thao tác nhập liệu (trừ `Enter` hoặc tổ hợp có `Ctrl`/`Alt`).
7. **Bảo mật & Chia sẻ (Cloud):**
   - Dữ liệu cá nhân cô lập tuyệt đối dưới nhánh `users/{uid}/...`.
   - Khi tạo Share Link (`sharedDecks/{shareId}`), bắt buộc lọc bỏ toàn bộ dữ liệu `srs`, `stats` và thông tin riêng tư của chủ sở hữu; chỉ xuất bản sao nội dung từ vựng thuần.

---

## 5. Quy chuẩn Giao diện & Trải nghiệm (UI/UX & Styling)
- **Phong cách:** Năng động, trực quan kiểu Duolingo / Quizlet; bo góc mềm (`rounded-2xl`); nút hành động chính dùng hiệu ứng nhấn 3D nhẹ (`border-b-4 active:border-b-0 active:translate-y-1`).
- **Bảng màu chuẩn:**
  - Light Mode: nền `#F8FAFC`, thẻ `#FFFFFF`, chữ chính `#0F172A`, viền `#E2E8F0`.
  - Dark Mode: nền `#0F172A`, thẻ `#1E293B`, chữ chính `#F8FAFC`, viền `#334155`.
  - Màu ngữ nghĩa: Primary `#4F46E5`, Success `#22C55E`, Error `#EF4444`, Streak/Accent `#F59E0B`.
- **Dark Mode toàn diện:** Mọi component mới tạo phải hỗ trợ đầy đủ cả Light và Dark Mode (không hardcode màu chữ đen hoặc nền trắng cố định không kèm biến thể `dark:`).
- **Typography:** Mọi chữ tiếng Nhật hiển thị chính (Kanji, Kana, câu ví dụ) phải gắn class `.font-jp` (`Noto Sans JP`); giao diện tiếng Việt dùng `Be Vietnam Pro`.
- **Mobile-First & Distraction-Free:**
  - Mọi màn hình phải hiển thị gọn gàng, không tràn ngang ở độ rộng `390px` (Mobile) và `1280px` (Desktop).
  - Tuyến `/study/:deckId` luôn chạy chế độ tập trung toàn màn hình (ẩn thanh điều hướng chính), tối ưu vùng bấm dưới đáy cho ngón cái trên điện thoại.
- **Ngôn ngữ hiển thị:** Toàn bộ nhãn giao diện, thông báo lỗi và nút bấm hiển thị bằng **tiếng Việt tự nhiên, ngắn gọn** (chỉ giữ thuật ngữ quen thuộc như Flashcard, SRS, Romaji, Furigana, Kanji, Dark Mode).

---

## 6. Cổng Kiểm tra Bắt buộc trước khi Hoàn thành (Verification Gate)
Trước khi báo hoàn thành bất kỳ tác vụ hay giai đoạn nào, Agent PHẢI tự thực hiện đủ 3 bước sau:
1. Chạy `npx tsc --noEmit` — đảm bảo **0 lỗi TypeScript**.
2. Chạy `npm run build` — đảm bảo build production thành công, không lỗi đóng gói.
3. Rà soát nhanh giao diện/console trong trình duyệt ở cả Light/Dark Mode và 2 kích thước Desktop (`1280px`) + Mobile (`390px`), sau đó tóm tắt ngắn gọn các file đã tạo/sửa và kết quả kiểm tra.
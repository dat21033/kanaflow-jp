/**
 * Mẫu Prompt chuẩn gửi kèm ảnh bảng từ vựng cho Gemini để xuất JSON chuẩn KanaFlow.
 */
export const GEMINI_IMPORT_PROMPT = `Hãy trích xuất toàn bộ từ vựng tiếng Nhật trong ảnh (hoặc tài liệu đính kèm) thành JSON hợp lệ theo đúng cấu trúc sau để nhập vào ứng dụng học tiếng Nhật KanaFlow:

\`\`\`json
{
  "deckTitle": "Tên bài học hoặc chủ đề ngắn gọn",
  "description": "Mô tả ngắn 1 câu về bộ từ vựng này",
  "cards": [
    {
      "kanji": "食べる",
      "kana": "たべる",
      "furigana": "食[た]べる",
      "romaji": "taberu",
      "hanViet": "THỰC",
      "meaning": "Ăn",
      "partOfSpeech": "Động từ nhóm II",
      "exampleJp": "朝[あさ]ごはんを食[た]べます。",
      "exampleVi": "Tôi ăn bữa sáng.",
      "note": "Ghi chú ngắn gọn về cách dùng hoặc mẹo nhớ (để chuỗi rỗng \\"\\" nếu không cần)"
    }
  ]
}
\`\`\`

Yêu cầu bắt buộc:
1. Kiểm tra cực kỳ cẩn thận chính tả tiếng Nhật: dấu tenten (゛), dấu maru (゜), âm ngắt (っ/ッ) và trường âm (ー, おう, えい...). Với từ chỉ viết bằng Kana (không có Kanji), đặt "kanji": "" và "hanViet": "".
2. Tự động bổ sung đầy đủ các trường còn thiếu trong ảnh: tạo đúng cú pháp "furigana" dạng Chữ[đọc] (ví dụ 学[がく]生[せい], 食[た]べる), phiên âm "romaji", âm "hanViet" viết IN HOA, "partOfSpeech" bằng tiếng Việt, câu ví dụ "exampleJp" có kèm furigana dạng Chữ[đọc], bản dịch "exampleVi" tự nhiên và "note" hữu ích.
3. Đảm bảo kết quả trả về là JSON hợp lệ 100%, không dính lỗi dấu phẩy thừa hay ký tự đặc biệt chưa escape, chỉ trả về duy nhất khối JSON để có thể sao chép và dán trực tiếp.`;

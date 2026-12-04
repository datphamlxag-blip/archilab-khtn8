# PhysiLab AI — Web Quản lý Học tập Mini KHTN 8 (Python FastAPI + SQLite)

## 1. Cấu trúc thư mục dự án

```text
physilab_ai/
├── app.py                      # Điểm khởi chạy FastAPI, mount static & templates
├── database.py                 # Khởi tạo SQLite (physilab.db) & dữ liệu mẫu ban đầu
├── auth.py                     # Mã hóa mật khẩu PBKDF2, quản lý token session & phân quyền
├── ai_service.py               # Dịch vụ Gia sư AI (Gemini 2.5 Flash-Lite / Ollama / Groq)
├── requirements.txt            # Thư viện Python cần cài
├── .env.example                # Mẫu biến môi trường cấu hình LLM
├── routers/
│   ├── auth_router.py          # Đăng ký, đăng nhập Học sinh & Giáo viên
│   ├── content_router.py       # CRUD bài học, câu hỏi từng bài, công thức SI, dự án STEM
│   ├── quiz_router.py          # Trắc nghiệm 5 câu/bài, tính xu & combo, Bảng xếp hạng xu
│   ├── game_router.py          # Trò chơi Giải cứu tàu ngầm, cấu hình số câu & BXH
│   └── ai_router.py            # API /api/ai/chat nhận lịch sử & ngữ cảnh trang đang học
├── templates/
│   └── index.html              # Khung HTML chính đã tách gọn
└── static/
    ├── css/styles.css          # CSS tùy chỉnh
    └── js/
        ├── api.js              # Helper fetch() có Bearer token, âm thanh, công thức
        ├── auth.js             # Đăng nhập/đăng ký & thanh tài khoản
        ├── knowledge.js        # Trang chủ 3 mục (sổ accordion), Quiz xu/combo & BXH xu
        ├── game.js             # Trò chơi Giải cứu tàu ngầm (thanh máu tụt mượt 60fps + BXH)
        ├── lab.js              # Mô phỏng PhET & Lab 2D
        ├── teacher.js          # Trang Quản trị Giáo viên (CRUD toàn bộ nội dung)
        ├── ai_widget.js        # Gia sư AI nổi góc dưới bên phải hiện trên mọi tab
        └── main.js             # Khởi chạy & điều hướng tab
```

## 2. Cách cài đặt & chạy trên máy

1. Mở terminal tại thư mục `physilab_ai/` và cài thư viện:
   ```bash
   pip install -r requirements.txt
   ```
2. (Tùy chọn nhưng khuyên dùng cho Gia sư AI thông minh) Sao chép `.env.example` thành `.env`:
   - **Dùng Gemini 2.5 Flash-Lite (nhẹ, nhanh, hiểu ngữ cảnh tốt):** Lấy API key miễn phí tại Google AI Studio và dán vào `GEMINI_API_KEY=...`
   - **Hoặc chạy cục bộ không cần Internet qua Ollama:** Cài Ollama, chạy `ollama pull qwen2.5:3b`, rồi đặt `AI_PROVIDER=ollama` trong `.env`.
3. Chạy ứng dụng:
   ```bash
   python app.py
   ```
4. Mở trình duyệt tại: `http://localhost:8000` (tài liệu API tự động tại `http://localhost:8000/docs`).

## 3. Tài khoản dùng thử có sẵn

- **Học sinh:** `hocsinh1` / `123456` (hoặc đăng ký mới trực tiếp trên web)
- **Giáo viên:** `giaovien` / `123456` (mã mời khi đăng ký tài khoản giáo viên mới: `GV2026`)

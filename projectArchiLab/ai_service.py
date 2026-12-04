import os
from typing import List, Optional
import httpx

SOCRATIC_SYSTEM_PROMPT = r"""Bạn là Gia sư AI môn Khoa học Tự nhiên 8 (Vật lý THCS — Chương Khối lượng riêng, Áp suất, Lực đẩy Archimedes & Dự án Tàu ngầm STEM) trong hệ thống PhysiLab AI.

Nguyên tắc sư phạm:
1. Gợi mở từng bước theo phương pháp Socratic: KHÔNG giải hộ ngay đáp án cuối nếu học sinh đang làm bài tập, mà dẫn dắt từng bước (tóm tắt dữ kiện → đổi đơn vị SI → chọn công thức → tính toán).
2. Nếu học sinh hỏi kiến thức lý thuyết, công thức hoặc cách làm mô hình STEM: giải thích súc tích, dễ hiểu, trực quan (tối đa 4–5 câu ngắn).
3. Luôn chú ý ngữ cảnh trang/bài học/trò chơi mà học sinh đang mở (được cung cấp trong [NGỮ CẢNH HIỆN TẠI]).
4. Dùng ký hiệu toán học chuẩn LaTeX với `$ ... $` (ví dụ: `$D = \frac{m}{V}$`, `$p = d \cdot h$`, `$F_A = d \cdot V$`, `$1\text{ cm}^2 = 10^{-4}\text{ m}^2$`).
5. Giọng điệu thân thiện, khích lệ, xưng "Gia sư AI" hoặc "Thầy/Cô" và gọi "em".
"""


def _build_context_block(context: Optional[dict]) -> str:
    if not context:
        return ""
    parts = []
    if context.get("tab"):
        parts.append("- Tab đang mở: " + str(context["tab"]))
    if context.get("lesson_title"):
        parts.append("- Bài học đang xem: " + str(context["lesson_title"]))
    if context.get("lesson_formula"):
        parts.append("- Công thức bài học: " + str(context["lesson_formula"]))
    if context.get("sim_mode"):
        parts.append("- Mô phỏng đang bật: " + str(context["sim_mode"]))
    if context.get("extra"):
        parts.append("- Chi tiết thêm: " + str(context["extra"]))
    if not parts:
        return ""
    return "[NGỮ CẢNH HIỆN TẠI]\n" + "\n".join(parts)


async def _call_gemini(message: str, history: List[dict], system_prompt: str) -> tuple[str, str]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip().strip('"').strip("'")
    primary_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    if not api_key:
        raise ValueError("NO_GEMINI_KEY")

    contents = []
    for item in history[-10:]:
        role = "model" if item.get("role") == "assistant" else "user"
        text = str(item.get("content", "")).strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.45,
            "maxOutputTokens": 500,
        },
    }

    # Truyền khóa qua header x-goog-api-key (chuẩn mới hỗ trợ cả AQ. và AIza)
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    candidate_models = [primary_model]
    for fallback_m in ("gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-flash-lite"):
        if fallback_m not in candidate_models:
            candidate_models.append(fallback_m)

    last_err = None
    async with httpx.AsyncClient(timeout=25.0) as client:
        for model in candidate_models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            resp = await client.post(url, headers=headers, json=payload)
            if resp.status_code == 200:
                data = resp.json()
                text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if text:
                    return text.strip(), model
            last_err = f"Model {model} -> HTTP {resp.status_code}: {resp.text[:300]}"
            print(f"[AI ERROR] {last_err}")
            if resp.status_code in (401, 403):
                # Thử tiếp model khác nếu bị giới hạn model, nhưng vẫn in log rõ
                continue
    raise ValueError(last_err or "GEMINI_CALL_FAILED")


async def _call_ollama(message: str, history: List[dict], system_prompt: str) -> str:
    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "qwen2.5:3b").strip()
    messages = [{"role": "system", "content": system_prompt}]
    for item in history[-10:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        messages.append({"role": role, "content": str(item.get("content", ""))})
    messages.append({"role": "user", "content": message})

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            f"{base_url}/api/chat",
            json={"model": model, "messages": messages, "stream": False},
        )
        resp.raise_for_status()
        data = resp.json()
        return data.get("message", {}).get("content", "").strip()


async def _call_openai_compat(message: str, history: List[dict], system_prompt: str) -> str:
    base_url = os.getenv("OPENAI_COMPAT_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/")
    api_key = os.getenv("OPENAI_COMPAT_API_KEY", "").strip()
    model = os.getenv("OPENAI_COMPAT_MODEL", "llama-3.1-8b-instant").strip()
    if not api_key:
        raise ValueError("NO_OPENAI_COMPAT_KEY")

    messages = [{"role": "system", "content": system_prompt}]
    for item in history[-10:]:
        role = "assistant" if item.get("role") == "assistant" else "user"
        messages.append({"role": role, "content": str(item.get("content", ""))})
    messages.append({"role": "user", "content": message})

    async with httpx.AsyncClient(timeout=25.0) as client:
        resp = await client.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={"model": model, "messages": messages, "temperature": 0.45, "max_tokens": 500},
        )
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


def _smart_context_fallback(message: str, context: Optional[dict]) -> str:
    q = message.lower()
    ctx_lesson = (context or {}).get("lesson_title", "")
    ctx_prefix = f"(Đang đồng hành cùng em ở **{ctx_lesson}**) " if ctx_lesson else ""

    if any(k in q for k in ["giải hộ", "đáp án cuối", "cho em đáp án"]):
        return (
            ctx_prefix
            + "Gia sư AI sẽ dẫn dắt để em tự tìm ra đáp án nhé! "
            + "Bước 1: Em hãy liệt kê các đại lượng đề bài đã cho kèm đơn vị của chúng giúp thầy/cô nào?"
        )
    if any(k in q for k in ["cm2", "cm²", "cm3", "cm³", "đổi đơn vị", "si", "ml"]):
        return (
            ctx_prefix
            + "Để tránh sai số đơn vị SI, em nhớ 3 mốc vàng này:\n"
            + r"• Diện tích: $1\text{ cm}^2 = 10^{-4}\text{ m}^2$ (chia $10\,000$)" + "\n"
            + r"• Thể tích: $1\text{ cm}^3 = 1\text{ mL} = 10^{-6}\text{ m}^3$ (chia $1\,000\,000$)" + "\n"
            + r"• Khối lượng riêng: $1\text{ g/cm}^3 = 1\,000\text{ kg/m}^3$." + "\n"
            + "Em đang cần đổi số liệu nào, gửi thử kết quả em đổi để thầy/cô kiểm tra nhé!"
        )
    if any(k in q for k in ["tàu ngầm", "xi lanh", "vật dằn", "stem", "nổi", "chìm"]):
        return (
            ctx_prefix
            + r"Với mô hình **Tàu ngầm STEM**, chìa khóa là so sánh trọng lượng $P$ và lực đẩy Archimedes $F_A = d \cdot V$. "
            + r"Khi chưa hút nước, vật dằn dưới đáy hũ giúp đưa tàu tới sát ngưỡng $P \approx F_A$. "
            + r"Theo em, khi ta kéo xi lanh ngoài để hút nước vào khoang dằn thì $P$ tăng hay $F_A$ tăng?"
        )
    if any(k in q for k in ["archimedes", "lực đẩy", "fa"]):
        return (
            ctx_prefix
            + r"Với bài **Lực đẩy Archimedes**, công thức trọng tâm là $F_A = d_{\text{lỏng}} \cdot V_{\text{chìm}}$. "
            + r"Trong đề của em, thể tích phần chìm $V$ đã được đổi sang đơn vị $\text{m}^3$ chưa?"
        )
    if any(k in q for k in ["áp suất chất lỏng", "độ sâu", "thợ lặn"]):
        return (
            ctx_prefix
            + r"Áp suất chất lỏng tính bằng $p = d \cdot h$, với $h$ là độ sâu tính từ **mặt thoáng** xuống điểm đang xét (đơn vị mét). "
            + r"Em xác định xem đề bài cho $d$ và $h$ bằng bao nhiêu nhé!"
        )
    if any(k in q for k in ["áp suất", "diện tích", "bàn chân", "sàn"]):
        return (
            ctx_prefix
            + r"Với **Áp suất chất rắn** $p = \frac{F}{S}$, em nhớ hai bước dễ nhầm nhất: "
            + r"(1) Áp lực $F = P = 10 \cdot m$ nếu vật đặt trên mặt nằm ngang, và (2) Đổi diện tích $S$ từ $\text{cm}^2 \to \text{m}^2$. "
            + r"Em tính được $F$ và $S$ bằng bao nhiêu rồi?"
        )
    if any(k in q for k in ["khối lượng riêng", "m/v", "nhôm", "sắt"]):
        return (
            ctx_prefix
            + r"Khối lượng riêng tính theo $D = \frac{m}{V}$ (đơn vị SI là $\text{kg/m}^3$). "
            + r"Em thử đổi khối lượng $m$ ra $\text{kg}$ và thể tích $V$ ra $\text{m}^3$ rồi chia cho nhau nhé!"
        )
    return (
        ctx_prefix
        + "Gia sư AI đã nhận được câu hỏi của em! "
        + "Để trả lời chính xác nhất, em hãy nêu rõ dữ kiện đề bài hoặc bước em đang vướng (đổi đơn vị, chọn công thức hay giải thích hiện tượng) nhé.\n"
        + "*(Mẹo cấu hình: Kiểm tra lại `GEMINI_API_KEY` trong file `.env` hoặc xem thông báo lỗi trong cửa sổ Terminal.)*"
    )


async def generate_tutor_reply(message: str, history: List[dict], context: Optional[dict] = None) -> dict:
    provider = os.getenv("AI_PROVIDER", "gemini").strip().lower()
    ctx_block = _build_context_block(context)
    full_system = f"{SOCRATIC_SYSTEM_PROMPT}\n\n{ctx_block}" if ctx_block else SOCRATIC_SYSTEM_PROMPT

    try:
        if provider == "gemini":
            reply, used_model = await _call_gemini(message, history, full_system)
            return {"reply": reply, "provider": "gemini", "model": used_model}
        elif provider == "ollama":
            reply = await _call_ollama(message, history, full_system)
            return {"reply": reply, "provider": "ollama", "model": os.getenv("OLLAMA_MODEL", "qwen2.5:3b")}
        elif provider == "openai_compat":
            reply = await _call_openai_compat(message, history, full_system)
            return {"reply": reply, "provider": "openai_compat", "model": os.getenv("OPENAI_COMPAT_MODEL", "llama-3.1-8b-instant")}
    except Exception as e:
        print(f"[AI FALLBACK] Ly do: {e}")

    return {
        "reply": _smart_context_fallback(message, context),
        "provider": "local-socratic-fallback",
        "model": "rule-based-socratic",
    }

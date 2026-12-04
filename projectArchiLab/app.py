import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent

try:
    from dotenv import load_dotenv
    env_path = BASE_DIR / ".env"
    loaded = load_dotenv(dotenv_path=env_path, override=True)
    print(f"[PhysiLab] Load .env ({env_path}): {'OK' if loaded else 'KHONG TIM THAY FILE .env'}")
except ImportError:
    print("[PhysiLab] Chua cai python-dotenv, chay: pip install python-dotenv")

from database import init_db
from routers import ai_router, auth_router, content_router, game_router, quiz_router

app = FastAPI(
    title="PhysiLab AI Backend",
    description="Hệ thống quản lý học tập mini KHTN 8 tích hợp Game Giải cứu tàu ngầm & Gia sư AI",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Khởi tạo cơ sở dữ liệu SQLite ngay khi nạp ứng dụng
init_db()

# Đăng ký các API routers
app.include_router(auth_router.router)
app.include_router(content_router.router)
app.include_router(quiz_router.router)
app.include_router(game_router.router)
app.include_router(ai_router.router)

# Phục vụ các file CSS/JS tĩnh
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


@app.get("/")
def serve_home():
    return FileResponse(BASE_DIR / "templates" / "index.html")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    key_preview = os.getenv("GEMINI_API_KEY", "").strip()
    print(f"[PhysiLab] AI_PROVIDER={os.getenv('AI_PROVIDER', 'gemini')} | GEMINI_API_KEY={'CO (' + key_preview[:6] + '...)' if key_preview else 'TRONG'}")
    uvicorn.run("app:app", host="127.0.0.1", port=port, reload=True)

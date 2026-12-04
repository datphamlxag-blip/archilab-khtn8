from typing import List, Optional
from fastapi import APIRouter
from pydantic import BaseModel
from ai_service import generate_tutor_reply

router = APIRouter(prefix="/api/ai", tags=["AI Tutor"])


class ChatMessageItem(BaseModel):
    role: str
    content: str


class AIChatPayload(BaseModel):
    message: str
    history: List[ChatMessageItem] = []
    context: Optional[dict] = None


@router.post("/chat")
async def ai_chat(payload: AIChatPayload):
    history_dicts = [m.model_dump() for m in payload.history]
    result = await generate_tutor_reply(payload.message, history_dicts, payload.context)
    return result

import json
import random
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from auth import get_optional_user, require_teacher
from database import get_connection

router = APIRouter(prefix="/api", tags=["Submarine Game"])


class SubmarineQuestionPayload(BaseModel):
    question: str
    options: List[str] = Field(..., min_length=2, max_length=6)
    correct_index: int = Field(..., ge=0)
    explanation: str = ""


class SubmarineConfigPayload(BaseModel):
    question_count: int = Field(..., ge=1, le=50)


class SubmarineScorePayload(BaseModel):
    score: int = Field(..., ge=0)
    won: bool = False
    max_combo: int = Field(default=0, ge=0)
    remaining_health: float = Field(default=0.0, ge=0.0, le=100.0)


@router.get("/submarine/config")
def get_submarine_config():
    with get_connection() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'submarine_question_count'").fetchone()
        total = conn.execute("SELECT COUNT(*) FROM submarine_questions").fetchone()[0]
    q_count = int(row["value"]) if row else 5
    return {"question_count": q_count, "total_bank": total}


@router.put("/submarine/config")
def update_submarine_config(payload: SubmarineConfigPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('submarine_question_count', ?)",
            (str(payload.question_count),),
        )
        conn.commit()
    return {"question_count": payload.question_count}


@router.get("/submarine/play")
def get_submarine_play_questions():
    with get_connection() as conn:
        cfg = conn.execute("SELECT value FROM settings WHERE key = 'submarine_question_count'").fetchone()
        q_count = int(cfg["value"]) if cfg else 5
        rows = conn.execute("SELECT * FROM submarine_questions ORDER BY id ASC").fetchall()

    items = []
    for r in rows:
        item = dict(r)
        item["options"] = json.loads(item.pop("options_json"))
        items.append(item)

    random.shuffle(items)
    selected = items[: min(q_count, len(items))]
    return {"question_count": len(selected), "questions": selected}


@router.get("/submarine/questions")
def list_all_submarine_questions(_teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM submarine_questions ORDER BY id ASC").fetchall()
    items = []
    for r in rows:
        item = dict(r)
        item["options"] = json.loads(item.pop("options_json"))
        items.append(item)
    return {"questions": items}


@router.post("/submarine/questions")
def create_submarine_question(payload: SubmarineQuestionPayload, _teacher: dict = Depends(require_teacher)):
    if payload.correct_index >= len(payload.options):
        raise HTTPException(status_code=400, detail="Chỉ số đáp án đúng không hợp lệ.")
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO submarine_questions (question, options_json, correct_index, explanation) VALUES (?, ?, ?, ?)",
            (payload.question.strip(), json.dumps(payload.options, ensure_ascii=False), payload.correct_index, payload.explanation.strip()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM submarine_questions WHERE id = ?", (cur.lastrowid,)).fetchone()
    item = dict(row)
    item["options"] = json.loads(item.pop("options_json"))
    return {"question": item}


@router.put("/submarine/questions/{question_id}")
def update_submarine_question(question_id: int, payload: SubmarineQuestionPayload, _teacher: dict = Depends(require_teacher)):
    if payload.correct_index >= len(payload.options):
        raise HTTPException(status_code=400, detail="Chỉ số đáp án đúng không hợp lệ.")
    with get_connection() as conn:
        exists = conn.execute("SELECT id FROM submarine_questions WHERE id = ?", (question_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi.")
        conn.execute(
            "UPDATE submarine_questions SET question=?, options_json=?, correct_index=?, explanation=? WHERE id=?",
            (payload.question.strip(), json.dumps(payload.options, ensure_ascii=False), payload.correct_index, payload.explanation.strip(), question_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM submarine_questions WHERE id = ?", (question_id,)).fetchone()
    item = dict(row)
    item["options"] = json.loads(item.pop("options_json"))
    return {"question": item}


@router.delete("/submarine/questions/{question_id}")
def delete_submarine_question(question_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute("DELETE FROM submarine_questions WHERE id = ?", (question_id,))
        conn.commit()
    return {"deleted": True}


@router.post("/submarine/submit")
def submit_submarine_score(payload: SubmarineScorePayload, user: Optional[dict] = Depends(get_optional_user)):
    saved = False
    if user:
        with get_connection() as conn:
            conn.execute(
                """
                INSERT INTO submarine_scores (user_id, score, won, max_combo, remaining_health)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user["id"], payload.score, 1 if payload.won else 0, payload.max_combo, round(payload.remaining_health, 1)),
            )
            conn.commit()
            saved = True
    return {"saved": saved, "score": payload.score}


@router.get("/leaderboard/submarine")
def submarine_leaderboard():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT u.id, u.username, u.full_name, u.role,
                   MAX(s.score) AS best_score,
                   MAX(s.max_combo) AS best_combo,
                   MAX(s.remaining_health) AS best_health,
                   SUM(s.won) AS wins,
                   COUNT(s.id) AS plays
            FROM submarine_scores s
            JOIN users u ON u.id = s.user_id
            GROUP BY u.id
            ORDER BY best_score DESC, wins DESC, best_health DESC
            LIMIT 20
            """
        ).fetchall()
    return {"leaderboard": [dict(r) for r in rows]}

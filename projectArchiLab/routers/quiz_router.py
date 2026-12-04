import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from auth import get_optional_user
from database import get_connection

router = APIRouter(prefix="/api", tags=["Quiz & Leaderboard"])


class QuizAnswerItem(BaseModel):
    question_id: int
    selected_index: int


class QuizSubmitPayload(BaseModel):
    lesson_id: int
    answers: List[QuizAnswerItem]


@router.get("/lessons/{lesson_id}/quiz")
def get_lesson_quiz(lesson_id: int):
    with get_connection() as conn:
        lesson = conn.execute("SELECT id, tag, title, quiz_count FROM lessons WHERE id = ?", (lesson_id,)).fetchone()
        if not lesson:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài học.")
        limit_n = max(1, int(lesson["quiz_count"] or 5))
        rows = conn.execute(
            """
            SELECT id, lesson_id, category, question, options_json
            FROM lesson_questions
            WHERE lesson_id = ?
            ORDER BY id ASC
            LIMIT ?
            """,
            (lesson_id, limit_n),
        ).fetchall()

    questions = []
    for r in rows:
        item = dict(r)
        item["options"] = json.loads(item.pop("options_json"))
        questions.append(item)

    return {
        "lesson": dict(lesson),
        "questions": questions,
    }


@router.post("/quiz/submit")
def submit_quiz(payload: QuizSubmitPayload, user: Optional[dict] = Depends(get_optional_user)):
    """
    Quy tắc tính xu & combo:
    - Trả lời đúng 1 câu: +1 xu.
    - Đạt combo 3 câu đúng liên tiếp: từ câu đúng tiếp theo (streak >= 4) mỗi câu đúng được +2 xu.
    - Nếu trả lời sai: mất combo (streak = 0), quay về quy tắc ban đầu (+1 xu/câu).
    """
    with get_connection() as conn:
        lesson = conn.execute("SELECT id, title FROM lessons WHERE id = ?", (payload.lesson_id,)).fetchone()
        if not lesson:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài học.")

        q_rows = conn.execute(
            "SELECT id, category, question, options_json, correct_index, explanation FROM lesson_questions WHERE lesson_id = ?",
            (payload.lesson_id,),
        ).fetchall()
        q_map = {r["id"]: dict(r) for r in q_rows}

        streak = 0
        max_combo = 0
        correct_count = 0
        total_coins = 0
        details = []

        for ans in payload.answers:
            q = q_map.get(ans.question_id)
            if not q:
                continue
            is_correct = ans.selected_index == q["correct_index"]
            if is_correct:
                streak += 1
                correct_count += 1
                if streak > max_combo:
                    max_combo = streak
                # Combo 3 câu đạt tại streak == 3 -> mỗi câu đúng tiếp theo (streak >= 4) +2 xu
                earned = 2 if streak >= 4 else 1
                total_coins += earned
            else:
                streak = 0
                earned = 0

            details.append(
                {
                    "question_id": q["id"],
                    "category": q["category"],
                    "is_correct": is_correct,
                    "selected_index": ans.selected_index,
                    "correct_index": q["correct_index"],
                    "explanation": q["explanation"],
                    "streak_after": streak,
                    "coins_earned": earned,
                }
            )

        saved_to_account = False
        new_total_coins = None
        if user and user["role"] == "student":
            conn.execute(
                """
                INSERT INTO quiz_attempts (user_id, lesson_id, correct_count, total_questions, max_combo, coins_earned)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (user["id"], payload.lesson_id, correct_count, len(details), max_combo, total_coins),
            )
            conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (total_coins, user["id"]))
            conn.commit()
            new_total_coins = conn.execute("SELECT coins FROM users WHERE id = ?", (user["id"],)).fetchone()[0]
            saved_to_account = True

    return {
        "lesson_id": payload.lesson_id,
        "correct_count": correct_count,
        "total_questions": len(details),
        "max_combo": max_combo,
        "coins_earned": total_coins,
        "saved_to_account": saved_to_account,
        "new_total_coins": new_total_coins,
        "details": details,
    }


@router.get("/leaderboard/coins")
def coin_leaderboard():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT u.id, u.username, u.full_name, u.coins,
                   COUNT(qa.id) AS attempts,
                   COALESCE(MAX(qa.max_combo), 0) AS best_combo
            FROM users u
            LEFT JOIN quiz_attempts qa ON qa.user_id = u.id
            WHERE u.role = 'student'
            GROUP BY u.id
            ORDER BY u.coins DESC, best_combo DESC, u.id ASC
            LIMIT 20
            """
        ).fetchall()
    return {"leaderboard": [dict(r) for r in rows]}

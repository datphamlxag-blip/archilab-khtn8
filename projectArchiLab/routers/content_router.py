import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from auth import require_teacher
from database import get_connection

router = APIRouter(prefix="/api", tags=["Content"])


class LessonPayload(BaseModel):
    tag: str
    title: str
    summary: str
    theory_content: str
    formula: str = ""
    example: str = ""
    quiz_count: int = Field(default=5, ge=1, le=50)
    sort_order: int = 0


class SummaryPayload(BaseModel):
    name: str
    formula: str
    unit: str
    description: str
    si_conversion: str = ""


class StemPayload(BaseModel):
    title: str
    topic: str
    materials: str
    steps: str
    video_url: str = ""


class LessonQuestionPayload(BaseModel):
    category: str = "Lý thuyết"
    question: str
    options: List[str] = Field(..., min_length=2, max_length=6)
    correct_index: int = Field(..., ge=0)
    explanation: str = ""


# ================= LESSONS =================
@router.get("/lessons")
def list_lessons():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT l.*, (SELECT COUNT(*) FROM lesson_questions q WHERE q.lesson_id = l.id) AS total_questions
            FROM lessons l
            ORDER BY l.sort_order ASC, l.id ASC
            """
        ).fetchall()
    return {"lessons": [dict(r) for r in rows]}


@router.post("/lessons")
def create_lesson(payload: LessonPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO lessons (tag, title, summary, theory_content, formula, example, quiz_count, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.tag.strip(),
                payload.title.strip(),
                payload.summary.strip(),
                payload.theory_content.strip(),
                payload.formula.strip(),
                payload.example.strip(),
                payload.quiz_count,
                payload.sort_order,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM lessons WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"lesson": dict(row)}


@router.put("/lessons/{lesson_id}")
def update_lesson(lesson_id: int, payload: LessonPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        exists = conn.execute("SELECT id FROM lessons WHERE id = ?", (lesson_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài học.")
        conn.execute(
            """
            UPDATE lessons
            SET tag=?, title=?, summary=?, theory_content=?, formula=?, example=?, quiz_count=?, sort_order=?
            WHERE id=?
            """,
            (
                payload.tag.strip(),
                payload.title.strip(),
                payload.summary.strip(),
                payload.theory_content.strip(),
                payload.formula.strip(),
                payload.example.strip(),
                payload.quiz_count,
                payload.sort_order,
                lesson_id,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM lessons WHERE id = ?", (lesson_id,)).fetchone()
    return {"lesson": dict(row)}


@router.delete("/lessons/{lesson_id}")
def delete_lesson(lesson_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute("DELETE FROM lessons WHERE id = ?", (lesson_id,))
        conn.commit()
    return {"deleted": True}


# ================= LESSON QUESTIONS (TEACHER CRUD) =================
@router.get("/lessons/{lesson_id}/questions")
def list_lesson_questions(lesson_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM lesson_questions WHERE lesson_id = ? ORDER BY id ASC",
            (lesson_id,),
        ).fetchall()
    result = []
    for r in rows:
        item = dict(r)
        item["options"] = json.loads(item.pop("options_json"))
        result.append(item)
    return {"questions": result}


@router.post("/lessons/{lesson_id}/questions")
def create_lesson_question(lesson_id: int, payload: LessonQuestionPayload, _teacher: dict = Depends(require_teacher)):
    if payload.correct_index >= len(payload.options):
        raise HTTPException(status_code=400, detail="Chỉ số đáp án đúng vượt quá số lượng lựa chọn.")
    with get_connection() as conn:
        exists = conn.execute("SELECT id FROM lessons WHERE id = ?", (lesson_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài học.")
        cur = conn.execute(
            """
            INSERT INTO lesson_questions (lesson_id, category, question, options_json, correct_index, explanation)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                lesson_id,
                payload.category.strip(),
                payload.question.strip(),
                json.dumps(payload.options, ensure_ascii=False),
                payload.correct_index,
                payload.explanation.strip(),
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM lesson_questions WHERE id = ?", (cur.lastrowid,)).fetchone()
    item = dict(row)
    item["options"] = json.loads(item.pop("options_json"))
    return {"question": item}


@router.put("/lesson-questions/{question_id}")
def update_lesson_question(question_id: int, payload: LessonQuestionPayload, _teacher: dict = Depends(require_teacher)):
    if payload.correct_index >= len(payload.options):
        raise HTTPException(status_code=400, detail="Chỉ số đáp án đúng vượt quá số lượng lựa chọn.")
    with get_connection() as conn:
        exists = conn.execute("SELECT id FROM lesson_questions WHERE id = ?", (question_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi.")
        conn.execute(
            """
            UPDATE lesson_questions
            SET category=?, question=?, options_json=?, correct_index=?, explanation=?
            WHERE id=?
            """,
            (
                payload.category.strip(),
                payload.question.strip(),
                json.dumps(payload.options, ensure_ascii=False),
                payload.correct_index,
                payload.explanation.strip(),
                question_id,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM lesson_questions WHERE id = ?", (question_id,)).fetchone()
    item = dict(row)
    item["options"] = json.loads(item.pop("options_json"))
    return {"question": item}


@router.delete("/lesson-questions/{question_id}")
def delete_lesson_question(question_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute("DELETE FROM lesson_questions WHERE id = ?", (question_id,))
        conn.commit()
    return {"deleted": True}


# ================= SUMMARIES =================
@router.get("/summaries")
def list_summaries():
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM summaries ORDER BY id ASC").fetchall()
    return {"summaries": [dict(r) for r in rows]}


@router.post("/summaries")
def create_summary(payload: SummaryPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO summaries (name, formula, unit, description, si_conversion) VALUES (?, ?, ?, ?, ?)",
            (payload.name.strip(), payload.formula.strip(), payload.unit.strip(), payload.description.strip(), payload.si_conversion.strip()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM summaries WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"summary": dict(row)}


@router.put("/summaries/{summary_id}")
def update_summary(summary_id: int, payload: SummaryPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute(
            "UPDATE summaries SET name=?, formula=?, unit=?, description=?, si_conversion=? WHERE id=?",
            (payload.name.strip(), payload.formula.strip(), payload.unit.strip(), payload.description.strip(), payload.si_conversion.strip(), summary_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM summaries WHERE id = ?", (summary_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy công thức.")
    return {"summary": dict(row)}


@router.delete("/summaries/{summary_id}")
def delete_summary(summary_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute("DELETE FROM summaries WHERE id = ?", (summary_id,))
        conn.commit()
    return {"deleted": True}


# ================= STEM PROJECTS =================
@router.get("/stem")
def list_stem():
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM stem_projects ORDER BY id ASC").fetchall()
    return {"stem_projects": [dict(r) for r in rows]}


@router.post("/stem")
def create_stem(payload: StemPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO stem_projects (title, topic, materials, steps, video_url) VALUES (?, ?, ?, ?, ?)",
            (payload.title.strip(), payload.topic.strip(), payload.materials.strip(), payload.steps.strip(), payload.video_url.strip()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM stem_projects WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {"stem_project": dict(row)}


@router.put("/stem/{stem_id}")
def update_stem(stem_id: int, payload: StemPayload, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute(
            "UPDATE stem_projects SET title=?, topic=?, materials=?, steps=?, video_url=? WHERE id=?",
            (payload.title.strip(), payload.topic.strip(), payload.materials.strip(), payload.steps.strip(), payload.video_url.strip(), stem_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM stem_projects WHERE id = ?", (stem_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy dự án STEM.")
    return {"stem_project": dict(row)}


@router.delete("/stem/{stem_id}")
def delete_stem(stem_id: int, _teacher: dict = Depends(require_teacher)):
    with get_connection() as conn:
        conn.execute("DELETE FROM stem_projects WHERE id = ?", (stem_id,))
        conn.commit()
    return {"deleted": True}

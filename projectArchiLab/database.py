import json
import os
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "physilab.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    from auth import hash_password

    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
                coins INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lessons (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tag TEXT NOT NULL,
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                theory_content TEXT NOT NULL,
                formula TEXT NOT NULL,
                example TEXT NOT NULL,
                quiz_count INTEGER NOT NULL DEFAULT 5,
                sort_order INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS lesson_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lesson_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                question TEXT NOT NULL,
                options_json TEXT NOT NULL,
                correct_index INTEGER NOT NULL,
                explanation TEXT NOT NULL,
                FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS quiz_attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                lesson_id INTEGER NOT NULL,
                correct_count INTEGER NOT NULL,
                total_questions INTEGER NOT NULL,
                max_combo INTEGER NOT NULL,
                coins_earned INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS summaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                formula TEXT NOT NULL,
                unit TEXT NOT NULL,
                description TEXT NOT NULL,
                si_conversion TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS stem_projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                topic TEXT NOT NULL,
                materials TEXT NOT NULL,
                steps TEXT NOT NULL,
                video_url TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS submarine_questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                question TEXT NOT NULL,
                options_json TEXT NOT NULL,
                correct_index INTEGER NOT NULL,
                explanation TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS submarine_scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                score INTEGER NOT NULL,
                won INTEGER NOT NULL DEFAULT 0,
                max_combo INTEGER NOT NULL DEFAULT 0,
                remaining_health REAL NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )

        # Seed default settings
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES ('submarine_question_count', '5')"
        )

        # Seed 1 tài khoản mặc định cho Giáo viên (Học sinh tự đăng ký tài khoản)
        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if user_count == 0:
            conn.execute(
                "INSERT INTO users (username, password_hash, full_name, role, coins) VALUES (?, ?, ?, ?, ?)",
                ("giaovien", hash_password("123456"), "Hồng Thị Huỳnh Như", "teacher", 0),
            )

        # Seed lessons and 5 questions per lesson (lý thuyết, công thức, đơn vị, nguyên lý, thực tiễn)
        lesson_count = conn.execute("SELECT COUNT(*) FROM lessons").fetchone()[0]
        if lesson_count == 0:
            seed_lessons = [
                (
                    "Bài 13 – 14",
                    "Khối lượng riêng và Cách xác định khối lượng riêng",
                    "Khối lượng riêng của một chất là khối lượng của một đơn vị thể tích chất đó.",
                    "1. Khái niệm: Khối lượng riêng của một chất cho biết khối lượng của một đơn vị thể tích chất đó (D = m / V).\n"
                    "2. Cách xác định thực nghiệm:\n"
                    "   • Đo khối lượng m bằng cân điện tử hoặc cân đồng hồ (đổi về kg hoặc g).\n"
                    "   • Đo thể tích V của vật rắn không thấm nước bằng bình chia độ: V = V₂ - V₁.\n"
                    "3. Quan hệ với trọng lượng riêng: d = P / V = 10 · D (N/m³).\n"
                    "4. Quy đổi quan trọng: 1 g/cm³ = 1 000 kg/m³; 1 cm³ = 1 mL = 10⁻⁶ m³.",
                    r"D = \frac{m}{V}",
                    "Nước nguyên chất D = 1 000 kg/m³; Nhôm D = 2 700 kg/m³; Sắt D = 7 800 kg/m³.",
                    5,
                    1,
                    [
                        (
                            "Lý thuyết",
                            "Khối lượng riêng của một chất được định nghĩa là gì?",
                            [
                                "Khối lượng của một đơn vị thể tích chất đó",
                                "Trọng lượng của toàn bộ vật thể",
                                "Thể tích của 1 kg chất đó",
                                "Tích giữa khối lượng và thể tích của vật",
                            ],
                            0,
                            "Khối lượng riêng của một chất là khối lượng của một đơn vị thể tích chất đó.",
                        ),
                        (
                            "Công thức",
                            "Công thức chuẩn tính khối lượng riêng D theo khối lượng m và thể tích V là:",
                            [r"D = m · V", r"D = \frac{m}{V}", r"D = \frac{V}{m}", r"D = 10 · m · V"],
                            1,
                            r"Công thức tính khối lượng riêng là D = \frac{m}{V}.",
                        ),
                        (
                            "Đơn vị",
                            "Đơn vị chuẩn SI của khối lượng riêng là gì và 1 g/cm³ bằng bao nhiêu kg/m³?",
                            [
                                "kg/m³ và 1 g/cm³ = 1 000 kg/m³",
                                "g/m³ và 1 g/cm³ = 100 kg/m³",
                                "N/m³ và 1 g/cm³ = 10 kg/m³",
                                "kg/L và 1 g/cm³ = 10 000 kg/m³",
                            ],
                            0,
                            "Đơn vị SI là kg/m³; quy đổi nhanh: 1 g/cm³ = 1 000 kg/m³.",
                        ),
                        (
                            "Nguyên lý",
                            "Để xác định thể tích V của một viên sỏi không thấm nước bằng bình chia độ, ta dựa vào nguyên lý nào?",
                            [
                                "Đo chiều cao rồi nhân với đáy bình",
                                "Thả ngập sỏi vào nước, lấy mực nước sau trừ mực nước ban đầu (V = V_2 - V_1)",
                                "Cân viên sỏi rồi chia cho 10",
                                "Đun sôi nước để đo lượng nước bay hơi",
                            ],
                            1,
                            "Thể tích phần nước dâng lên đúng bằng thể tích của vật rắn không thấm nước chìm hoàn toàn trong nó.",
                        ),
                        (
                            "Thực tiễn",
                            "Một khối nhôm có khối lượng 540 g và thể tích 200 cm³. Khối lượng riêng của nhôm theo đơn vị kg/m³ là:",
                            ["270 kg/m³", "2 700 kg/m³", "27 000 kg/m³", "2,7 kg/m³"],
                            1,
                            "m = 0,54 kg; V = 200 cm³ = 0,0002 m³ ⇒ D = 0,54 / 0,0002 = 2 700 kg/m³.",
                        ),
                    ],
                ),
                (
                    "Bài 15",
                    "Áp suất trên một bề mặt (Áp suất chất rắn)",
                    "Áp suất là độ lớn của áp lực trên một đơn vị diện tích bị ép.",
                    "1. Áp lực (F): Là lực ép có phương vuông góc với mặt bị ép.\n"
                    "2. Áp suất (p): Đặc trưng cho tác dụng mạnh hay yếu của áp lực lên bề mặt: p = F / S.\n"
                    "3. Đơn vị: Pascal (Pa), với 1 Pa = 1 N/m². Lưu ý đổi diện tích: 1 cm² = 10⁻⁴ m² (chia 10 000).\n"
                    "4. Cách tăng/giảm áp suất:\n"
                    "   • Tăng áp suất: tăng áp lực F hoặc giảm diện tích bị ép S (mài sắc dao, đầu đinh nhọn).\n"
                    "   • Giảm áp suất: giảm áp lực F hoặc tăng diện tích bị ép S (bản xích xe tăng, móng nhà rộng).",
                    r"p = \frac{F}{S}",
                    "Lưỡi dao sắc (S nhỏ → p lớn); bản xích xe tăng rộng (S lớn → p nhỏ để không lún).",
                    5,
                    2,
                    [
                        (
                            "Lý thuyết",
                            "Áp lực là lực có đặc điểm nào sau đây?",
                            [
                                "Lực kéo song song với mặt tiếp xúc",
                                "Lực ép có phương vuông góc với mặt bị ép",
                                "Lực đẩy thẳng đứng hướng lên trên",
                                "Lực ma sát cản trở chuyển động",
                            ],
                            1,
                            "Áp lực luôn có phương vuông góc với bề mặt bị ép.",
                        ),
                        (
                            "Công thức",
                            "Công thức tính áp suất trên một bề mặt phẳng là:",
                            [r"p = F · S", r"p = \frac{S}{F}", r"p = \frac{F}{S}", r"p = 10 · F · S"],
                            2,
                            r"Áp suất bằng áp lực chia cho diện tích bị ép: p = \frac{F}{S}.",
                        ),
                        (
                            "Đơn vị",
                            "Diện tích tiếp xúc S = 200 cm² đổi sang đơn vị chuẩn SI (m²) bằng bao nhiêu?",
                            ["2 m²", "0,2 m²", "0,02 m²", "0,002 m²"],
                            2,
                            "1 cm² = 10⁻⁴ m² nên 200 cm² = 200 / 10 000 = 0,02 m².",
                        ),
                        (
                            "Nguyên lý",
                            "Khi giữ nguyên áp lực F, nếu giảm diện tích mặt bị ép S đi 2 lần thì áp suất p sẽ thay đổi thế nào?",
                            [
                                "Tăng lên 2 lần",
                                "Giảm đi 2 lần",
                                "Không thay đổi",
                                "Tăng lên 4 lần",
                            ],
                            0,
                            "Vì p tỉ lệ nghịch với S, giảm S đi 2 lần sẽ làm áp suất tăng lên 2 lần.",
                        ),
                        (
                            "Thực tiễn",
                            "Vì sao xe tăng nặng hàng chục tấn vẫn đi được trên đất bùn mà không bị lún sâu như ô tô con?",
                            [
                                "Vì xe tăng có động cơ khỏe hơn",
                                "Vì bản xích rộng làm tăng diện tích tiếp xúc S, giúp giảm áp suất lên mặt đất",
                                "Vì khối lượng riêng của xe tăng nhỏ hơn bùn",
                                "Vì xe tăng không gây áp lực lên mặt đất",
                            ],
                            1,
                            "Bản xích rộng giúp tăng diện tích tiếp xúc S, làm giảm áp suất p tác dụng lên mặt đất mềm.",
                        ),
                    ],
                ),
                (
                    "Bài 16",
                    "Áp suất chất lỏng & Áp suất khí quyển",
                    "Chất lỏng gây áp suất theo mọi phương và tăng theo độ sâu h tính từ mặt thoáng.",
                    "1. Đặc điểm áp suất chất lỏng: Chất lỏng không chỉ gây áp suất lên đáy bình mà còn lên thành bình và mọi vật nhúng trong lòng chất lỏng theo mọi phương.\n"
                    "2. Công thức: p = d · h, trong đó d là trọng lượng riêng chất lỏng (N/m³), h là độ sâu tính từ mặt thoáng đến điểm đang xét (m).\n"
                    "3. Bình thông nhau: Trong bình thông nhau chứa cùng một chất lỏng đứng yên, các mặt thoáng ở các nhánh luôn ở cùng một độ cao.\n"
                    "4. Áp suất khí quyển: Lớp không khí bao quanh Trái Đất gây ra áp suất khí quyển theo mọi phương (ứng dụng trong ống hút, giác hút chân không, bơm tiêm).",
                    r"p = d · h",
                    "Thợ lặn xuống sâu chịu áp suất nước lớn; hút nước bằng ống hút nhờ áp suất khí quyển.",
                    5,
                    3,
                    [
                        (
                            "Lý thuyết",
                            "Chất lỏng đứng yên gây ra áp suất theo phương nào?",
                            [
                                "Chỉ hướng thẳng đứng xuống đáy bình",
                                "Chỉ ép vuông góc vào thành bình",
                                "Theo mọi phương lên đáy bình, thành bình và vật nhúng trong nó",
                                "Chỉ hướng thẳng đứng từ dưới lên trên",
                            ],
                            2,
                            "Chất lỏng gây áp suất theo mọi phương lên đáy bình, thành bình và các vật ở trong lòng nó.",
                        ),
                        (
                            "Công thức",
                            "Công thức tính áp suất chất lỏng tại độ sâu h (tính từ mặt thoáng) là:",
                            [r"p = \frac{d}{h}", r"p = d · h", r"p = \frac{h}{d}", r"p = D · V"],
                            1,
                            "Áp suất chất lỏng phụ thuộc trọng lượng riêng d và độ sâu h: p = d · h.",
                        ),
                        (
                            "Đơn vị",
                            "Trong công thức p = d · h, đơn vị chuẩn SI của d và h lần lượt là:",
                            [
                                "kg/m³ và cm",
                                "N/m³ và m",
                                "N/m² và mm",
                                "Pa và km",
                            ],
                            1,
                            "Để p ra đơn vị Pa (N/m²), d phải có đơn vị N/m³ và h phải có đơn vị mét (m).",
                        ),
                        (
                            "Nguyên lý",
                            "Trong một bể nước đứng yên, tại hai điểm A và B có cùng độ sâu so với mặt thoáng thì áp suất tại A và B như thế nào?",
                            [
                                "Áp suất tại hai điểm bằng nhau",
                                "Điểm gần thành bình có áp suất lớn hơn",
                                "Điểm ở giữa bể có áp suất lớn hơn",
                                "Phụ thuộc vào hình dạng đáy bể",
                            ],
                            0,
                            "Trong cùng một chất lỏng đứng yên, mọi điểm ở cùng một độ sâu h có áp suất như nhau.",
                        ),
                        (
                            "Thực tiễn",
                            "Một thợ lặn ở độ sâu 5 m trong nước (d = 10 000 N/m³). Áp suất do cột nước gây ra lên người thợ lặn là:",
                            ["2 000 Pa", "5 000 Pa", "50 000 Pa", "500 000 Pa"],
                            2,
                            "Áp suất chất lỏng p = d · h = 10 000 · 5 = 50 000 Pa.",
                        ),
                    ],
                ),
                (
                    "Bài 17",
                    "Lực đẩy Archimedes & Điều kiện vật nổi – chìm",
                    "Mọi vật nhúng vào chất lỏng đều bị đẩy thẳng đứng từ dưới lên với lực F_A = d · V.",
                    "1. Tác dụng của lực đẩy Archimedes: Mọi vật nhúng trong chất lỏng (hoặc chất khí) đều chịu lực đẩy thẳng đứng từ dưới lên.\n"
                    "2. Công thức: F_A = d · V, trong đó d là trọng lượng riêng của chất lỏng (N/m³), V là thể tích phần chất lỏng bị vật chiếm chỗ (thể tích phần chìm của vật, m³).\n"
                    "3. Điều kiện định tính nổi – lơ lửng – chìm:\n"
                    "   • Vật chìm xuống khi P > F_A (hoặc d_vật > d_lỏng).\n"
                    "   • Vật lơ lửng khi P = F_A (hoặc d_vật = d_lỏng).\n"
                    "   • Vật nổi lên khi P < F_A (hoặc d_vật < d_lỏng).\n"
                    "4. Ứng dụng chế tạo Tàu ngầm STEM: Thay đổi trọng lượng P bằng cách bơm/xả nước vào khoang dằn (xi lanh) trong khi giữ nguyên thể tích thân tàu V.",
                    r"F_A = d · V",
                    "Tàu biển bằng thép có khoang rỗng lớn nên V_chìm lớn, tạo F_A cân bằng với trọng lượng P.",
                    5,
                    4,
                    [
                        (
                            "Lý thuyết",
                            "Lực đẩy Archimedes tác dụng lên vật nhúng trong chất lỏng có phương và chiều như thế nào?",
                            [
                                "Phương nằm ngang, chiều từ trái sang phải",
                                "Phương thẳng đứng, chiều từ trên xuống dưới",
                                "Phương thẳng đứng, chiều từ dưới lên trên",
                                "Mọi phương bất kỳ tùy theo hình dạng vật",
                            ],
                            2,
                            "Lực đẩy Archimedes luôn có phương thẳng đứng và chiều hướng từ dưới lên trên.",
                        ),
                        (
                            "Công thức",
                            "Trong công thức F_A = d · V, hai đại lượng d và V lần lượt là:",
                            [
                                "Trọng lượng riêng của vật và toàn bộ thể tích vật",
                                "Trọng lượng riêng của chất lỏng và thể tích phần vật chìm trong chất lỏng",
                                "Khối lượng riêng của chất lỏng và khối lượng vật",
                                "Độ sâu của vật và diện tích đáy vật",
                            ],
                            1,
                            "d là trọng lượng riêng của chất lỏng, còn V là thể tích phần chất lỏng bị vật chiếm chỗ (phần chìm).",
                        ),
                        (
                            "Đơn vị",
                            "Một vật có thể tích phần chìm là 500 cm³ (500 mL). Đổi sang đơn vị m³ để tính F_A bằng bao nhiêu?",
                            ["0,5 m³", "0,05 m³", "0,005 m³", "0,0005 m³"],
                            3,
                            "1 cm³ = 10⁻⁶ m³ nên 500 cm³ = 500 / 1 000 000 = 0,0005 m³.",
                        ),
                        (
                            "Nguyên lý",
                            "Điều kiện nào sau đây giúp một vật thả vào trong lòng chất lỏng nổi lên mặt thoáng?",
                            [
                                "Trọng lượng P > F_A",
                                "Trọng lượng P < F_A (hay d_{vật} < d_{lỏng})",
                                "Khối lượng vật rất lớn",
                                "Thể tích vật rất nhỏ",
                            ],
                            1,
                            "Khi lực đẩy Archimedes lớn hơn trọng lượng vật (F_A > P), hợp lực hướng lên trên làm vật nổi lên.",
                        ),
                        (
                            "Thực tiễn",
                            "Một khối sắt thể tích 500 cm³ nhúng chìm hoàn toàn trong nước (d = 10 000 N/m³). Lực đẩy Archimedes tác dụng lên khối sắt là:",
                            ["0,5 N", "5 N", "50 N", "500 N"],
                            1,
                            "V = 500 cm³ = 0,0005 m³ ⇒ F_A = d · V = 10 000 · 0,0005 = 5 N.",
                        ),
                    ],
                ),
            ]

            for tag, title, summary, theory, formula, example, qcount, order, qlist in seed_lessons:
                cur = conn.execute(
                    """
                    INSERT INTO lessons (tag, title, summary, theory_content, formula, example, quiz_count, sort_order)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (tag, title, summary, theory, formula, example, qcount, order),
                )
                lesson_id = cur.lastrowid
                for cat, qtext, opts, correct_idx, explain in qlist:
                    conn.execute(
                        """
                        INSERT INTO lesson_questions (lesson_id, category, question, options_json, correct_index, explanation)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        (lesson_id, cat, qtext, json.dumps(opts, ensure_ascii=False), correct_idx, explain),
                    )

        # Seed summaries
        if conn.execute("SELECT COUNT(*) FROM summaries").fetchone()[0] == 0:
            seed_summaries = [
                ("Khối lượng riêng", r"D = \frac{m}{V}", "kg/m³", "m: khối lượng (kg), V: thể tích (m³)", "1 g/cm³ = 1 000 kg/m³"),
                ("Trọng lượng & Trọng lượng riêng", r"P = 10 · m  |  d = 10 · D", "N | N/m³", "Liên hệ giữa khối lượng và trọng lượng", "1 kg → P = 10 N"),
                ("Áp suất chất rắn", r"p = \frac{F}{S}", "Pa (N/m²)", "F: áp lực (N), S: diện tích tiếp xúc (m²)", "1 cm² = 10⁻⁴ m² (chia 10 000)"),
                ("Áp suất chất lỏng", r"p = d · h", "Pa (N/m²)", "d: trọng lượng riêng chất lỏng, h: độ sâu từ mặt thoáng", "1 cm = 0,01 m"),
                ("Lực đẩy Archimedes", r"F_A = d · V", "N", "V: thể tích phần vật chìm trong chất lỏng (m³)", "1 cm³ = 1 mL = 10⁻⁶ m³"),
                ("Điều kiện nổi – chìm", r"d_{vật} < d_{lỏng} ⇒ Nổi", "So sánh d hoặc P và F_A", "d_vật > d_lỏng: Chìm; d_vật = d_lỏng: Lơ lửng", "1 L = 1 dm³ = 10⁻³ m³"),
            ]
            conn.executemany(
                "INSERT INTO summaries (name, formula, unit, description, si_conversion) VALUES (?, ?, ?, ?, ?)",
                seed_summaries,
            )

        # Seed STEM projects
        if conn.execute("SELECT COUNT(*) FROM stem_projects").fetchone()[0] == 0:
            seed_stem = [
                (
                    "Chế tạo Tàu ngầm mini điều khiển bằng 2 xi lanh",
                    "Lực đẩy Archimedes (P vs F_A)",
                    "Hũ nhựa kín nắp (V ≥ 400 mL), vật dằn (đai ốc/sỏi), xi lanh khoang dằn 100 mL, xi lanh điều khiển 60 mL, ống dẫn mềm, keo nến.",
                    "1. Gắn vật nặng dưới đáy hũ nhựa sao cho khi chưa hút nước, hũ ngập gần sát mặt nước (P ≈ F_A).\n"
                    "2. Khoan lỗ nắp hũ luồn ống dẫn khí mềm nối xi lanh 60 mL ngoài bể với xi lanh 100 mL trong hũ, bịt kín keo.\n"
                    "3. Kéo pít-tông xi lanh ngoài để hút nước vào xi lanh trong hũ → P > F_A tàu lặn; đẩy ngược lại để xả nước → P < F_A tàu nổi.",
                    "https://www.youtube.com/watch?v=xQ6wK_tV9_c",
                ),
                (
                    "Chế tạo Tỷ trọng kế đo khối lượng riêng chất lỏng",
                    "Khối lượng riêng",
                    "Ống hút thẳng, đất nặn hoặc bi sắt nhỏ, thước chia vạch, cốc nước lọc, nước muối, dầu ăn.",
                    "1. Bịt kín một đầu ống hút bằng đất nặn để ống đứng thẳng trong nước.\n"
                    "2. Đánh dấu vạch mực nước trên ống hút rồi lần lượt thả vào nước muối và dầu ăn.\n"
                    "3. So sánh độ chìm để rút ra chất lỏng nào có khối lượng riêng lớn hơn.",
                    "https://www.youtube.com/watch?v=MzsORE0ae10",
                ),
                (
                    "Đài phun nước mini dùng áp suất khí quyển",
                    "Áp suất chất lỏng & khí quyển",
                    "Chai nhựa 500 mL, quả bóng bay, ống hút nhựa, nước pha màu, keo nến.",
                    "1. Đục lỗ bên thân chai nhựa, luồn ống hút nghiêng vào trong và dán kín bằng keo nến.\n"
                    "2. Đổ nước màu vào chai cao hơn đầu trong của ống hút.\n"
                    "3. Thổi phồng bóng bay rồi chụp vào miệng chai: áp suất khí nén đẩy nước phun ra mạnh mẽ.",
                    "https://www.youtube.com/watch?v=H2B5b3rT5uM",
                ),
            ]
            conn.executemany(
                "INSERT INTO stem_projects (title, topic, materials, steps, video_url) VALUES (?, ?, ?, ?, ?)",
                seed_stem,
            )

        # Seed Submarine Rescue game questions
        if conn.execute("SELECT COUNT(*) FROM submarine_questions").fetchone()[0] == 0:
            seed_sub = [
                (
                    "Vỏ tàu ngầm đang ở độ sâu 80 m. Biết trọng lượng riêng nước biển d = 10 300 N/m³. Áp suất nước tác dụng lên thân tàu là bao nhiêu?",
                    ["824 000 Pa", "103 000 Pa", "8 240 000 Pa", "82 400 Pa"],
                    0,
                    "Áp suất chất lỏng p = d · h = 10 300 · 80 = 824 000 Pa.",
                ),
                (
                    "Để tàu ngầm nổi lên mặt nước an toàn, thủy thủ đoàn cần điều khiển khoang dằn như thế nào?",
                    [
                        "Bơm thêm nước vào khoang dằn",
                        "Dùng khí nén đẩy nước ra khỏi khoang dằn để F_A > P",
                        "Tăng thêm trọng lượng của tàu",
                        "Giữ nguyên lượng nước trong khoang dằn",
                    ],
                    1,
                    "Đẩy nước ra làm giảm trọng lượng P của tàu, khi F_A > P tàu sẽ nổi lên.",
                ),
                (
                    "Một khoang dằn thể tích 2 m³ khi xả hết nước ra ngoài trong nước (d = 10 000 N/m³) tạo chênh lệch lực đẩy Archimedes bằng bao nhiêu?",
                    ["5 000 N", "10 000 N", "20 000 N", "40 000 N"],
                    2,
                    "Lực đẩy Archimedes F_A = d · V = 10 000 · 2 = 20 000 N.",
                ),
                (
                    "Tại sao tàu ngầm lặn càng sâu thì vỏ tàu càng cần làm bằng thép đặc biệt siêu dày?",
                    [
                        "Vì nhiệt độ đáy biển quá thấp",
                        "Vì áp suất chất lỏng p = d · h tăng tỉ lệ thuận với độ sâu h",
                        "Vì khối lượng riêng nước biển giảm mạnh",
                        "Vì lực đẩy Archimedes biến mất dưới sâu",
                    ],
                    1,
                    "Theo công thức p = d · h, càng xuống sâu áp suất nước ép lên vỏ tàu càng lớn.",
                ),
                (
                    "Cửa kính quan sát của tàu ngầm có diện tích S = 400 cm². Đổi sang đơn vị chuẩn m² là:",
                    ["0,4 m²", "0,04 m²", "0,004 m²", "4 m²"],
                    1,
                    "Từ cm² sang m² chia cho 10 000: 400 / 10 000 = 0,04 m².",
                ),
                (
                    "Trong mô hình tàu ngầm STEM bằng hũ nhựa (V ≥ 400 mL), vì sao cần đặt thêm vật nặng (vật dằn) dưới đáy hũ?",
                    [
                        "Để trang trí cho tàu đẹp hơn",
                        "Để đưa hũ về ngưỡng sắp chìm (P ≈ F_A), giúp cụm xi lanh dễ điều khiển lặn/nổi",
                        "Để làm giảm lực đẩy Archimedes xuống 0",
                        "Để tăng thể tích chiếm chỗ của hũ nhựa",
                    ],
                    1,
                    "Vật dằn gánh phần trọng lượng nền bù cho thể tích hũ lớn và khí dư, giúp xi lanh tinh chỉnh chìm/nổi dễ dàng.",
                ),
            ]
            for qtext, opts, cidx, exp in seed_sub:
                conn.execute(
                    "INSERT INTO submarine_questions (question, options_json, correct_index, explanation) VALUES (?, ?, ?, ?)",
                    (qtext, json.dumps(opts, ensure_ascii=False), cidx, exp),
                )

        conn.commit()
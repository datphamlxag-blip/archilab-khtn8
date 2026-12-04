// =========================================================================
// TAB 1: TRANG CHỦ (3 PHẦN SỔ NỘI DUNG + TRẮC NGHIỆM XU/COMBO + BXH XU)
// =========================================================================

window.cachedLessons = [];
window.cachedSummaries = [];
window.cachedStem = [];
window.activeLessonContext = null;

let activeQuizState = {
  lesson: null,
  questions: [],
  answers: {}, // { question_id: selected_index }
};

async function loadAllKnowledge() {
  try {
    const [lRes, sRes, stRes] = await Promise.all([
      apiRequest('/api/lessons'),
      apiRequest('/api/summaries'),
      apiRequest('/api/stem'),
    ]);
    window.cachedLessons = lRes.lessons || [];
    window.cachedSummaries = sRes.summaries || [];
    window.cachedStem = stRes.stem_projects || [];

    const lc = document.getElementById('overview-lesson-count');
    const sc = document.getElementById('overview-summary-count');
    const stc = document.getElementById('overview-stem-count');
    if (lc) lc.textContent = `${window.cachedLessons.length} bài học`;
    if (sc) sc.textContent = `${window.cachedSummaries.length} công thức & đổi SI`;
    if (stc) stc.textContent = `${window.cachedStem.length} dự án STEM`;

    renderLessonsAccordion();
    renderSummariesAccordion();
    renderStemAccordion();
  } catch (err) {
    showToast('Không tải được dữ liệu học tập: ' + err.message, 'error');
  }
}

function openKnowledgeSection(sec) {
  document.getElementById('knowledge-overview').classList.add('hidden');
  document.getElementById('knowledge-details').classList.remove('hidden');
  ['lessons', 'summaries', 'stem'].forEach(s => {
    const el = document.getElementById(`sec-${s}`);
    if (el) el.classList.toggle('hidden', s !== sec);
  });
  if (typeof updateFloatingAiContext === 'function') {
    updateFloatingAiContext({ tab: `Trang chủ - ${sec}` });
  }
}

function backToKnowledgeOverview() {
  document.getElementById('knowledge-overview').classList.remove('hidden');
  document.getElementById('knowledge-details').classList.add('hidden');
  window.activeLessonContext = null;
  loadCoinLeaderboard();
}

// ---------- PHẦN 1: KIẾN THỨC CHUNG (MỖI BÀI 1 ACCORDION SỔ RA) ----------
function renderLessonsAccordion() {
  const container = document.getElementById('lessons-accordion-list');
  if (!container) return;
  if (!window.cachedLessons.length) {
    container.innerHTML = `<p class="text-xs text-amber-800 italic">Chưa có bài học nào.</p>`;
    return;
  }

  container.innerHTML = window.cachedLessons.map(l => {
    const panelId = `lesson-panel-${l.id}`;
    const qDisplay = Math.min(l.quiz_count || 5, l.total_questions || 0);
    return `
      <div class="bg-white rounded-2xl border-2 border-yellow-200 overflow-hidden shadow-sm">
        <button type="button" onclick="toggleLessonAccordion(${l.id})" class="w-full px-4 py-3.5 bg-yellow-50/70 hover:bg-yellow-100/70 flex items-center justify-between gap-3 text-left transition">
          <div class="flex items-center gap-3 min-w-0">
            <span class="px-2.5 py-1 rounded-xl bg-yellow-300 text-amber-950 font-black text-xs shrink-0">${escapeHtml(l.tag)}</span>
            <h4 class="font-extrabold text-amber-950 text-sm sm:text-base truncate">${escapeHtml(l.title)}</h4>
          </div>
          <span class="px-3 py-1.5 rounded-xl bg-white border border-yellow-300 text-xs font-extrabold text-amber-900 shrink-0 flex items-center gap-1.5">
            <span>Xem chi tiết</span>
            <i id="chev-${panelId}" class="fa-solid fa-chevron-down accordion-chevron"></i>
          </span>
        </button>

        <div id="${panelId}" class="hidden p-4 sm:p-5 border-t border-yellow-100 space-y-4">
          <div class="p-3.5 rounded-2xl bg-yellow-50/60 border border-yellow-200 text-xs sm:text-sm text-amber-950 leading-relaxed">
            <div class="font-extrabold text-amber-800 mb-1.5 flex items-center gap-1.5">
              <i class="fa-solid fa-book-open-reader"></i> Nội dung lý thuyết trọng tâm:
            </div>
            <div>${formatPhysicsHTML(l.theory_content)}</div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <span class="font-bold text-amber-800 block mb-1">Công thức cốt lõi:</span>
              <span class="text-sm font-black text-amber-950">${formatPhysicsHTML(l.formula)}</span>
            </div>
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <span class="font-bold text-emerald-800 block mb-1">Ví dụ thực tiễn:</span>
              <span class="text-emerald-950 font-semibold">${formatPhysicsHTML(l.example)}</span>
            </div>
          </div>

          <div class="pt-3 border-t border-yellow-100 flex flex-wrap items-center justify-between gap-3">
            <div class="text-xs text-amber-800 font-medium">
              <i class="fa-solid fa-coins text-amber-500 mr-1"></i>
              Hoàn thành các câu trắc nghiệm ôn tập (Lý thuyết, Công thức, Đơn vị, Nguyên lý, Thực tiễn) để tích xu!
            </div>
            <button type="button" onclick="openLessonQuiz(${l.id})" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-500 hover:to-yellow-500 text-amber-950 font-extrabold text-xs sm:text-sm shadow-sm flex items-center gap-2 transition">
              <i class="fa-solid fa-clipboard-question"></i>
              <span>Làm ${qDisplay} câu trắc nghiệm ôn bài</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleLessonAccordion(lessonId) {
  const panelId = `lesson-panel-${lessonId}`;
  toggleAccordion(panelId);
  const lesson = window.cachedLessons.find(x => x.id === lessonId);
  if (lesson) {
    window.activeLessonContext = lesson;
    if (typeof updateFloatingAiContext === 'function') {
      updateFloatingAiContext({
        tab: 'Kiến thức chung',
        lesson_title: `${lesson.tag}: ${lesson.title}`,
        lesson_formula: lesson.formula,
      });
    }
  }
}

// ---------- TRẮC NGHIỆM ÔN TẬP TỪNG BÀI + QUY TẮC XU & COMBO ----------
async function openLessonQuiz(lessonId) {
  try {
    const res = await apiRequest(`/api/lessons/${lessonId}/quiz`);
    if (!res.questions || !res.questions.length) {
      showToast('Bài học này chưa có câu hỏi trắc nghiệm nào!', 'error');
      return;
    }
    activeQuizState = {
      lesson: res.lesson,
      questions: res.questions,
      answers: {},
    };
    document.getElementById('quiz-modal-title').textContent = `${res.lesson.tag}: ${res.lesson.title}`;
    renderQuizModalQuestions();
    document.getElementById('quiz-modal').classList.remove('hidden');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderQuizModalQuestions() {
  const body = document.getElementById('quiz-modal-body');
  const qs = activeQuizState.questions;
  const loginHint = !window.currentUser
    ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-center justify-between gap-2">
         <span><i class="fa-solid fa-circle-info text-amber-600 mr-1"></i>Bạn chưa đăng nhập nên kết quả sẽ không lưu xu lên Bảng xếp hạng.</span>
         <button onclick="closeModal('quiz-modal'); openAuthModal('login')" class="px-2.5 py-1 rounded-lg bg-yellow-300 font-extrabold text-[11px] shrink-0">Đăng nhập ngay</button>
       </div>`
    : `<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
         <i class="fa-solid fa-coins text-amber-500 mr-1"></i>
         Quy tắc xu: Đúng 1 câu +1 xu • Đạt <strong>combo 3 câu</strong> đúng liên tiếp → mỗi câu đúng tiếp theo <strong>+2 xu</strong> • Sai sẽ reset combo!
       </div>`;

  const itemsHtml = qs.map((q, idx) => {
    const selected = activeQuizState.answers[q.id];
    return `
      <div class="p-4 rounded-2xl border border-yellow-200 bg-yellow-50/30 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-black text-amber-950">Câu ${idx + 1} / ${qs.length}</span>
          <span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-extrabold uppercase">${escapeHtml(q.category)}</span>
        </div>
        <p class="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">${formatPhysicsHTML(q.question)}</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${q.options.map((opt, oIdx) => {
            const isPicked = selected === oIdx;
            return `
              <button type="button" onclick="selectQuizOption(${q.id}, ${oIdx})"
                class="text-left p-2.5 rounded-xl border text-xs font-semibold transition flex items-start gap-2 ${isPicked ? 'bg-yellow-300 border-amber-500 text-amber-950 font-extrabold shadow-xs' : 'bg-white border-slate-200 hover:border-yellow-400 text-slate-800'}">
                <span class="w-5 h-5 rounded-md ${isPicked ? 'bg-amber-950 text-yellow-200' : 'bg-yellow-100 text-amber-900'} flex items-center justify-center text-[11px] font-black shrink-0">${String.fromCharCode(65 + oIdx)}</span>
                <span>${formatPhysicsHTML(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  body.innerHTML = `
    ${loginHint}
    <div class="space-y-3">${itemsHtml}</div>
    <div class="flex items-center justify-end gap-2 pt-2 border-t border-yellow-100">
      <button type="button" onclick="closeModal('quiz-modal')" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs">Đóng</button>
      <button type="button" onclick="submitLessonQuiz()" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm shadow-sm">
        <i class="fa-solid fa-paper-plane mr-1.5"></i>Nộp bài &amp; Tính xu
      </button>
    </div>
  `;
}

function selectQuizOption(questionId, optionIdx) {
  activeQuizState.answers[questionId] = optionIdx;
  renderQuizModalQuestions();
}

async function submitLessonQuiz() {
  const qs = activeQuizState.questions;
  const answers = qs.map(q => ({
    question_id: q.id,
    selected_index: activeQuizState.answers[q.id] ?? -1,
  }));

  if (answers.some(a => a.selected_index === -1)) {
    showToast('Em hãy chọn đáp án cho tất cả các câu hỏi trước khi nộp nhé!', 'error');
    return;
  }

  try {
    const res = await apiRequest('/api/quiz/submit', {
      method: 'POST',
      body: JSON.stringify({ lesson_id: activeQuizState.lesson.id, answers }),
    });

    if (res.correct_count > 0) playSound('correct');
    else playSound('wrong');

    if (res.saved_to_account && window.currentUser) {
      window.currentUser.coins = res.new_total_coins;
      renderAuthHeader();
      loadCoinLeaderboard();
    }

    const detailMap = {};
    res.details.forEach(d => { detailMap[d.question_id] = d; });

    const body = document.getElementById('quiz-modal-body');
    body.innerHTML = `
      <div class="p-4 rounded-2xl bg-gradient-to-r from-amber-100 to-yellow-100 border-2 border-amber-300 text-center space-y-2">
        <h4 class="text-lg font-black text-amber-950">Kết quả: Đúng ${res.correct_count} / ${res.total_questions} câu</h4>
        <div class="flex flex-wrap items-center justify-center gap-3 text-xs font-extrabold">
          <span class="px-3 py-1 rounded-full bg-white border border-amber-300 text-amber-900">
            <i class="fa-solid fa-fire text-orange-500 mr-1"></i>Combo cao nhất: ${res.max_combo}
          </span>
          <span class="px-3 py-1 rounded-full bg-emerald-600 text-white">
            <i class="fa-solid fa-coins text-yellow-300 mr-1"></i>Nhận được: +${res.coins_earned} xu
          </span>
        </div>
        <p class="text-xs text-amber-900 font-semibold">
          ${res.saved_to_account
            ? `Đã cộng +${res.coins_earned} xu vào tài khoản! Tổng xu hiện tại: ${res.new_total_coins} xu.`
            : 'Đăng nhập tài khoản học sinh để lưu xu và ghi danh trên Bảng xếp hạng.'}
        </p>
      </div>

      <div class="space-y-2.5">
        ${qs.map((q, idx) => {
          const d = detailMap[q.id];
          const ok = d?.is_correct;
          return `
            <div class="p-3.5 rounded-2xl border ${ok ? 'bg-emerald-50/70 border-emerald-300' : 'bg-rose-50/70 border-rose-300'} text-xs space-y-1">
              <div class="flex items-center justify-between font-extrabold">
                <span class="${ok ? 'text-emerald-800' : 'text-rose-800'}">
                  Câu ${idx + 1} (${escapeHtml(q.category)}): ${ok ? 'Chính xác!' : 'Chưa đúng'}
                </span>
                <span class="px-2 py-0.5 rounded-md ${ok ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-200 text-rose-900'}">
                  ${ok ? `+${d.coins_earned} xu (Combo ${d.streak_after})` : '0 xu (Mất combo)'}
                </span>
              </div>
              <p class="font-bold text-slate-900">${formatPhysicsHTML(q.question)}</p>
              <p class="text-slate-700"><strong>Đáp án đúng:</strong> ${formatPhysicsHTML(q.options[d.correct_index])}</p>
              <p class="text-slate-600 italic">${formatPhysicsHTML(d.explanation)}</p>
            </div>
          `;
        }).join('')}
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button onclick="openLessonQuiz(${activeQuizState.lesson.id})" class="px-4 py-2 rounded-xl bg-yellow-200 hover:bg-yellow-300 text-amber-950 font-extrabold text-xs">Làm lại</button>
        <button onclick="closeModal('quiz-modal')" class="px-4 py-2 rounded-xl bg-amber-950 text-yellow-200 font-extrabold text-xs">Đóng</button>
      </div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- PHẦN 2: TÓM TẮT CÔNG THỨC & SI (ACCORDION) ----------
function renderSummariesAccordion() {
  const container = document.getElementById('summaries-accordion-list');
  if (!container) return;
  container.innerHTML = window.cachedSummaries.map(s => {
    const panelId = `sum-panel-${s.id}`;
    return `
      <div class="bg-white rounded-2xl border border-yellow-200 overflow-hidden shadow-xs">
        <button type="button" onclick="toggleAccordion('${panelId}')" class="w-full px-4 py-3 bg-yellow-50/60 hover:bg-yellow-100/70 flex items-center justify-between text-left transition">
          <div class="font-extrabold text-amber-950 text-sm flex items-center gap-2">
            <i class="fa-solid fa-square-root-variable text-amber-600"></i>
            <span>${escapeHtml(s.name)}</span>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-white border border-yellow-300 text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <span>Xem chi tiết</span>
            <i id="chev-${panelId}" class="fa-solid fa-chevron-down accordion-chevron"></i>
          </span>
        </button>
        <div id="${panelId}" class="hidden p-4 border-t border-yellow-100 space-y-2 text-xs">
          <div class="text-base font-black text-amber-900 bg-yellow-50 p-3 rounded-xl border border-yellow-200 text-center">
            ${formatPhysicsHTML(s.formula)}
          </div>
          <p><strong>Đơn vị chuẩn SI:</strong> ${escapeHtml(s.unit)}</p>
          <p><strong>Giải thích đại lượng:</strong> ${formatPhysicsHTML(s.description)}</p>
          ${s.si_conversion ? `<p class="text-emerald-800 font-bold"><i class="fa-solid fa-right-left mr-1"></i>Quy đổi SI: ${escapeHtml(s.si_conversion)}</p>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function runSiConverter() {
  const val = parseFloat(document.getElementById('si-conv-input')?.value);
  const type = document.getElementById('si-conv-type')?.value;
  const out = document.getElementById('si-conv-result');
  if (!out) return;
  if (isNaN(val)) {
    out.textContent = 'Nhập số để đổi...';
    return;
  }
  const map = {
    cm2_m2: `${val} cm² = ${val / 10000} m²`,
    cm3_m3: `${val} cm³ = ${val / 1000000} m³`,
    l_m3: `${val} L = ${val / 1000} m³`,
    cm_m: `${val} cm = ${val / 100} m`,
    g_kg: `${val} g = ${val / 1000} kg`,
    gcm3_kgm3: `${val} g/cm³ = ${val * 1000} kg/m³`,
  };
  out.textContent = map[type] || '';
}

// ---------- PHẦN 3: DỰ ÁN STEM (ACCORDION) ----------
function getYoutubeEmbedUrl(url) {
  if (!url) return '';
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
}

function renderStemAccordion() {
  const container = document.getElementById('stem-accordion-list');
  if (!container) return;
  container.innerHTML = window.cachedStem.map(st => {
    const panelId = `stem-panel-${st.id}`;
    return `
      <div class="bg-white rounded-2xl border border-orange-200 overflow-hidden shadow-xs">
        <button type="button" onclick="toggleAccordion('${panelId}')" class="w-full px-4 py-3.5 bg-orange-50/70 hover:bg-orange-100/70 flex items-center justify-between gap-3 text-left transition">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="px-2.5 py-0.5 rounded-full bg-orange-200 text-orange-950 text-[10px] font-black shrink-0">${escapeHtml(st.topic)}</span>
            <h4 class="font-extrabold text-amber-950 text-sm truncate">${escapeHtml(st.title)}</h4>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-white border border-orange-300 text-xs font-bold text-orange-900 shrink-0 flex items-center gap-1.5">
            <span>Xem chi tiết</span>
            <i id="chev-${panelId}" class="fa-solid fa-chevron-down accordion-chevron"></i>
          </span>
        </button>
        <div id="${panelId}" class="hidden p-4 border-t border-orange-100 space-y-3 text-xs">
          <p><strong class="text-amber-950">Vật liệu chuẩn bị:</strong> ${escapeHtml(st.materials)}</p>
          <div class="p-3 rounded-xl bg-amber-50/60 border border-amber-200 leading-relaxed">
            <strong class="text-amber-950 block mb-1">Các bước chế tạo:</strong>
            ${formatPhysicsHTML(st.steps)}
          </div>
          ${st.video_url ? `
            <div class="max-w-xl aspect-video rounded-xl overflow-hidden border border-orange-200 bg-slate-900">
              <iframe class="w-full h-full border-0" src="${getYoutubeEmbedUrl(st.video_url)}" title="${escapeHtml(st.title)}" allowfullscreen></iframe>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ---------- BẢNG XẾP HẠNG XU ----------
async function loadCoinLeaderboard() {
  const box = document.getElementById('coin-leaderboard-list');
  if (!box) return;
  try {
    const res = await apiRequest('/api/leaderboard/coins');
    const list = res.leaderboard || [];
    if (!list.length) {
      box.innerHTML = `<p class="text-xs text-slate-500 italic">Chưa có học sinh nào trên bảng xếp hạng.</p>`;
      return;
    }
    box.innerHTML = list.map((u, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const isMe = window.currentUser && window.currentUser.id === u.id;
      return `
        <div class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${isMe ? 'bg-yellow-100 border-amber-400' : 'bg-yellow-50/40 border-yellow-200'} text-xs">
          <div class="flex items-center gap-3">
            <span class="w-7 text-center font-black text-sm">${medal}</span>
            <div>
              <p class="font-extrabold text-amber-950">${escapeHtml(u.full_name)} ${isMe ? '<span class="text-[10px] text-amber-700">(Bạn)</span>' : ''}</p>
              <p class="text-[11px] text-amber-800/80">Lượt làm bài: ${u.attempts} • Combo tốt nhất: ${u.best_combo}</p>
            </div>
          </div>
          <div class="px-3 py-1 rounded-xl bg-amber-400/90 text-amber-950 font-black">
            <i class="fa-solid fa-coins mr-1"></i>${u.coins} xu
          </div>
        </div>
      `;
    }).join('');
  } catch (_) {
    box.innerHTML = `<p class="text-xs text-rose-600">Không tải được bảng xếp hạng xu.</p>`;
  }
}

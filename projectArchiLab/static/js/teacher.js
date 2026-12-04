// =========================================================================
// TAB 4: QUẢN TRỊ GIÁO VIÊN (CRUD BÀI HỌC, CÂU HỎI & SỐ LƯỢNG CÂU HỎI)
// =========================================================================

let teacherSubtab = 'lessons';
let selectedTeacherLessonId = null;

function switchTeacherSubtab(sub) {
  teacherSubtab = sub;
  ['lessons', 'submarine', 'summaries', 'stem'].forEach(k => {
    const btn = document.getElementById(`t-sub-${k}`);
    if (!btn) return;
    btn.className = k === sub
      ? 'px-3 py-1.5 rounded-xl text-xs font-extrabold bg-orange-500 text-white'
      : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-orange-50 text-orange-900 border border-orange-200';
  });
  renderTeacherDashboard();
}

async function renderTeacherDashboard() {
  const container = document.getElementById('teacher-panel-content');
  if (!container) return;
  if (!window.currentUser || window.currentUser.role !== 'teacher') {
    container.innerHTML = `<p class="text-xs text-rose-600 font-bold">Vui lòng đăng nhập bằng tài khoản Giáo viên.</p>`;
    return;
  }

  if (teacherSubtab === 'lessons') {
    await renderTeacherLessonsManager(container);
  } else if (teacherSubtab === 'submarine') {
    await renderTeacherSubmarineManager(container);
  } else if (teacherSubtab === 'summaries') {
    renderTeacherSummariesManager(container);
  } else if (teacherSubtab === 'stem') {
    renderTeacherStemManager(container);
  }
}

// ==================== 1. QUẢN LÝ BÀI HỌC & CÂU HỎI TỪNG BÀI ====================
async function renderTeacherLessonsManager(container) {
  await loadAllKnowledge();
  const lessons = window.cachedLessons;
  if (!selectedTeacherLessonId && lessons.length) {
    selectedTeacherLessonId = lessons[0].id;
  }

  let questionsHtml = `<p class="text-xs text-slate-500">Chọn một bài học để xem và chỉnh sửa câu hỏi trắc nghiệm.</p>`;
  const activeLesson = lessons.find(l => l.id === selectedTeacherLessonId);

  if (activeLesson) {
    try {
      const qRes = await apiRequest(`/api/lessons/${activeLesson.id}/questions`);
      const qs = qRes.questions || [];
      questionsHtml = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-orange-100">
          <div>
            <h4 class="text-sm font-extrabold text-amber-950">Câu hỏi của: ${escapeHtml(activeLesson.tag)} – ${escapeHtml(activeLesson.title)}</h4>
            <p class="text-[11px] text-amber-800">Ngân hàng hiện có <strong>${qs.length}</strong> câu • Số câu hiển thị khi học sinh làm bài: <strong>${activeLesson.quiz_count}</strong> câu (sửa ở nút Sửa bài học).</p>
          </div>
          <button onclick="openLessonQuestionModal(${activeLesson.id})" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
            <i class="fa-solid fa-plus mr-1"></i>Thêm câu hỏi
          </button>
        </div>
        <div class="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          ${qs.length ? qs.map((q, idx) => `
            <div class="p-3 rounded-xl bg-yellow-50/50 border border-yellow-200 text-xs space-y-1">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-extrabold mr-1">${escapeHtml(q.category)}</span>
                  <strong class="text-slate-900">Câu ${idx + 1}: ${escapeHtml(q.question)}</strong>
                </div>
                <div class="flex gap-1 shrink-0">
                  <button onclick='openLessonQuestionModal(${activeLesson.id}, ${JSON.stringify(q).replace(/'/g, "&#39;")})' class="px-2 py-1 rounded bg-amber-100 text-amber-900 hover:bg-amber-200"><i class="fa-solid fa-pen"></i></button>
                  <button onclick="deleteLessonQuestion(${q.id})" class="px-2 py-1 rounded bg-rose-100 text-rose-700 hover:bg-rose-200"><i class="fa-solid fa-trash"></i></button>
                </div>
              </div>
              <p class="text-[11px] text-emerald-800">Đáp án đúng: <strong>${String.fromCharCode(65 + q.correct_index)}. ${escapeHtml(q.options[q.correct_index] || '')}</strong></p>
            </div>
          `).join('') : '<p class="text-xs text-slate-500 italic">Bài học này chưa có câu hỏi nào.</p>'}
        </div>
      `;
    } catch (err) {
      questionsHtml = `<p class="text-xs text-rose-600">${err.message}</p>`;
    }
  }

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-5 space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="text-sm font-extrabold text-amber-950">Danh sách bài học (${lessons.length})</h4>
          <button onclick="openLessonCrudModal()" class="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold">
            <i class="fa-solid fa-plus mr-1"></i>Thêm bài học
          </button>
        </div>
        <div class="space-y-2">
          ${lessons.map(l => `
            <div onclick="selectedTeacherLessonId=${l.id}; renderTeacherDashboard()"
              class="cursor-pointer p-3 rounded-2xl border ${l.id === selectedTeacherLessonId ? 'bg-orange-50 border-orange-400 shadow-xs' : 'bg-white border-yellow-200 hover:bg-yellow-50'} flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0">
                <span class="font-black text-orange-700">${escapeHtml(l.tag)}</span>
                <p class="font-extrabold text-amber-950 truncate">${escapeHtml(l.title)}</p>
                <p class="text-[11px] text-amber-800">Số câu ôn tập: <strong>${l.quiz_count}</strong> (Kho: ${l.total_questions})</p>
              </div>
              <div class="flex gap-1 shrink-0" onclick="event.stopPropagation()">
                <button onclick='openLessonCrudModal(${JSON.stringify(l).replace(/'/g, "&#39;")})' class="p-1.5 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200"><i class="fa-solid fa-pen"></i></button>
                <button onclick="deleteLessonItem(${l.id})" class="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="lg:col-span-7 bg-white rounded-2xl border border-orange-200 p-4 space-y-3">
        ${questionsHtml}
      </div>
    </div>
  `;
}

function openLessonCrudModal(item = null) {
  const isEdit = !!item;
  document.getElementById('crud-modal-title').textContent = isEdit ? 'Chỉnh sửa bài học & số lượng câu hỏi' : 'Thêm bài học mới';
  document.getElementById('crud-modal-body').innerHTML = `
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold mb-1">Mã bài (VD: Bài 13 – 14)</label>
        <input id="f-l-tag" value="${escapeHtml(item?.tag || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
      </div>
      <div>
        <label class="block font-bold mb-1">Số câu hỏi trắc nghiệm mỗi lượt</label>
        <input id="f-l-qcount" type="number" min="1" max="50" value="${item?.quiz_count || 5}" class="w-full rounded-xl border border-orange-300 p-2 font-bold" />
      </div>
    </div>
    <div>
      <label class="block font-bold mb-1">Tiêu đề bài học</label>
      <input id="f-l-title" value="${escapeHtml(item?.title || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
    </div>
    <div>
      <label class="block font-bold mb-1">Mô tả ngắn</label>
      <input id="f-l-summary" value="${escapeHtml(item?.summary || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
    </div>
    <div>
      <label class="block font-bold mb-1">Nội dung lý thuyết chi tiết</label>
      <textarea id="f-l-theory" rows="5" class="w-full rounded-xl border border-yellow-300 p-2">${escapeHtml(item?.theory_content || '')}</textarea>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold mb-1">Công thức chính</label>
        <input id="f-l-formula" value="${escapeHtml(item?.formula || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
      </div>
      <div>
        <label class="block font-bold mb-1">Ví dụ thực tế</label>
        <input id="f-l-example" value="${escapeHtml(item?.example || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
      </div>
    </div>
  `;

  document.getElementById('crud-modal-save').onclick = async () => {
    const payload = {
      tag: document.getElementById('f-l-tag').value.trim(),
      title: document.getElementById('f-l-title').value.trim(),
      summary: document.getElementById('f-l-summary').value.trim(),
      theory_content: document.getElementById('f-l-theory').value.trim(),
      formula: document.getElementById('f-l-formula').value.trim(),
      example: document.getElementById('f-l-example').value.trim(),
      quiz_count: Math.max(1, parseInt(document.getElementById('f-l-qcount').value, 10) || 5),
      sort_order: item?.sort_order || 0,
    };
    if (!payload.tag || !payload.title) return showToast('Vui lòng nhập mã bài và tiêu đề!', 'error');
    try {
      if (isEdit) {
        await apiRequest(`/api/lessons/${item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/lessons', { method: 'POST', body: JSON.stringify(payload) });
      }
      closeModal('crud-modal');
      showToast('Đã lưu bài học thành công!');
      await renderTeacherDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  document.getElementById('crud-modal').classList.remove('hidden');
}

async function deleteLessonItem(id) {
  if (!confirm('Xóa bài học này và toàn bộ câu hỏi của nó?')) return;
  try {
    await apiRequest(`/api/lessons/${id}`, { method: 'DELETE' });
    if (selectedTeacherLessonId === id) selectedTeacherLessonId = null;
    showToast('Đã xóa bài học.');
    await renderTeacherDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openLessonQuestionModal(lessonId, item = null) {
  const isEdit = !!item;
  const opts = item?.options || ['', '', '', ''];
  const categories = ['Lý thuyết', 'Công thức', 'Đơn vị', 'Nguyên lý', 'Thực tiễn'];
  document.getElementById('crud-modal-title').textContent = isEdit ? 'Sửa câu hỏi bài học' : 'Thêm câu hỏi bài học mới';
  document.getElementById('crud-modal-body').innerHTML = `
    <div>
      <label class="block font-bold mb-1">Nhóm kiến thức</label>
      <select id="f-q-cat" class="w-full rounded-xl border border-yellow-300 p-2 bg-white">
        ${categories.map(c => `<option value="${c}" ${item?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
    </div>
    <div>
      <label class="block font-bold mb-1">Nội dung câu hỏi</label>
      <textarea id="f-q-text" rows="2" class="w-full rounded-xl border border-yellow-300 p-2">${escapeHtml(item?.question || '')}</textarea>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      ${[0, 1, 2, 3].map(i => `
        <div>
          <label class="block font-bold mb-0.5">Đáp án ${String.fromCharCode(65 + i)}</label>
          <input id="f-q-opt-${i}" value="${escapeHtml(opts[i] || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
        </div>
      `).join('')}
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold mb-1">Đáp án đúng</label>
        <select id="f-q-correct" class="w-full rounded-xl border border-emerald-300 p-2 bg-white font-bold">
          ${[0, 1, 2, 3].map(i => `<option value="${i}" ${item?.correct_index === i ? 'selected' : ''}>Đáp án ${String.fromCharCode(65 + i)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block font-bold mb-1">Giải thích ngắn</label>
        <input id="f-q-exp" value="${escapeHtml(item?.explanation || '')}" class="w-full rounded-xl border border-yellow-300 p-2" />
      </div>
    </div>
  `;

  document.getElementById('crud-modal-save').onclick = async () => {
    const options = [0, 1, 2, 3].map(i => document.getElementById(`f-q-opt-${i}`).value.trim());
    const payload = {
      category: document.getElementById('f-q-cat').value,
      question: document.getElementById('f-q-text').value.trim(),
      options,
      correct_index: parseInt(document.getElementById('f-q-correct').value, 10) || 0,
      explanation: document.getElementById('f-q-exp').value.trim(),
    };
    if (!payload.question || options.some(o => !o)) return showToast('Vui lòng nhập đầy đủ câu hỏi và 4 đáp án!', 'error');
    try {
      if (isEdit) {
        await apiRequest(`/api/lesson-questions/${item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest(`/api/lessons/${lessonId}/questions`, { method: 'POST', body: JSON.stringify(payload) });
      }
      closeModal('crud-modal');
      showToast('Đã lưu câu hỏi!');
      await renderTeacherDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  document.getElementById('crud-modal').classList.remove('hidden');
}

async function deleteLessonQuestion(qid) {
  if (!confirm('Xóa câu hỏi này?')) return;
  try {
    await apiRequest(`/api/lesson-questions/${qid}`, { method: 'DELETE' });
    showToast('Đã xóa câu hỏi.');
    await renderTeacherDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== 2. QUẢN LÝ GAME GIẢI CỨU TÀU NGẦM ====================
async function renderTeacherSubmarineManager(container) {
  try {
    const [cfg, qRes] = await Promise.all([
      apiRequest('/api/submarine/config'),
      apiRequest('/api/submarine/questions'),
    ]);
    const qs = qRes.questions || [];
    container.innerHTML = `
      <div class="p-4 rounded-2xl bg-cyan-50 border border-cyan-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h4 class="font-extrabold text-cyan-950 text-sm">Cấu hình số câu hỏi mỗi lượt chơi "Giải cứu tàu ngầm"</h4>
          <p class="text-cyan-800">Ngân hàng hiện có <strong>${qs.length}</strong> câu hỏi.</p>
        </div>
        <div class="flex items-center gap-2">
          <input id="sub-cfg-count" type="number" min="1" max="50" value="${cfg.question_count}" class="w-20 rounded-xl border border-cyan-400 px-3 py-1.5 font-extrabold text-center bg-white" />
          <button onclick="saveSubmarineConfig()" class="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-extrabold">Lưu số câu</button>
          <button onclick="openSubQuestionModal()" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"><i class="fa-solid fa-plus mr-1"></i>Thêm câu hỏi</button>
        </div>
      </div>

      <div class="space-y-2">
        ${qs.map((q, idx) => `
          <div class="p-3 rounded-2xl bg-white border border-slate-200 flex items-start justify-between gap-3 text-xs">
            <div class="space-y-1">
              <p class="font-extrabold text-slate-900">Câu ${idx + 1}: ${escapeHtml(q.question)}</p>
              <p class="text-emerald-700 font-semibold">Đáp án đúng: ${String.fromCharCode(65 + q.correct_index)}. ${escapeHtml(q.options[q.correct_index] || '')}</p>
            </div>
            <div class="flex gap-1 shrink-0">
              <button onclick='openSubQuestionModal(${JSON.stringify(q).replace(/'/g, "&#39;")})' class="px-2 py-1 rounded bg-amber-100 text-amber-900"><i class="fa-solid fa-pen"></i></button>
              <button onclick="deleteSubQuestion(${q.id})" class="px-2 py-1 rounded bg-rose-100 text-rose-700"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<p class="text-xs text-rose-600">${err.message}</p>`;
  }
}

async function saveSubmarineConfig() {
  const n = Math.max(1, parseInt(document.getElementById('sub-cfg-count').value, 10) || 5);
  try {
    await apiRequest('/api/submarine/config', { method: 'PUT', body: JSON.stringify({ question_count: n }) });
    showToast(`Đã cập nhật số câu mỗi lượt chơi tàu ngầm thành ${n} câu!`);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openSubQuestionModal(item = null) {
  const isEdit = !!item;
  const opts = item?.options || ['', '', '', ''];
  document.getElementById('crud-modal-title').textContent = isEdit ? 'Sửa câu hỏi Giải cứu tàu ngầm' : 'Thêm câu hỏi Giải cứu tàu ngầm';
  document.getElementById('crud-modal-body').innerHTML = `
    <div>
      <label class="block font-bold mb-1">Nội dung câu hỏi</label>
      <textarea id="f-sq-text" rows="2" class="w-full rounded-xl border border-cyan-300 p-2">${escapeHtml(item?.question || '')}</textarea>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      ${[0, 1, 2, 3].map(i => `
        <div>
          <label class="block font-bold mb-0.5">Đáp án ${String.fromCharCode(65 + i)}</label>
          <input id="f-sq-opt-${i}" value="${escapeHtml(opts[i] || '')}" class="w-full rounded-xl border border-cyan-300 p-2" />
        </div>
      `).join('')}
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold mb-1">Đáp án đúng</label>
        <select id="f-sq-correct" class="w-full rounded-xl border border-emerald-300 p-2 bg-white font-bold">
          ${[0, 1, 2, 3].map(i => `<option value="${i}" ${item?.correct_index === i ? 'selected' : ''}>Đáp án ${String.fromCharCode(65 + i)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block font-bold mb-1">Giải thích</label>
        <input id="f-sq-exp" value="${escapeHtml(item?.explanation || '')}" class="w-full rounded-xl border border-cyan-300 p-2" />
      </div>
    </div>
  `;

  document.getElementById('crud-modal-save').onclick = async () => {
    const options = [0, 1, 2, 3].map(i => document.getElementById(`f-sq-opt-${i}`).value.trim());
    const payload = {
      question: document.getElementById('f-sq-text').value.trim(),
      options,
      correct_index: parseInt(document.getElementById('f-sq-correct').value, 10) || 0,
      explanation: document.getElementById('f-sq-exp').value.trim(),
    };
    if (!payload.question || options.some(o => !o)) return showToast('Vui lòng nhập đầy đủ câu hỏi và 4 đáp án!', 'error');
    try {
      if (isEdit) {
        await apiRequest(`/api/submarine/questions/${item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/api/submarine/questions', { method: 'POST', body: JSON.stringify(payload) });
      }
      closeModal('crud-modal');
      showToast('Đã lưu câu hỏi tàu ngầm!');
      await renderTeacherDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  document.getElementById('crud-modal').classList.remove('hidden');
}

async function deleteSubQuestion(id) {
  if (!confirm('Xóa câu hỏi tàu ngầm này?')) return;
  try {
    await apiRequest(`/api/submarine/questions/${id}`, { method: 'DELETE' });
    showToast('Đã xóa câu hỏi.');
    await renderTeacherDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== 3. QUẢN LÝ CÔNG THỨC SI & STEM ====================
function renderTeacherSummariesManager(container) {
  const list = window.cachedSummaries;
  container.innerHTML = `
    <div class="flex justify-between items-center">
      <h4 class="text-sm font-extrabold text-amber-950">Danh sách Công thức SI (${list.length})</h4>
      <button onclick="openSummaryCrudModal()" class="px-3 py-1.5 rounded-xl bg-orange-500 text-white text-xs font-extrabold"><i class="fa-solid fa-plus mr-1"></i>Thêm công thức</button>
    </div>
    <div class="space-y-2">
      ${list.map(s => `
        <div class="p-3 rounded-xl bg-white border border-yellow-200 flex items-center justify-between text-xs">
          <div>
            <p class="font-extrabold text-amber-950">${escapeHtml(s.name)} — ${formatPhysicsHTML(s.formula)}</p>
            <p class="text-amber-800">Đơn vị: ${escapeHtml(s.unit)} • ${escapeHtml(s.si_conversion)}</p>
          </div>
          <div class="flex gap-1">
            <button onclick='openSummaryCrudModal(${JSON.stringify(s).replace(/'/g, "&#39;")})' class="p-1.5 rounded bg-amber-100 text-amber-900"><i class="fa-solid fa-pen"></i></button>
            <button onclick="deleteSummaryItem(${s.id})" class="p-1.5 rounded bg-rose-100 text-rose-700"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function openSummaryCrudModal(item = null) {
  const isEdit = !!item;
  document.getElementById('crud-modal-title').textContent = isEdit ? 'Sửa công thức SI' : 'Thêm công thức SI';
  document.getElementById('crud-modal-body').innerHTML = `
    <div><label class="block font-bold mb-1">Tên đại lượng</label><input id="f-s-name" value="${escapeHtml(item?.name || '')}" class="w-full rounded-xl border border-yellow-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Công thức</label><input id="f-s-formula" value="${escapeHtml(item?.formula || '')}" class="w-full rounded-xl border border-yellow-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Đơn vị chuẩn</label><input id="f-s-unit" value="${escapeHtml(item?.unit || '')}" class="w-full rounded-xl border border-yellow-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Giải thích</label><input id="f-s-desc" value="${escapeHtml(item?.description || '')}" class="w-full rounded-xl border border-yellow-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Quy đổi SI ghi nhớ</label><input id="f-s-si" value="${escapeHtml(item?.si_conversion || '')}" class="w-full rounded-xl border border-yellow-300 p-2" /></div>
  `;
  document.getElementById('crud-modal-save').onclick = async () => {
    const payload = {
      name: document.getElementById('f-s-name').value.trim(),
      formula: document.getElementById('f-s-formula').value.trim(),
      unit: document.getElementById('f-s-unit').value.trim(),
      description: document.getElementById('f-s-desc').value.trim(),
      si_conversion: document.getElementById('f-s-si').value.trim(),
    };
    try {
      if (isEdit) await apiRequest(`/api/summaries/${item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await apiRequest('/api/summaries', { method: 'POST', body: JSON.stringify(payload) });
      closeModal('crud-modal');
      await loadAllKnowledge();
      renderTeacherDashboard();
      showToast('Đã lưu công thức!');
    } catch (err) { showToast(err.message, 'error'); }
  };
  document.getElementById('crud-modal').classList.remove('hidden');
}

async function deleteSummaryItem(id) {
  if (!confirm('Xóa công thức này?')) return;
  await apiRequest(`/api/summaries/${id}`, { method: 'DELETE' });
  await loadAllKnowledge();
  renderTeacherDashboard();
}

function renderTeacherStemManager(container) {
  const list = window.cachedStem;
  container.innerHTML = `
    <div class="flex justify-between items-center">
      <h4 class="text-sm font-extrabold text-amber-950">Danh sách Dự án STEM (${list.length})</h4>
      <button onclick="openStemCrudModal()" class="px-3 py-1.5 rounded-xl bg-orange-500 text-white text-xs font-extrabold"><i class="fa-solid fa-plus mr-1"></i>Thêm dự án STEM</button>
    </div>
    <div class="space-y-2">
      ${list.map(st => `
        <div class="p-3 rounded-xl bg-white border border-orange-200 flex items-center justify-between text-xs">
          <div>
            <p class="font-extrabold text-amber-950">${escapeHtml(st.title)}</p>
            <p class="text-orange-800">${escapeHtml(st.topic)}</p>
          </div>
          <div class="flex gap-1">
            <button onclick='openStemCrudModal(${JSON.stringify(st).replace(/'/g, "&#39;")})' class="p-1.5 rounded bg-amber-100 text-amber-900"><i class="fa-solid fa-pen"></i></button>
            <button onclick="deleteStemItem(${st.id})" class="p-1.5 rounded bg-rose-100 text-rose-700"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function openStemCrudModal(item = null) {
  const isEdit = !!item;
  document.getElementById('crud-modal-title').textContent = isEdit ? 'Sửa dự án STEM' : 'Thêm dự án STEM';
  document.getElementById('crud-modal-body').innerHTML = `
    <div><label class="block font-bold mb-1">Tên dự án</label><input id="f-st-title" value="${escapeHtml(item?.title || '')}" class="w-full rounded-xl border border-orange-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Chủ đề</label><input id="f-st-topic" value="${escapeHtml(item?.topic || '')}" class="w-full rounded-xl border border-orange-300 p-2" /></div>
    <div><label class="block font-bold mb-1">Vật liệu</label><textarea id="f-st-mat" rows="2" class="w-full rounded-xl border border-orange-300 p-2">${escapeHtml(item?.materials || '')}</textarea></div>
    <div><label class="block font-bold mb-1">Các bước chế tạo</label><textarea id="f-st-steps" rows="3" class="w-full rounded-xl border border-orange-300 p-2">${escapeHtml(item?.steps || '')}</textarea></div>
    <div><label class="block font-bold mb-1">Link YouTube</label><input id="f-st-url" value="${escapeHtml(item?.video_url || '')}" class="w-full rounded-xl border border-orange-300 p-2" /></div>
  `;
  document.getElementById('crud-modal-save').onclick = async () => {
    const payload = {
      title: document.getElementById('f-st-title').value.trim(),
      topic: document.getElementById('f-st-topic').value.trim(),
      materials: document.getElementById('f-st-mat').value.trim(),
      steps: document.getElementById('f-st-steps').value.trim(),
      video_url: document.getElementById('f-st-url').value.trim(),
    };
    try {
      if (isEdit) await apiRequest(`/api/stem/${item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await apiRequest('/api/stem', { method: 'POST', body: JSON.stringify(payload) });
      closeModal('crud-modal');
      await loadAllKnowledge();
      renderTeacherDashboard();
      showToast('Đã lưu dự án STEM!');
    } catch (err) { showToast(err.message, 'error'); }
  };
  document.getElementById('crud-modal').classList.remove('hidden');
}

async function deleteStemItem(id) {
  if (!confirm('Xóa dự án STEM này?')) return;
  await apiRequest(`/api/stem/${id}`, { method: 'DELETE' });
  await loadAllKnowledge();
  renderTeacherDashboard();
}

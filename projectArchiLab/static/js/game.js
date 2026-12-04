// =========================================================================
// TAB 2: TRÒ CHƠI "GIẢI CỨU TÀU NGẦM" (THANH MÁU TỤT MƯỢT + BXH)
// =========================================================================

let subGame = {
  active: false,
  questions: [],
  currentIndex: 0,
  score: 0,
  streak: 0,
  maxCombo: 0,
  depth: 80,      // mét (0 = mặt thoáng an toàn, 100 = đáy vực nguy hiểm)
  health: 100.0,  // % thanh máu / oxy tụt mượt liên tục theo thời gian
  drainPerSec: 1.8,
  lastFrameTime: 0,
  rafId: null,
  lockedAnswer: false,
};

function stopSubmarineLoop() {
  subGame.active = false;
  if (subGame.rafId) {
    cancelAnimationFrame(subGame.rafId);
    subGame.rafId = null;
  }
}

async function startSubmarineGame() {
  stopSubmarineLoop();
  try {
    const res = await apiRequest('/api/submarine/play');
    if (!res.questions || !res.questions.length) {
      showToast('Chưa có câu hỏi nào cho Giải cứu tàu ngầm!', 'error');
      return;
    }

    subGame.questions = res.questions;
    subGame.currentIndex = 0;
    subGame.score = 0;
    subGame.streak = 0;
    subGame.maxCombo = 0;
    subGame.depth = 80;
    subGame.health = 100.0;
    subGame.active = true;
    subGame.lockedAnswer = false;
    subGame.lastFrameTime = performance.now();

    document.getElementById('sub-start-view').classList.add('hidden');
    document.getElementById('sub-end-view').classList.add('hidden');
    document.getElementById('sub-mission-panel').classList.remove('hidden');

    playSound('sonar');
    updateSubmarineHud();
    renderSubmarineQuestion();

    // Vòng lặp requestAnimationFrame: tụt thanh máu mượt liên tục (~60fps)
    subGame.rafId = requestAnimationFrame(submarineFrameTick);
  } catch (err) {
    showToast('Không thể khởi động trò chơi: ' + err.message, 'error');
  }
}

function submarineFrameTick(now) {
  if (!subGame.active) return;
  const dt = Math.min((now - subGame.lastFrameTime) / 1000, 0.2);
  subGame.lastFrameTime = now;

  // Tụt máu từ từ liên tục theo thời gian (mượt, không ngắt quãng)
  subGame.health = Math.max(0, subGame.health - subGame.drainPerSec * dt);
  updateHealthBarOnly();

  if (subGame.health <= 0) {
    endSubmarineGame(false, 'Thanh máu / dưỡng khí tàu ngầm đã cạn kiệt! Hãy thử lại để giải cứu thủy thủ đoàn.');
    return;
  }

  subGame.rafId = requestAnimationFrame(submarineFrameTick);
}

function updateHealthBarOnly() {
  const bar = document.getElementById('sub-health-bar');
  const txt = document.getElementById('sub-health-text');
  if (bar) {
    bar.style.width = `${subGame.health.toFixed(2)}%`;
    if (subGame.health < 30) {
      bar.className = 'h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400';
    } else if (subGame.health < 60) {
      bar.className = 'h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400';
    } else {
      bar.className = 'h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400';
    }
  }
  if (txt) txt.textContent = `${subGame.health.toFixed(1)}%`;
}

function updateSubmarineHud() {
  updateHealthBarOnly();
  document.getElementById('sub-depth-val').textContent = `${Math.round(subGame.depth)} m`;
  document.getElementById('sub-streak-val').textContent = String(subGame.streak);
  document.getElementById('sub-score-val').textContent = String(subGame.score);

  const press = Math.round(10000 * subGame.depth + 100000);
  const pBadge = document.getElementById('sub-press-badge');
  if (pBadge) pBadge.textContent = `Áp suất: ${press.toLocaleString('vi-VN')} Pa`;

  const vessel = document.getElementById('sub-vessel');
  if (vessel) {
    const pctY = 12 + (subGame.depth / 100) * 58;
    vessel.style.top = `${Math.min(72, Math.max(10, pctY))}%`;
  }
}

function renderSubmarineQuestion() {
  const total = subGame.questions.length;
  if (subGame.currentIndex >= total) {
    endSubmarineGame(true, 'Tuyệt vời! Em đã giải cứu tàu ngầm nổi lên mặt nước an toàn!');
    return;
  }

  subGame.lockedAnswer = false;
  const cur = subGame.questions[subGame.currentIndex];
  document.getElementById('sub-q-badge').textContent = `Nhiệm vụ ${subGame.currentIndex + 1} / ${total}`;
  document.getElementById('sub-q-title').innerHTML = formatPhysicsHTML(cur.question);

  const grid = document.getElementById('sub-options-grid');
  grid.innerHTML = cur.options.map((opt, idx) => `
    <button type="button" onclick="answerSubmarineQuestion(${idx})" class="sub-opt-btn text-left p-3 rounded-xl border border-cyan-500/40 bg-slate-800/85 hover:bg-cyan-900/60 text-slate-100 text-xs sm:text-sm font-bold transition flex items-start gap-2">
      <span class="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-xs font-black shrink-0">${String.fromCharCode(65 + idx)}</span>
      <span>${formatPhysicsHTML(opt)}</span>
    </button>
  `).join('');

  const fb = document.getElementById('sub-feedback');
  fb.className = 'hidden';
  fb.innerHTML = '';
}

function answerSubmarineQuestion(idx) {
  if (!subGame.active || subGame.lockedAnswer) return;
  subGame.lockedAnswer = true;
  document.querySelectorAll('.sub-opt-btn').forEach(b => (b.disabled = true));

  const cur = subGame.questions[subGame.currentIndex];
  const isCorrect = idx === cur.correct_index;
  const fb = document.getElementById('sub-feedback');

  const stepDepth = Math.max(12, Math.round(80 / Math.max(1, subGame.questions.length)));

  if (isCorrect) {
    playSound('correct');
    subGame.streak += 1;
    if (subGame.streak > subGame.maxCombo) subGame.maxCombo = subGame.streak;
    const bonus = 100 + (subGame.streak - 1) * 25;
    subGame.score += bonus;
    subGame.depth = Math.max(0, subGame.depth - stepDepth);
    subGame.health = Math.min(100, subGame.health + 12);

    fb.className = 'p-3 rounded-xl text-xs font-bold border bg-emerald-950/85 text-emerald-200 border-emerald-400 block';
    fb.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-400 mr-1"></i>Chính xác (+${bonus} điểm, +12% máu)! ${formatPhysicsHTML(cur.explanation)}`;
  } else {
    playSound('wrong');
    subGame.streak = 0;
    subGame.depth = Math.min(100, subGame.depth + 10);
    subGame.health = Math.max(0, subGame.health - 14);

    fb.className = 'p-3 rounded-xl text-xs font-bold border bg-rose-950/85 text-rose-200 border-rose-400 block';
    fb.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-rose-400 mr-1"></i>Chưa đúng (-14% máu)! Đáp án đúng: <strong>${formatPhysicsHTML(cur.options[cur.correct_index])}</strong>. ${formatPhysicsHTML(cur.explanation)}`;
  }

  updateSubmarineHud();

  if (subGame.health <= 0) {
    setTimeout(() => endSubmarineGame(false, 'Tàu ngầm hết máu trước khi lên mặt thoáng!'), 900);
    return;
  }
  if (subGame.depth >= 100) {
    setTimeout(() => endSubmarineGame(false, 'Tàu ngầm đã chạm đáy vực 100 m và vượt ngưỡng áp suất!'), 1100);
    return;
  }

  setTimeout(() => {
    if (!subGame.active) return;
    subGame.currentIndex += 1;
    renderSubmarineQuestion();
  }, 1500);
}

async function endSubmarineGame(won, msg) {
  stopSubmarineLoop();
  document.getElementById('sub-mission-panel').classList.add('hidden');
  const endView = document.getElementById('sub-end-view');
  endView.classList.remove('hidden');

  const icon = document.getElementById('sub-end-icon');
  const title = document.getElementById('sub-end-title');
  const desc = document.getElementById('sub-end-desc');

  // Cộng điểm thưởng theo lượng máu còn lại nếu thắng
  const finalScore = won ? subGame.score + Math.round(subGame.health * 2) : subGame.score;
  subGame.score = finalScore;
  updateSubmarineHud();

  if (won) {
    playSound('correct');
    icon.className = 'w-14 h-14 mx-auto rounded-full flex items-center justify-center text-2xl bg-emerald-500/20 text-emerald-400 border-2 border-emerald-400';
    icon.innerHTML = '<i class="fa-solid fa-trophy"></i>';
    title.textContent = 'GIẢI CỨU TÀU NGẦM THÀNH CÔNG!';
  } else {
    playSound('wrong');
    icon.className = 'w-14 h-14 mx-auto rounded-full flex items-center justify-center text-2xl bg-rose-500/20 text-rose-400 border-2 border-rose-400';
    icon.innerHTML = '<i class="fa-solid fa-radiation"></i>';
    title.textContent = 'NHIỆM VỤ THẤT BẠI';
  }

  let savedNote = 'Đăng nhập để lưu điểm lên Bảng xếp hạng!';
  try {
    const res = await apiRequest('/api/submarine/submit', {
      method: 'POST',
      body: JSON.stringify({
        score: finalScore,
        won,
        max_combo: subGame.maxCombo,
        remaining_health: subGame.health,
      }),
    });
    if (res.saved) {
      savedNote = 'Đã lưu điểm của bạn lên Bảng xếp hạng!';
      loadSubmarineLeaderboard();
    }
  } catch (_) {}

  desc.textContent = `${msg} Điểm đạt được: ${finalScore} (Combo tối đa: ${subGame.maxCombo}). ${savedNote}`;
}

async function loadSubmarineLeaderboard() {
  const boxes = [
    document.getElementById('submarine-leaderboard-list'),
    document.getElementById('home-submarine-leaderboard-list'),
  ].filter(Boolean);
  if (!boxes.length) return;
  try {
    const res = await apiRequest('/api/leaderboard/submarine');
    const list = res.leaderboard || [];
    const html = !list.length
      ? `<p class="text-xs text-slate-500 italic">Chưa có người chơi nào ghi danh.</p>`
      : list.map((row, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
          const isMe = window.currentUser && window.currentUser.id === row.id;
          return `
            <div class="flex items-center justify-between px-3 py-2.5 rounded-2xl border ${isMe ? 'bg-cyan-50 border-cyan-400' : 'bg-slate-50 border-slate-200'} text-xs">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-6 text-center font-black">${medal}</span>
                <div class="min-w-0">
                  <p class="font-extrabold text-slate-900 truncate">${escapeHtml(row.full_name)}</p>
                  <p class="text-[11px] text-slate-500">Thắng: ${row.wins}/${row.plays} • Combo: ${row.best_combo}</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-cyan-600 text-white font-black shrink-0">${row.best_score} đ</span>
            </div>
          `;
        }).join('');
    boxes.forEach(b => { b.innerHTML = html; });
  } catch (_) {
    boxes.forEach(b => { b.innerHTML = `<p class="text-xs text-rose-600">Không tải được bảng xếp hạng tàu ngầm.</p>`; });
  }
}
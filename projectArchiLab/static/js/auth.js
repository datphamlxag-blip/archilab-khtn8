// =========================================================================
// AUTHENTICATION STATE (HỌC SINH & GIÁO VIÊN)
// =========================================================================

window.currentUser = null;
let authModalMode = 'login';

async function initAuth() {
  const token = getAuthToken();
  if (token) {
    try {
      const res = await apiRequest('/api/auth/me');
      window.currentUser = res.user;
    } catch (_) {
      setAuthToken('');
      window.currentUser = null;
    }
  }
  renderAuthHeader();
}

function renderAuthHeader() {
  const bar = document.getElementById('auth-header-bar');
  const teacherTabBtn = document.getElementById('tab-btn-teacher');
  if (!bar) return;

  if (!window.currentUser) {
    if (teacherTabBtn) teacherTabBtn.classList.add('hidden');
    bar.innerHTML = `
      <button onclick="openAuthModal('login')" class="px-3.5 py-2 rounded-xl bg-yellow-300 hover:bg-yellow-400 text-amber-950 font-extrabold text-xs shadow-xs transition">
        <i class="fa-solid fa-right-to-bracket mr-1"></i>Đăng nhập
      </button>
      <button onclick="openAuthModal('register')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-yellow-50 text-amber-950 border border-yellow-300 font-bold text-xs transition">
        <i class="fa-solid fa-user-plus mr-1"></i>Đăng ký
      </button>
    `;
  } else {
    const u = window.currentUser;
    const isTeacher = u.role === 'teacher';
    if (teacherTabBtn) teacherTabBtn.classList.toggle('hidden', !isTeacher);

    bar.innerHTML = `
      ${!isTeacher ? `
        <div class="px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold flex items-center gap-1.5">
          <i class="fa-solid fa-coins text-amber-600"></i>
          <span id="header-user-coins">${u.coins}</span> xu
        </div>
      ` : `
        <span class="px-2.5 py-1.5 rounded-xl bg-orange-100 border border-orange-300 text-orange-900 text-xs font-extrabold">
          <i class="fa-solid fa-chalkboard-user mr-1"></i>Giáo viên
        </span>
      `}
      <div class="px-3 py-1.5 rounded-xl bg-white border border-yellow-200 text-xs font-bold text-amber-950">
        ${escapeHtml(u.full_name)}
      </div>
      <button onclick="handleLogout()" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition" title="Đăng xuất">
        <i class="fa-solid fa-right-from-bracket"></i>
      </button>
    `;
  }
}

function openAuthModal(mode = 'login') {
  setAuthModalMode(mode);
  document.getElementById('auth-error').classList.add('hidden');
  document.getElementById('auth-modal').classList.remove('hidden');
}

function setAuthModalMode(mode) {
  authModalMode = mode;
  const isReg = mode === 'register';
  document.getElementById('auth-modal-title').textContent = isReg ? 'Đăng ký tài khoản mới' : 'Đăng nhập tài khoản';
  document.getElementById('auth-submit-btn').textContent = isReg ? 'Tạo tài khoản' : 'Đăng nhập';
  document.getElementById('auth-fullname-wrap').classList.toggle('hidden', !isReg);

  document.getElementById('auth-tab-login').className = !isReg
    ? 'py-1.5 rounded-lg text-xs font-extrabold bg-white text-amber-950 shadow-xs'
    : 'py-1.5 rounded-lg text-xs font-bold text-amber-800';
  document.getElementById('auth-tab-register').className = isReg
    ? 'py-1.5 rounded-lg text-xs font-extrabold bg-white text-amber-950 shadow-xs'
    : 'py-1.5 rounded-lg text-xs font-bold text-amber-800';
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const errEl = document.getElementById('auth-error');
  errEl.classList.add('hidden');

  const username = document.getElementById('auth-username').value.trim();
  const password = document.getElementById('auth-password').value;

  try {
    let res;
    if (authModalMode === 'register') {
      const full_name = document.getElementById('auth-fullname').value.trim() || username;
      res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, password, full_name }),
      });
      showToast(`Đăng ký thành công! Chào mừng ${res.user.full_name}.`);
    } else {
      res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      showToast(`Xin chào ${res.user.full_name}!`);
    }

    setAuthToken(res.token);
    window.currentUser = res.user;
    closeModal('auth-modal');
    renderAuthHeader();
    if (typeof loadCoinLeaderboard === 'function') loadCoinLeaderboard();
    if (res.user.role === 'teacher' && typeof renderTeacherDashboard === 'function') {
      renderTeacherDashboard();
    }
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
}

async function handleLogout() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch (_) {}
  setAuthToken('');
  window.currentUser = null;
  renderAuthHeader();
  if (window.currentMainTab === 'teacher') {
    switchMainTab('knowledge');
  }
  showToast('Đã đăng xuất tài khoản.');
}
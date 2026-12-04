// =========================================================================
// API HELPER, FORMATTING, TOAST & SOUND UTILITIES
// =========================================================================

const TOKEN_STORAGE_KEY = 'physilab_auth_token';

function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

function setAuthToken(token) {
  if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function apiRequest(path, options = {}) {
  const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const resp = await fetch(path, { ...options, headers });
  let data = null;
  try {
    data = await resp.json();
  } catch (_) {
    data = {};
  }
  if (!resp.ok) {
    throw new Error(data?.detail || `Lỗi máy chủ (${resp.status})`);
  }
  return data;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPhysicsHTML(text) {
  if (!text) return '';
  let t = escapeHtml(text);
  t = t.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '<span class="math-frac"><span>$1</span><span>$2</span></span>');
  t = t.replace(/·/g, '&middot;');
  t = t.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  t = t.replace(/\^([0-9\-\+]+)/g, '<sup>$1</sup>');
  t = t.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  t = t.replace(/_([a-zA-Z0-9]+)/g, '<sub>$1</sub>');
  t = t.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\n/g, '<br/>');
  return t;
}

function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toast-msg');
  const toastIcon = document.getElementById('toast-icon');
  if (!toast || !toastMsg) return;
  toastMsg.textContent = msg;
  toastIcon.className = type === 'error'
    ? 'fa-solid fa-triangle-exclamation text-rose-400'
    : 'fa-solid fa-circle-check text-yellow-300';
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3400);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function toggleAccordion(panelId) {
  const panel = document.getElementById(panelId);
  const chev = document.getElementById(`chev-${panelId}`);
  if (!panel) return;
  const isHidden = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !isHidden);
  if (chev) {
    chev.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
  }
}

// Web Audio API Sound Effects
let __audioCtx = null;
function playSound(type) {
  try {
    if (!__audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) __audioCtx = new AC();
    }
    if (!__audioCtx) return;
    if (__audioCtx.state === 'suspended') __audioCtx.resume();
    const osc = __audioCtx.createOscillator();
    const gain = __audioCtx.createGain();
    osc.connect(gain);
    gain.connect(__audioCtx.destination);
    const now = __audioCtx.currentTime;
    if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.1);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (type === 'wrong') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(160, now + 0.12);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (type === 'sonar') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  } catch (_) {}
}

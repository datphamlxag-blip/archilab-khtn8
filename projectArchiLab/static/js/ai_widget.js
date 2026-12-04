// =========================================================================
// FLOATING AI TUTOR WIDGET (GÓC DƯỚI BÊN PHẢI, HIỆN TRÊN MỌI TAB)
// =========================================================================

let floatingAiHistory = [];
let floatingAiContext = { tab: 'Trang chủ' };
let floatingAiBusy = false;

function initFloatingAi() {
  resetFloatingAiChat();
}

function toggleFloatingAi() {
  const drawer = document.getElementById('ai-drawer');
  if (!drawer) return;
  drawer.classList.toggle('hidden');
  if (!drawer.classList.contains('hidden')) {
    setTimeout(() => document.getElementById('ai-input')?.focus(), 80);
  }
}

function updateFloatingAiContext(partialCtx) {
  floatingAiContext = Object.assign({}, floatingAiContext, partialCtx || {});
  const badge = document.getElementById('ai-context-badge');
  if (badge) {
    const label = floatingAiContext.lesson_title || floatingAiContext.sim_mode || floatingAiContext.tab || 'Tổng quát';
    badge.textContent = `Ngữ cảnh: ${label.slice(0, 34)}`;
  }
}

function openFloatingAiWithPrompt(promptText) {
  const drawer = document.getElementById('ai-drawer');
  if (drawer && drawer.classList.contains('hidden')) {
    drawer.classList.remove('hidden');
  }
  const input = document.getElementById('ai-input');
  if (input) {
    input.value = promptText;
    sendFloatingAiMessage();
  }
}

function resetFloatingAiChat() {
  floatingAiHistory = [];
  const box = document.getElementById('ai-messages');
  if (!box) return;
  box.innerHTML = '';
  const welcome = 'Chào em! Thầy là **Gia sư AI** luôn đồng hành ở góc màn hình. Em có thể hỏi về lý thuyết, đổi đơn vị SI, bài tập hay tàu ngầm STEM bất cứ lúc nào!';
  floatingAiHistory.push({ role: 'assistant', content: welcome });
  appendFloatingAiBubble('assistant', welcome);
}

function renderKatexSafe(el) {
  if (!el || typeof renderMathInElement !== 'function') return;
  try {
    renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
      ],
      throwOnError: false,
    });
  } catch (_) {}
}

function appendFloatingAiBubble(role, text, meta = '') {
  const box = document.getElementById('ai-messages');
  if (!box) return;
  const row = document.createElement('div');
  row.className = role === 'user' ? 'flex justify-end' : 'flex justify-start';

  const bubble = document.createElement('div');
  bubble.className = role === 'user'
    ? 'bg-blue-600 text-white px-3.5 py-2.5 rounded-2xl rounded-tr-sm max-w-[85%] leading-relaxed shadow-xs'
    : 'bg-white border border-slate-200 text-slate-800 px-3.5 py-2.5 rounded-2xl rounded-tl-sm max-w-[90%] leading-relaxed shadow-2xs';

  let safe = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
  if (meta) {
    safe += `<div class="mt-1.5 text-[10px] text-slate-400 font-semibold">${escapeHtml(meta)}</div>`;
  }
  bubble.innerHTML = safe;
  row.appendChild(bubble);
  box.appendChild(row);
  renderKatexSafe(bubble);
  box.scrollTop = box.scrollHeight;
}

function showFloatingAiTyping() {
  const box = document.getElementById('ai-messages');
  if (!box) return;
  const el = document.createElement('div');
  el.id = 'ai-typing-row';
  el.className = 'flex justify-start';
  el.innerHTML = `
    <div class="bg-white border border-slate-200 px-3.5 py-2.5 rounded-2xl flex items-center gap-1">
      <span class="typing-dot w-1.5 h-1.5 rounded-full bg-blue-500"></span>
      <span class="typing-dot w-1.5 h-1.5 rounded-full bg-blue-500"></span>
      <span class="typing-dot w-1.5 h-1.5 rounded-full bg-blue-500"></span>
    </div>
  `;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

async function sendFloatingAiMessage(event) {
  if (event) event.preventDefault();
  if (floatingAiBusy) return;
  const input = document.getElementById('ai-input');
  const msg = (input?.value || '').trim();
  if (!msg) return;

  input.value = '';
  floatingAiBusy = true;
  appendFloatingAiBubble('user', msg);
  showFloatingAiTyping();

  try {
    const res = await apiRequest('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        message: msg,
        history: floatingAiHistory,
        context: floatingAiContext,
      }),
    });
    document.getElementById('ai-typing-row')?.remove();
    floatingAiHistory.push({ role: 'user', content: msg });
    floatingAiHistory.push({ role: 'assistant', content: res.reply });
    const meta = res.provider && res.model ? `${res.provider} • ${res.model}` : '';
    appendFloatingAiBubble('assistant', res.reply, meta);
  } catch (err) {
    document.getElementById('ai-typing-row')?.remove();
    appendFloatingAiBubble('assistant', 'Xin lỗi, Gia sư AI gặp trục trặc kết nối: ' + err.message);
  } finally {
    floatingAiBusy = false;
  }
}

// =========================================================================
// MAIN BOOTSTRAP & TAB NAVIGATION
// =========================================================================

window.currentMainTab = 'knowledge';

function switchMainTab(tabId) {
  window.currentMainTab = tabId;
  ['knowledge', 'games', 'lab', 'teacher'].forEach(t => {
    const sec = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (sec) sec.classList.toggle('hidden', t !== tabId);
    if (btn) {
      if (t === tabId) {
        btn.className = 'tab-nav-btn flex-1 sm:flex-none whitespace-nowrap px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 bg-yellow-300 text-amber-950 border border-amber-400 shadow-sm';
      } else {
        btn.className = 'tab-nav-btn flex-1 sm:flex-none whitespace-nowrap px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2 bg-yellow-50 text-amber-900 border border-yellow-200 hover:bg-yellow-100';
      }
    }
  });

  if (tabId !== 'games' && typeof stopSubmarineLoop === 'function') {
    stopSubmarineLoop();
  }

  if (tabId === 'knowledge') {
    loadAllKnowledge();
    loadCoinLeaderboard();
    updateFloatingAiContext({ tab: 'Trang chủ & Kiến thức' });
  } else if (tabId === 'games') {
    loadSubmarineLeaderboard();
    updateFloatingAiContext({ tab: 'Trò chơi Giải cứu tàu ngầm' });
  } else if (tabId === 'lab') {
    initLabTab();
    updateFloatingAiContext({ tab: 'Phòng thí nghiệm PhET' });
  } else if (tabId === 'teacher') {
    renderTeacherDashboard();
    updateFloatingAiContext({ tab: 'Quản trị Giáo viên' });
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  await initAuth();
  initFloatingAi();
  await loadAllKnowledge();
  await loadCoinLeaderboard();
  await loadSubmarineLeaderboard();
});

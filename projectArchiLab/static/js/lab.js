// =========================================================================
// TAB 3: PHÒNG THÍ NGHIỆM PHET & LAB 2D (VẬT TRÊN MẶT ĐẤT LÚN SÂU MƯỢT 60FPS)
// =========================================================================

let simState = {
  mode: 'density',     // density | liquid | archimedes | solid
  engine: 'phet',      // phet | canvas
  // Solid pressure (p = F / S)
  m_kg: 5,             // 1 -> 50 kg
  s_cm2: 200,          // 40 -> 600 cm²
  isRotated: false,
  // Density (D = m / V)
  m_g: 540,
  v_cm3: 200,
  // Liquid pressure (p = d * h)
  h_m: 2.5,
  liquidType: 'water', // water (10000) | oil (8000) | mercury (136000)
  // Archimedes (FA = d * V)
  arch_v_cm3: 500,
};

// Trạng thái nội suy mượt (spring-damper 60fps) cho Lab 2D
let animState = {
  rafId: null,
  lastTime: 0,
  // Solid pressure smooth physics
  sinkPx: 8,
  sinkVel: 0,
  blockW: 110,
  blockH: 56,
  arrowLen: 36,
  // Density / Liquid / Archimedes smooth visuals
  waterRipple: 0,
  sensorY: 100,
  objY: 130,
};

// Hạt sỏi / kết cấu đất cố định (không nhấp nháy theo frame)
const SOIL_SPECKLES = Array.from({ length: 42 }, (_, i) => ({
  rx: ((i * 73 + 19) % 97) / 97,
  ry: ((i * 41 + 11) % 89) / 89,
  r: 1.4 + (i % 3) * 0.9,
  dark: i % 2 === 0,
}));

const PHET_URLS = {
  density: 'https://phet.colorado.edu/sims/html/density/latest/density_vi.html',
  liquid: 'https://phet.colorado.edu/sims/html/under-pressure/latest/under-pressure_vi.html',
  archimedes: 'https://phet.colorado.edu/sims/html/buoyancy/latest/buoyancy_vi.html',
};

function stopLabAnimation() {
  if (animState.rafId) {
    cancelAnimationFrame(animState.rafId);
    animState.rafId = null;
  }
}

function startLabAnimation() {
  if (animState.rafId) return;
  animState.lastTime = performance.now();
  animState.rafId = requestAnimationFrame(labAnimationTick);
}

function initLabTab() {
  const iframe = document.getElementById('phet-iframe');
  const loader = document.getElementById('phet-loader');
  if (iframe && loader && !iframe.dataset.bound) {
    iframe.dataset.bound = '1';
    iframe.addEventListener('load', () => loader.classList.add('hidden'));
  }
  if (!window.__labResizeBound) {
    window.__labResizeBound = true;
    window.addEventListener('resize', () => {
      if (simState.engine === 'canvas') syncCanvasSize();
    });
  }
  setSimMode(simState.mode);
}

function setSimMode(mode) {
  simState.mode = mode;
  ['density', 'liquid', 'archimedes', 'solid'].forEach(m => {
    const btn = document.getElementById(`sim-tab-${m}`);
    if (!btn) return;
    btn.className = m === mode
      ? 'sim-mode-btn px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-yellow-300 text-amber-950 border border-amber-400 shadow-xs'
      : 'sim-mode-btn px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-yellow-50 text-amber-900 border border-yellow-200 hover:bg-yellow-100';
  });

  if (mode === 'solid') {
    setSimEngine('canvas');
  } else {
    setSimEngine('phet');
  }

  if (typeof updateFloatingAiContext === 'function') {
    updateFloatingAiContext({ tab: 'Mô phỏng PhET / Lab 2D', sim_mode: mode });
  }
}

function setSimEngine(eng) {
  simState.engine = eng;
  const phetWrap = document.getElementById('phet-wrapper');
  const canvasWrap = document.getElementById('canvas-wrapper');
  const controls = document.getElementById('sim-controls');
  const badge = document.getElementById('sim-engine-badge');
  const btnPhet = document.getElementById('btn-engine-phet');
  const btnCanvas = document.getElementById('btn-engine-canvas');

  if (eng === 'phet' && simState.mode !== 'solid') {
    stopLabAnimation();
    phetWrap.classList.remove('hidden');
    canvasWrap.classList.add('hidden');
    controls.classList.add('hidden');
    if (badge) badge.textContent = 'PhET Colorado HTML5';
    if (btnPhet) btnPhet.className = 'px-2.5 py-1 rounded-md font-extrabold text-[11px] bg-yellow-300 text-amber-950';
    if (btnCanvas) btnCanvas.className = 'px-2.5 py-1 rounded-md font-bold text-[11px] text-amber-800';
    const loader = document.getElementById('phet-loader');
    const iframe = document.getElementById('phet-iframe');
    if (loader) loader.classList.remove('hidden');
    if (iframe) iframe.src = PHET_URLS[simState.mode];
  } else {
    phetWrap.classList.add('hidden');
    canvasWrap.classList.remove('hidden');
    controls.classList.remove('hidden');
    if (badge) badge.textContent = 'Lab 2D (Tương tác mượt 60fps)';
    if (btnCanvas) btnCanvas.className = 'px-2.5 py-1 rounded-md font-extrabold text-[11px] bg-yellow-300 text-amber-950';
    if (btnPhet) btnPhet.className = 'px-2.5 py-1 rounded-md font-bold text-[11px] text-amber-800';
    buildLabControls();
    syncCanvasSize();
    startLabAnimation();
  }
}

function syncCanvasSize() {
  const canvas = document.getElementById('sim-canvas');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

// =========================================================================
// CONTROLS (CHỈ DỰNG DOM 1 LẦN, KHÔNG HỦY SLIDER KHI ĐANG KÉO → SIÊU MƯỢT)
// =========================================================================
function buildLabControls() {
  const box = document.getElementById('sim-controls');
  if (!box) return;

  if (simState.mode === 'solid') {
    box.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between items-center font-bold text-amber-950">
            <span>Khối lượng vật (m): <strong id="lbl-solid-m" class="text-amber-700">${simState.m_kg} kg</strong></span>
            <span class="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 font-extrabold">F = <span id="lbl-solid-f">${simState.m_kg * 10}</span> N</span>
          </div>
          <input id="rng-solid-m" type="range" min="1" max="50" step="0.5" value="${simState.m_kg}"
            oninput="onSolidSliderChange('m_kg', this.value)"
            class="w-full accent-amber-600 cursor-pointer">
          <div class="flex justify-between text-[10px] text-amber-700/80 font-semibold">
            <span>1 kg (nhẹ)</span><span>25 kg</span><span>50 kg (rất nặng)</span>
          </div>
        </div>

        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between items-center font-bold text-amber-950">
            <span>Diện tích tiếp xúc mặt đất (S): <strong id="lbl-solid-s" class="text-amber-700">${simState.s_cm2} cm²</strong></span>
            <span class="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-800 font-extrabold"><span id="lbl-solid-sm2">${(simState.s_cm2 / 10000).toFixed(4)}</span> m²</span>
          </div>
          <input id="rng-solid-s" type="range" min="40" max="600" step="10" value="${simState.s_cm2}"
            oninput="onSolidSliderChange('s_cm2', this.value)"
            class="w-full accent-amber-600 cursor-pointer">
          <div class="flex justify-between text-[10px] text-amber-700/80 font-semibold">
            <span>40 cm² (nhọn/hẹp)</span><span>300 cm²</span><span>600 cm² (rộng)</span>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 bg-amber-100/70 px-3.5 py-2.5 rounded-xl border border-amber-300">
        <div class="flex flex-wrap items-center gap-3 text-xs font-extrabold text-amber-950">
          <span>Áp suất lên đất: <strong id="lbl-solid-p" class="text-rose-700 text-sm">0 Pa</strong></span>
          <span>Độ lún xuống đất: <strong id="lbl-solid-sink" class="text-emerald-800">0.0 mm</strong></span>
        </div>
        <button type="button" id="btn-solid-rotate" onclick="toggleSolidRotate()"
          class="px-3 py-1.5 rounded-lg bg-yellow-300 hover:bg-yellow-400 text-amber-950 font-extrabold text-xs border border-amber-400 shadow-xs transition">
          <i class="fa-solid fa-rotate mr-1"></i>${simState.isRotated ? 'Đặt nằm ngang (S = 240 cm²)' : 'Đặt thẳng đứng (S = 80 cm²)'}
        </button>
      </div>
    `;
    updateSolidLabelsOnly();
  } else if (simState.mode === 'density') {
    box.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between font-bold text-amber-950">
            <span>Khối lượng m: <strong id="lbl-den-m">${simState.m_g} g</strong></span>
            <span class="text-amber-700"><span id="lbl-den-mkg">${(simState.m_g / 1000).toFixed(3)}</span> kg</span>
          </div>
          <input type="range" min="100" max="2000" step="20" value="${simState.m_g}"
            oninput="simState.m_g=Number(this.value); updateDensityLabelsOnly();"
            class="w-full accent-amber-500 cursor-pointer">
        </div>
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between font-bold text-amber-950">
            <span>Thể tích V: <strong id="lbl-den-v">${simState.v_cm3} cm³</strong></span>
            <span class="text-amber-700"><span id="lbl-den-vm3">${(simState.v_cm3 / 1000000).toFixed(6)}</span> m³</span>
          </div>
          <input type="range" min="50" max="1000" step="10" value="${simState.v_cm3}"
            oninput="simState.v_cm3=Number(this.value); updateDensityLabelsOnly();"
            class="w-full accent-amber-500 cursor-pointer">
        </div>
      </div>
      <div class="px-3.5 py-2 rounded-xl bg-amber-100/70 border border-amber-300 text-xs font-extrabold text-amber-950">
        Khối lượng riêng D = m / V = <span id="lbl-den-res" class="text-rose-700 text-sm"></span> kg/m³
      </div>
    `;
    updateDensityLabelsOnly();
  } else if (simState.mode === 'liquid') {
    box.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between font-bold text-amber-950">
            <span>Độ sâu h (từ mặt thoáng): <strong id="lbl-liq-h">${simState.h_m} m</strong></span>
          </div>
          <input type="range" min="0.5" max="10" step="0.1" value="${simState.h_m}"
            oninput="simState.h_m=Number(this.value); updateLiquidLabelsOnly();"
            class="w-full accent-sky-500 cursor-pointer">
        </div>
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <label class="block font-bold text-amber-950">Chất lỏng (d):</label>
          <select onchange="simState.liquidType=this.value; updateLiquidLabelsOnly();" class="w-full rounded-lg border border-yellow-300 p-1.5 font-bold text-amber-950 bg-yellow-50/40">
            <option value="water" ${simState.liquidType === 'water' ? 'selected' : ''}>Nước (d = 10 000 N/m³)</option>
            <option value="oil" ${simState.liquidType === 'oil' ? 'selected' : ''}>Dầu (d = 8 000 N/m³)</option>
            <option value="mercury" ${simState.liquidType === 'mercury' ? 'selected' : ''}>Thủy ngân (d = 136 000 N/m³)</option>
          </select>
        </div>
      </div>
      <div class="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-extrabold text-sky-950">
        Áp suất chất lỏng p = d · h = <span id="lbl-liq-res" class="text-sky-700 text-sm"></span> Pa
      </div>
    `;
    updateLiquidLabelsOnly();
  } else {
    box.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <div class="flex justify-between font-bold text-amber-950">
            <span>Thể tích phần chìm V: <strong id="lbl-arch-v">${simState.arch_v_cm3} cm³</strong></span>
            <span class="text-amber-700"><span id="lbl-arch-vm3">${(simState.arch_v_cm3 / 1000000).toFixed(6)}</span> m³</span>
          </div>
          <input type="range" min="100" max="2000" step="50" value="${simState.arch_v_cm3}"
            oninput="simState.arch_v_cm3=Number(this.value); updateArchLabelsOnly();"
            class="w-full accent-emerald-500 cursor-pointer">
        </div>
        <div class="bg-white p-3 rounded-xl border border-yellow-200 space-y-1.5">
          <label class="block font-bold text-amber-950">Chất lỏng:</label>
          <select onchange="simState.liquidType=this.value; updateArchLabelsOnly();" class="w-full rounded-lg border border-yellow-300 p-1.5 font-bold text-amber-950 bg-yellow-50/40">
            <option value="water" ${simState.liquidType === 'water' ? 'selected' : ''}>Nước (d = 10 000 N/m³)</option>
            <option value="oil" ${simState.liquidType === 'oil' ? 'selected' : ''}>Dầu (d = 8 000 N/m³)</option>
          </select>
        </div>
      </div>
      <div class="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-950">
        Lực đẩy Archimedes F<sub>A</sub> = d · V = <span id="lbl-arch-res" class="text-emerald-700 text-sm"></span> N
      </div>
    `;
    updateArchLabelsOnly();
  }
}

function onSolidSliderChange(key, val) {
  simState[key] = Number(val);
  if (key === 's_cm2') {
    simState.isRotated = simState.s_cm2 <= 100;
    const btn = document.getElementById('btn-solid-rotate');
    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-rotate mr-1"></i>${simState.isRotated ? 'Đặt nằm ngang (S = 240 cm²)' : 'Đặt thẳng đứng (S = 80 cm²)'}`;
    }
  }
  updateSolidLabelsOnly();
}

function toggleSolidRotate() {
  simState.isRotated = !simState.isRotated;
  simState.s_cm2 = simState.isRotated ? 80 : 240;
  const rngS = document.getElementById('rng-solid-s');
  if (rngS) rngS.value = simState.s_cm2;
  const btn = document.getElementById('btn-solid-rotate');
  if (btn) {
    btn.innerHTML = `<i class="fa-solid fa-rotate mr-1"></i>${simState.isRotated ? 'Đặt nằm ngang (S = 240 cm²)' : 'Đặt thẳng đứng (S = 80 cm²)'}`;
  }
  updateSolidLabelsOnly();
}

function computeSolidPhysics() {
  const F = simState.m_kg * 10;
  const S_m2 = simState.s_cm2 / 10000;
  const p = F / S_m2; // Pa
  // Áp suất càng lớn -> vật lún càng sâu vào nền đất mềm (tối đa 75 mm / ~92 px)
  const norm = Math.min(1, Math.pow(p / 32000, 0.56));
  const sinkMm = norm * 75;
  const sinkPx = 2 + norm * 90;
  return { F, S_m2, p, sinkMm, sinkPx };
}

function updateSolidLabelsOnly() {
  const { F, S_m2, p, sinkMm } = computeSolidPhysics();
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('lbl-solid-m', `${simState.m_kg} kg`);
  setTxt('lbl-solid-f', `${F.toFixed(0)}`);
  setTxt('lbl-solid-s', `${simState.s_cm2} cm²`);
  setTxt('lbl-solid-sm2', S_m2.toFixed(4));
  setTxt('lbl-solid-p', `${Math.round(p).toLocaleString('vi-VN')} Pa`);
  setTxt('lbl-solid-sink', `${sinkMm.toFixed(1)} mm`);
}

function updateDensityLabelsOnly() {
  const D = (simState.m_g / 1000) / (simState.v_cm3 / 1000000);
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('lbl-den-m', `${simState.m_g} g`);
  setTxt('lbl-den-mkg', (simState.m_g / 1000).toFixed(3));
  setTxt('lbl-den-v', `${simState.v_cm3} cm³`);
  setTxt('lbl-den-vm3', (simState.v_cm3 / 1000000).toFixed(6));
  setTxt('lbl-den-res', Math.round(D).toLocaleString('vi-VN'));
}

function updateLiquidLabelsOnly() {
  const d = simState.liquidType === 'water' ? 10000 : simState.liquidType === 'oil' ? 8000 : 136000;
  const p = d * simState.h_m;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('lbl-liq-h', `${simState.h_m.toFixed(1)} m`);
  setTxt('lbl-liq-res', Math.round(p).toLocaleString('vi-VN'));
}

function updateArchLabelsOnly() {
  const d = simState.liquidType === 'water' ? 10000 : 8000;
  const fa = d * (simState.arch_v_cm3 / 1000000);
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('lbl-arch-v', `${simState.arch_v_cm3} cm³`);
  setTxt('lbl-arch-vm3', (simState.arch_v_cm3 / 1000000).toFixed(6));
  setTxt('lbl-arch-res', fa.toFixed(2));
}

// =========================================================================
// 60FPS ANIMATION LOOP & SMOOTH CANVAS RENDERERS
// =========================================================================
function labAnimationTick(now) {
  if (simState.engine !== 'canvas') {
    stopLabAnimation();
    return;
  }
  const dt = Math.min((now - animState.lastTime) / 1000, 0.05);
  animState.lastTime = now;
  animState.waterRipple += dt * 2.5;

  syncCanvasSize();
  const canvas = document.getElementById('sim-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (simState.mode === 'solid') {
      drawSolidOnGroundSmooth(ctx, w, h, dt);
    } else if (simState.mode === 'density') {
      drawDensitySmooth(ctx, w, h, dt);
    } else if (simState.mode === 'liquid') {
      drawLiquidPressureSmooth(ctx, w, h, dt);
    } else {
      drawArchimedesSmooth(ctx, w, h, dt);
    }
    ctx.restore();
  }

  animState.rafId = requestAnimationFrame(labAnimationTick);
}

// ---------- 1. VẬT ĐẶT TRÊN MẶT ĐẤT: CÀNG NẶNG / DIỆN TÍCH CÀNG NHỎ -> LÚN SÂU XUỐNG ĐẤT ----------
function drawSolidOnGroundSmooth(ctx, w, h, dt) {
  const { F, S_m2, p, sinkMm, sinkPx } = computeSolidPhysics();

  // Kích thước khối vật thay đổi mượt theo S và m
  const targetW = Math.min(200, Math.max(44, 34 + simState.s_cm2 * 0.27));
  const targetH = Math.min(102, Math.max(46, 44 + simState.m_kg * 1.1));
  const targetArrow = Math.min(68, 24 + simState.m_kg * 0.85);

  // Vật lý giảm chấn mềm (overdamped / smooth weighty sink) cho cảm giác lún đất thật & cực mượt
  const stiffness = 85;
  const damping = 17.5;
  const accel = (sinkPx - animState.sinkPx) * stiffness - animState.sinkVel * damping;
  animState.sinkVel += accel * dt;
  animState.sinkPx += animState.sinkVel * dt;

  const lerp = 1 - Math.exp(-10 * dt);
  animState.blockW += (targetW - animState.blockW) * lerp;
  animState.blockH += (targetH - animState.blockH) * lerp;
  animState.arrowLen += (targetArrow - animState.arrowLen) * lerp;

  const groundY = h * 0.56;
  const cx = w / 2;
  const bw = animState.blockW;
  const bh = animState.blockH;
  const bx = cx - bw / 2;
  const currentSink = Math.max(0, Math.min(h - groundY - 20, animState.sinkPx));
  const blockBottomY = groundY + currentSink;
  const blockTopY = blockBottomY - bh;

  // 1) Bầu trời dịu mắt
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, '#dbeafe');
  skyGrad.addColorStop(1, '#f0f9ff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, groundY + 12);

  // Mây nhẹ trên trời
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(85, 42, 18, 0, Math.PI * 2);
  ctx.arc(105, 38, 22, 0, Math.PI * 2);
  ctx.arc(128, 43, 16, 0, Math.PI * 2);
  ctx.fill();

  // 2) Đường mốc mặt đất ban đầu (0 mm)
  ctx.save();
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(12, groundY);
  ctx.lineTo(w - 12, groundY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#334155';
  ctx.font = '700 10.5px Inter';
  ctx.textAlign = 'left';
  ctx.fillText('Mặt đất ban đầu (0 mm)', 14, groundY - 7);
  ctx.restore();

  // 3) Khối đất nền biến dạng: lõm sâu dưới vật + trồi gờ đất nhẹ hai bên mép khi lún sâu
  const shoulder = 42;
  const moundH = Math.min(10, currentSink * 0.14); // đất bị ép trồi nhẹ 2 bên mép
  const leftFar = Math.max(0, bx - shoulder - 28);
  const leftRim = Math.max(0, bx - 10);
  const rightRim = Math.min(w, bx + bw + 10);
  const rightFar = Math.min(w, bx + bw + shoulder + 28);

  function traceGroundSurfacePath(yOffset) {
    const gy = groundY + yOffset;
    const by = blockBottomY + yOffset;
    ctx.moveTo(0, gy);
    ctx.lineTo(leftFar, gy);
    // Gò đất nhỏ trồi lên bên trái rồi dốc xuống hố lún
    ctx.bezierCurveTo(
      leftFar + 22, gy,
      leftRim - 12, gy - moundH,
      leftRim, gy - moundH * 0.7
    );
    ctx.bezierCurveTo(
      bx - 3, gy,
      bx - 2, by,
      bx, by
    );
    ctx.lineTo(bx + bw, by);
    // Thành hố bên phải đi lên gò đất nhỏ rồi phẳng lại
    ctx.bezierCurveTo(
      bx + bw + 2, by,
      bx + bw + 3, gy,
      rightRim, gy - moundH * 0.7
    );
    ctx.bezierCurveTo(
      rightRim + 12, gy - moundH,
      rightFar - 22, gy,
      rightFar, gy
    );
    ctx.lineTo(w, gy);
  }

  // Lớp đất nâu (mặt cắt địa chất)
  ctx.save();
  ctx.beginPath();
  traceGroundSurfacePath(0);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();

  const soilGrad = ctx.createLinearGradient(0, groundY, 0, h);
  soilGrad.addColorStop(0, '#a16207');
  soilGrad.addColorStop(0.28, '#854d0e');
  soilGrad.addColorStop(0.7, '#713f12');
  soilGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = soilGrad;
  ctx.fill();

  // Clip bên trong nền đất để vẽ tầng đất nén & hạt sỏi
  ctx.clip();

  // Các đường tầng đất bị ép xẹp xuống ngay dưới đáy vật
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.16)';
  ctx.lineWidth = 1.4;
  for (let r = 1; r <= 3; r++) {
    const frac = r / 4;
    const ySide = groundY + (h - groundY) * frac;
    const yUnder = blockBottomY + (h - blockBottomY) * frac;
    ctx.beginPath();
    ctx.moveTo(0, ySide);
    ctx.lineTo(leftFar, ySide);
    ctx.bezierCurveTo(bx - 20, ySide, bx - 6, yUnder, bx, yUnder);
    ctx.lineTo(bx + bw, yUnder);
    ctx.bezierCurveTo(bx + bw + 6, yUnder, bx + bw + 20, ySide, rightFar, ySide);
    ctx.lineTo(w, ySide);
    ctx.stroke();
  }

  // Hạt sỏi & kết cấu đất tự nhiên
  for (const sp of SOIL_SPECKLES) {
    const sx = sp.rx * w;
    const inPit = sx > bx - 14 && sx < bx + bw + 14;
    const topBound = inPit ? blockBottomY + 6 : groundY + 12;
    const sy = topBound + sp.ry * Math.max(12, h - topBound - 6);
    ctx.fillStyle = sp.dark ? 'rgba(41, 18, 4, 0.35)' : 'rgba(253, 230, 138, 0.22)';
    ctx.beginPath();
    ctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Lớp cỏ xanh trên mặt đất (ôm sát theo độ lún của vật)
  ctx.save();
  ctx.beginPath();
  traceGroundSurfacePath(0);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#16a34a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.beginPath();
  traceGroundSurfacePath(-2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#4ade80';
  ctx.stroke();
  ctx.restore();

  // 4) Vẽ khối vật kim loại / quả nặng đặt trên đất
  const blockGrad = ctx.createLinearGradient(bx, blockTopY, bx + bw, blockBottomY);
  blockGrad.addColorStop(0, '#64748b');
  blockGrad.addColorStop(0.45, '#475569');
  blockGrad.addColorStop(1, '#1e293b');

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = blockGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, blockTopY, bw, bh, 7);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();

  // Vạch tầng thép thể hiện độ nặng khi kéo m tăng
  const plates = Math.min(5, Math.max(1, Math.floor(simState.m_kg / 10) + 1));
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < plates; i++) {
    const py = blockTopY + (bh / plates) * i;
    ctx.beginPath();
    ctx.moveTo(bx + 7, py);
    ctx.lineTo(bx + bw - 7, py);
    ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(`${simState.m_kg} kg`, cx, blockTopY + bh / 2 + 5);
  ctx.restore();

  // 5) Mũi tên vector áp lực F = P hướng xuống
  const arrowStartY = Math.max(22, blockTopY - animState.arrowLen - 8);
  const arrowEndY = blockTopY - 4;
  ctx.save();
  ctx.strokeStyle = '#dc2626';
  ctx.fillStyle = '#dc2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx, arrowStartY);
  ctx.lineTo(cx, arrowEndY - 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 8, arrowEndY - 12);
  ctx.lineTo(cx, arrowEndY);
  ctx.lineTo(cx + 8, arrowEndY - 12);
  ctx.closePath();
  ctx.fill();

  ctx.font = '800 12px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(`F = P = ${F.toFixed(0)} N`, cx, arrowStartY - 6);
  ctx.restore();

  // 6) Thước đo độ lún trực quan ngay cạnh hố lún
  const rulerX = Math.min(w - 92, bx + bw + 26);
  if (currentSink > 4) {
    ctx.save();
    ctx.strokeStyle = '#fef08a';
    ctx.fillStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rulerX, groundY);
    ctx.lineTo(rulerX, blockBottomY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rulerX - 5, groundY);
    ctx.lineTo(rulerX + 5, groundY);
    ctx.moveTo(rulerX - 5, blockBottomY);
    ctx.lineTo(rulerX + 5, blockBottomY);
    ctx.stroke();

    // Hộp nhãn độ lún dễ đọc trên nền đất nâu
    const lblText = `Lún ${sinkMm.toFixed(1)} mm`;
    const ly = (groundY + blockBottomY) / 2;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(rulerX + 8, ly - 10, 80, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '800 10.5px Inter';
    ctx.textAlign = 'left';
    ctx.fillText(lblText, rulerX + 13, ly + 4);
    ctx.restore();
  }

  // 7) Bảng thông số góc trên phải
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(w - 196, 10, 184, 52, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.font = '700 11px Inter';
  ctx.textAlign = 'left';
  ctx.fillText(`S = ${simState.s_cm2} cm² (${S_m2.toFixed(4)} m²)`, w - 186, 29);
  ctx.fillStyle = '#dc2626';
  ctx.font = '800 12px Inter';
  ctx.fillText(`p = ${Math.round(p).toLocaleString('vi-VN')} Pa`, w - 186, 48);
  ctx.restore();
}

// ---------- 2. KHỐI LƯỢNG RIÊNG (LAB 2D MƯỢT) ----------
function drawDensitySmooth(ctx, w, h, dt) {
  const D = (simState.m_g / 1000) / (simState.v_cm3 / 1000000);
  const floats = D < 1000;
  const targetY = floats ? h * 0.42 : h * 0.72;
  animState.objY += (targetY - animState.objY) * (1 - Math.exp(-7 * dt));

  ctx.fillStyle = '#f0f9ff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(40, h * 0.45, w - 80, h * 0.45);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, h * 0.25, w - 80, h * 0.65);

  const size = Math.min(84, Math.max(38, 28 + simState.v_cm3 * 0.06));
  const bx = (w - size) / 2;
  const by = animState.objY - size / 2;
  ctx.fillStyle = floats ? '#10b981' : '#6366f1';
  ctx.beginPath();
  ctx.roundRect(bx, by, size, size, 8);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.font = '800 11px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(D)} kg/m³`, w / 2, by + size / 2 + 4);

  ctx.fillStyle = '#0c4a6e';
  ctx.font = '800 13px Inter';
  ctx.fillText(floats ? 'D < D_nước (1000 kg/m³) ⇒ Vật NỔI' : 'D ≥ D_nước (1000 kg/m³) ⇒ Vật CHÌM', w / 2, 26);
}

// ---------- 3. ÁP SUẤT CHẤT LỎNG (LAB 2D MƯỢT) ----------
function drawLiquidPressureSmooth(ctx, w, h, dt) {
  const d = simState.liquidType === 'water' ? 10000 : simState.liquidType === 'oil' ? 8000 : 136000;
  const p = d * simState.h_m;
  const topY = 55;
  const botY = h - 25;
  const targetY = topY + (simState.h_m / 10) * (botY - topY - 20);
  animState.sensorY += (targetY - animState.sensorY) * (1 - Math.exp(-10 * dt));

  ctx.fillStyle = simState.liquidType === 'oil' ? '#fef08a' : simState.liquidType === 'mercury' ? '#cbd5e1' : '#bae6fd';
  ctx.fillRect(50, topY, w - 100, botY - topY);
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 2;
  ctx.strokeRect(50, topY, w - 100, botY - topY);

  const cx = w / 2;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, animState.sensorY);
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, animState.sensorY, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 13px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(`Độ sâu h = ${simState.h_m.toFixed(1)} m  |  p = d · h = ${Math.round(p).toLocaleString('vi-VN')} Pa`, w / 2, 30);
}

// ---------- 4. LỰC ĐẨY ARCHIMEDES (LAB 2D MƯỢT) ----------
function drawArchimedesSmooth(ctx, w, h, dt) {
  const d = simState.liquidType === 'water' ? 10000 : 8000;
  const fa = d * (simState.arch_v_cm3 / 1000000);
  const arrowTarget = Math.min(85, 20 + fa * 4);
  animState.arrowLen += (arrowTarget - animState.arrowLen) * (1 - Math.exp(-10 * dt));

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(50, 55, w - 100, h - 80);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2;
  ctx.strokeRect(50, 55, w - 100, h - 80);

  const size = Math.min(85, Math.max(40, 32 + simState.arch_v_cm3 * 0.025));
  const cx = w / 2;
  const cy = h * 0.62;
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.roundRect(cx - size / 2, cy - size / 2, size, size, 8);
  ctx.fill();

  const topArrow = cy - size / 2 - animState.arrowLen;
  ctx.strokeStyle = '#059669';
  ctx.fillStyle = '#059669';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size / 2);
  ctx.lineTo(cx, topArrow + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 8, topArrow + 12);
  ctx.lineTo(cx, topArrow);
  ctx.lineTo(cx + 8, topArrow + 12);
  ctx.closePath();
  ctx.fill();

  ctx.font = '800 13px Inter';
  ctx.textAlign = 'center';
  ctx.fillText(`F_A = ${fa.toFixed(2)} N`, cx, topArrow - 8);
}

function askAiAboutCurrentLab() {
  if (typeof openFloatingAiWithPrompt === 'function') {
    openFloatingAiWithPrompt(`Gia sư AI ơi, hướng dẫn em cách quan sát và rút ra công thức từ thí nghiệm ${simState.mode} đang mở trên màn hình với!`);
  }
}